-- Subscription Coins are the member's total product credit, tracked from the
-- existing daily entitlements. The monthly plan grants 23,000 Coins for 22,000 TL.

alter table public.orders
  add column if not exists membership_coins_spent integer not null default 0
  check (membership_coins_spent >= 0);
alter table public.orders
  add column if not exists payment_method text not null default 'cash';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'orders_payment_method_check'
      and conrelid = 'public.orders'::regclass
  ) then
    alter table public.orders add constraint orders_payment_method_check
      check (payment_method in ('cash', 'subscription'));
  end if;
end;
$$;

update public.subscription_plans
set price_try = case when id = 'monthly' then 22000 else price_try end,
    allowance_try = case when id = 'monthly' then 23000 else allowance_try end,
    daily_allowance_try = case
      when id = 'monthly' then ceil(23000::numeric / 30)::integer
      else daily_allowance_try
    end
where id in ('weekly', 'monthly');

-- Preserve the granted Coins captured when a pending membership was purchased.
create or replace function public.prepare_membership_activation()
returns trigger language plpgsql security definer set search_path = pg_catalog, public
as $$
declare v_duration interval; v_allowance integer;
begin
  if new.status = 'active' and (tg_op = 'INSERT' or old.status is distinct from 'active') then
    select duration, allowance_try into v_duration, v_allowance
    from public.subscription_plans where id = new.plan_id;
    new.starts_at := coalesce(new.starts_at, now());
    new.ends_at := coalesce(new.ends_at, new.starts_at + v_duration);
    if coalesce(new.credit_limit_try, 0) <= 0 then
      new.credit_limit_try := v_allowance;
      new.remaining_credit_try := v_allowance;
    end if;
  end if;
  return new;
end;
$$;

-- Divide the package's complete Coin allowance across its service days exactly.
-- Any remainder is assigned one Coin at a time to the earliest days.
create or replace function public.create_membership_daily_entitlements()
returns trigger language plpgsql security definer set search_path = pg_catalog, public
as $$
declare
  v_days integer;
  v_allowance integer;
  v_base integer;
  v_remainder integer;
  v_first_day date;
begin
  if new.status <> 'active' then return new; end if;
  select greatest(1, ceil(extract(epoch from p.duration) / 86400)::integer)
    into v_days
  from public.subscription_plans p where p.id = new.plan_id;
  v_allowance := coalesce(nullif(new.credit_limit_try, 0), (
    select p.allowance_try from public.subscription_plans p where p.id = new.plan_id
  ), 0);
  v_base := v_allowance / v_days;
  v_remainder := mod(v_allowance, v_days);
  v_first_day := timezone('Europe/Istanbul', new.starts_at)::date;

  insert into public.membership_daily_entitlements(
    membership_id, service_day, allowance_try, remaining_try, max_products, products_used
  )
  select new.id, v_first_day + g.day_offset,
    v_base + case when g.day_offset < v_remainder then 1 else 0 end,
    v_base + case when g.day_offset < v_remainder then 1 else 0 end,
    3, 0
  from generate_series(0, v_days - 1) as g(day_offset)
  on conflict (membership_id, service_day) do nothing;

  update public.memberships set remaining_credit_try = coalesce((
    select sum(d.remaining_try)
    from public.membership_daily_entitlements d
    where d.membership_id = new.id
      and d.service_day >= timezone('Europe/Istanbul', now())::date
      and d.products_used < d.max_products
  ), 0)
  where id = new.id;
  return new;
end;
$$;

-- Existing daily rows remain unchanged; this fills any missing rows safely.
update public.memberships set status = status where status = 'active';

-- Historical subscription purchases are represented as Coin deductions too.
update public.orders
set membership_coins_spent = greatest(subtotal_try - amount_due_try, 0)
where payment_method = 'subscription'
  and membership_coins_spent = 0;

-- Wrap the existing atomic entitlement/order RPC to persist the exact Coins spent.
create or replace function public.submit_customer_subscription_order(
  p_customer_id uuid,
  p_fulfillment text,
  p_delivery_address text,
  p_items jsonb,
  p_borrow_future boolean default true
)
returns jsonb language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare
  v_result jsonb;
  v_order_id uuid;
  v_coins_spent integer;
begin
  if not exists (
    select 1 from public.memberships m
    where m.customer_id = p_customer_id
      and m.status = 'active'
      and m.starts_at <= now()
      and m.ends_at > now()
  ) then
    raise exception 'ACTIVE_MEMBERSHIP_REQUIRED';
  end if;

  v_result := public.submit_customer_order(
    p_customer_id, p_fulfillment, p_delivery_address, p_items, null, p_borrow_future
  );
  v_order_id := (v_result->>'order_id')::uuid;
  v_coins_spent := greatest(coalesce((v_result->>'covered_try')::integer, 0), 0);

  update public.orders
  set payment_method = 'subscription', membership_coins_spent = v_coins_spent
  where id = v_order_id;

  return v_result;
end;
$$;
revoke all on function public.submit_customer_subscription_order(uuid, text, text, jsonb, boolean) from public;
grant execute on function public.submit_customer_subscription_order(uuid, text, text, jsonb, boolean) to anon, authenticated;

create or replace function public._membership_coin_history(
  p_customer_id uuid,
  p_membership_id uuid
)
returns jsonb language plpgsql stable security definer
set search_path = pg_catalog, public
as $$
declare v_result jsonb;
begin
  if p_customer_id is null and p_membership_id is null then
    raise exception 'A customer or membership is required';
  end if;

  select coalesce(jsonb_agg(q.row_data order by q.created_at desc), '[]'::jsonb)
  into v_result
  from (
    select o.created_at, jsonb_build_object(
      'id', o.id,
      'membership_id', m.id,
      'service_day', (o.created_at at time zone 'Europe/Istanbul')::date,
      'created_at', o.created_at,
      'invoice_try', o.subtotal_try,
      'coins_spent', o.membership_coins_spent,
      'amount_due_try', o.amount_due_try,
      'items', item_rows.rows
    ) as row_data
    from public.orders o
    join public.memberships m on m.id = o.membership_id
    left join lateral (
      select coalesce(jsonb_agg(jsonb_build_object(
        'item_name', oi.item_name,
        'quantity', oi.quantity,
        'unit_price_try', oi.unit_price_try
      ) order by oi.created_at), '[]'::jsonb) as rows
      from public.order_items oi where oi.order_id = o.id
    ) item_rows on true
    where o.payment_method = 'subscription'
      and ((p_customer_id is not null and m.customer_id = p_customer_id)
        or (p_membership_id is not null and m.id = p_membership_id))
    order by o.created_at desc
    limit 300
  ) q;
  return v_result;
end;
$$;
revoke all on function public._membership_coin_history(uuid, uuid) from public, anon, authenticated;

create or replace function public.get_customer_coin_history(p_customer_id uuid)
returns jsonb language plpgsql stable security definer
set search_path = pg_catalog, public
as $$
begin
  if not exists (select 1 from public.customer_profiles c where c.id = p_customer_id) then
    raise exception 'CUSTOMER_NOT_FOUND';
  end if;
  return public._membership_coin_history(p_customer_id, null);
end;
$$;
revoke all on function public.get_customer_coin_history(uuid) from public;
grant execute on function public.get_customer_coin_history(uuid) to anon, authenticated;

create or replace function public.shop_admin_membership_coin_history(p_membership_id uuid)
returns jsonb language plpgsql stable security definer
set search_path = pg_catalog, public, auth
as $$
begin
  perform public._assert_shop_admin();
  return public._membership_coin_history(null, p_membership_id);
end;
$$;
revoke all on function public.shop_admin_membership_coin_history(uuid) from public, anon;
grant execute on function public.shop_admin_membership_coin_history(uuid) to authenticated;

create or replace function public.shop_admin_list_memberships()
returns jsonb language plpgsql stable security definer
set search_path = pg_catalog, public, auth
as $$
declare v_result jsonb;
begin
  perform public._assert_shop_admin();
  select coalesce(jsonb_agg(q.row_data order by q.created_at desc), '[]'::jsonb)
  into v_result
  from (
    select m.created_at, jsonb_build_object(
      'id', m.id, 'plan_id', m.plan_id, 'status', m.status,
      'starts_at', m.starts_at, 'ends_at', m.ends_at, 'created_at', m.created_at,
      'coin_limit', m.credit_limit_try,
      'coin_balance', coalesce((
        select sum(d.remaining_try)
        from public.membership_daily_entitlements d
        where d.membership_id = m.id
          and d.service_day >= timezone('Europe/Istanbul', now())::date
          and d.products_used < d.max_products
      ), 0),
      'customer', jsonb_build_object('full_name', c.full_name, 'email', c.email, 'phone', c.phone)
    ) as row_data
    from public.memberships m
    join public.customer_profiles c on c.id = m.customer_id
    order by m.created_at desc limit 200
  ) q;
  return v_result;
end;
$$;

create or replace function public.shop_admin_list_orders()
returns jsonb language plpgsql stable security definer
set search_path = pg_catalog, public, auth
as $$
declare v_result jsonb;
begin
  perform public._assert_shop_admin();
  select coalesce(jsonb_agg(q.row_data order by q.created_at desc), '[]'::jsonb)
  into v_result
  from (
    select o.created_at, jsonb_build_object(
      'id', o.id, 'created_at', o.created_at, 'status', o.status,
      'fulfillment', o.fulfillment, 'delivery_address', o.delivery_address,
      'subtotal_try', o.subtotal_try, 'amount_due_try', o.amount_due_try,
      'payment_method', o.payment_method,
      'membership_coins_spent', o.membership_coins_spent,
      'shop_payment_confirmed_at', o.shop_payment_confirmed_at,
      'customer', jsonb_build_object('full_name', c.full_name, 'email', c.email, 'phone', c.phone),
      'items', items.rows,
      'membership', case when m.id is null then null else jsonb_build_object(
        'id', m.id, 'plan_id', m.plan_id, 'status', m.status, 'ends_at', m.ends_at
      ) end
    ) as row_data
    from public.orders o
    join public.customer_profiles c on c.id = o.customer_id
    left join public.memberships m on m.id = o.membership_id
    left join lateral (
      select coalesce(jsonb_agg(jsonb_build_object(
        'item_name', oi.item_name, 'quantity', oi.quantity,
        'unit_price_try', oi.unit_price_try, 'covered_by_membership', oi.covered_by_membership
      ) order by oi.created_at), '[]'::jsonb) as rows
      from public.order_items oi where oi.order_id = o.id
    ) items on true
    order by o.created_at desc limit 200
  ) q;
  return v_result;
end;
$$;

drop function if exists public.shop_admin_update_plan(text, integer, integer, boolean);
create function public.shop_admin_update_plan(
  p_plan_id text, p_price_try integer, p_coin_grant_try integer, p_is_active boolean
)
returns void language plpgsql security definer
set search_path = pg_catalog, public, auth
as $$
declare v_days integer;
begin
  perform public._assert_shop_admin();
  if p_plan_id not in ('weekly', 'monthly') then raise exception 'INVALID_PLAN'; end if;
  if p_price_try is null or p_price_try not between 0 and 1000000
    or p_coin_grant_try is null or p_coin_grant_try not between 0 and 1000000 then
    raise exception 'INVALID_PLAN_VALUE';
  end if;
  v_days := case p_plan_id when 'weekly' then 7 else 30 end;
  update public.subscription_plans
  set price_try = p_price_try,
      allowance_try = p_coin_grant_try,
      daily_allowance_try = ceil(p_coin_grant_try::numeric / v_days)::integer,
      duration = case p_plan_id when 'weekly' then interval '7 days' else interval '30 days' end,
      is_active = p_is_active
  where id = p_plan_id;
  if not found then raise exception 'PLAN_NOT_FOUND'; end if;
end;
$$;

revoke all on function public.shop_admin_update_plan(text, integer, integer, boolean) from public, anon;
grant execute on function public.shop_admin_update_plan(text, integer, integer, boolean) to authenticated;
