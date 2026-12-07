-- Shop management: only authenticated users explicitly added to shop_admins
-- can view private records or mutate catalog, orders, and memberships.

create table if not exists public.shop_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  created_at timestamptz not null default now()
);
alter table public.shop_admins enable row level security;
revoke all on public.shop_admins from anon, authenticated;

alter table public.orders
  add column if not exists shop_payment_confirmed_at timestamptz;
alter table public.orders
  add column if not exists shop_payment_confirmed_by uuid references auth.users(id);

create or replace function public._assert_shop_admin()
returns void language plpgsql stable security definer
set search_path = pg_catalog, public, auth
as $$
begin
  if auth.uid() is null or not exists (
    select 1 from public.shop_admins a where a.user_id = auth.uid()
  ) then
    raise exception 'SHOP_ADMIN_REQUIRED' using errcode = '42501';
  end if;
end;
$$;
revoke all on function public._assert_shop_admin() from public, anon, authenticated;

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
    select o.created_at,
      jsonb_build_object(
        'id', o.id, 'created_at', o.created_at, 'status', o.status,
        'fulfillment', o.fulfillment, 'delivery_address', o.delivery_address,
        'subtotal_try', o.subtotal_try, 'amount_due_try', o.amount_due_try,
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

create or replace function public.shop_admin_list_products()
returns jsonb language plpgsql stable security definer
set search_path = pg_catalog, public, auth
as $$
declare v_result jsonb;
begin
  perform public._assert_shop_admin();
  select coalesce(jsonb_agg(to_jsonb(p) order by p.category, p.name_tr), '[]'::jsonb)
    into v_result from public.products p;
  return v_result;
end;
$$;

create or replace function public.shop_admin_list_plans()
returns jsonb language plpgsql stable security definer
set search_path = pg_catalog, public, auth
as $$
declare v_result jsonb;
begin
  perform public._assert_shop_admin();
  select coalesce(jsonb_agg(to_jsonb(p) order by p.duration), '[]'::jsonb)
    into v_result from public.subscription_plans p where p.id in ('weekly', 'monthly');
  return v_result;
end;
$$;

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
      'customer', jsonb_build_object('full_name', c.full_name, 'email', c.email, 'phone', c.phone)
    ) as row_data
    from public.memberships m
    join public.customer_profiles c on c.id = m.customer_id
    order by m.created_at desc limit 200
  ) q;
  return v_result;
end;
$$;

create or replace function public.shop_admin_update_product(
  p_id text, p_name_tr text, p_name_ar text, p_name_en text,
  p_category text, p_price_try integer, p_is_active boolean
)
returns void language plpgsql security definer
set search_path = pg_catalog, public, auth
as $$
begin
  perform public._assert_shop_admin();
  if p_category not in ('bakery', 'dessert', 'drinks') then raise exception 'INVALID_CATEGORY'; end if;
  if p_price_try is null or p_price_try not between 0 and 1000000 then raise exception 'INVALID_PRICE'; end if;
  if length(btrim(coalesce(p_name_tr,''))) not between 1 and 120
    or length(btrim(coalesce(p_name_ar,''))) not between 1 and 120
    or length(btrim(coalesce(p_name_en,''))) not between 1 and 120 then raise exception 'INVALID_PRODUCT_NAME'; end if;
  update public.products set name_tr=btrim(p_name_tr), name_ar=btrim(p_name_ar),
    name_en=btrim(p_name_en), category=p_category, price_try=p_price_try,
    is_active=p_is_active, updated_at=now() where id=p_id;
  if not found then raise exception 'PRODUCT_NOT_FOUND'; end if;
end;
$$;

create or replace function public.shop_admin_update_plan(
  p_plan_id text, p_price_try integer, p_daily_allowance_try integer, p_is_active boolean
)
returns void language plpgsql security definer
set search_path = pg_catalog, public, auth
as $$
declare v_days integer;
begin
  perform public._assert_shop_admin();
  if p_plan_id not in ('weekly','monthly') then raise exception 'INVALID_PLAN'; end if;
  if p_price_try is null or p_price_try not between 0 and 1000000
    or p_daily_allowance_try is null or p_daily_allowance_try not between 0 and 1000000 then raise exception 'INVALID_PLAN_VALUE'; end if;
  v_days := case p_plan_id when 'weekly' then 7 else 30 end;
  update public.subscription_plans set price_try=p_price_try,
    daily_allowance_try=p_daily_allowance_try,
    allowance_try=p_daily_allowance_try*v_days,
    duration=case p_plan_id when 'weekly' then interval '7 days' else interval '30 days' end,
    is_active=p_is_active where id=p_plan_id;
  if not found then raise exception 'PLAN_NOT_FOUND'; end if;
end;
$$;

create or replace function public.shop_admin_update_order(
  p_order_id uuid, p_status text, p_confirm_payment boolean default false
)
returns void language plpgsql security definer
set search_path = pg_catalog, public, auth
as $$
declare v_membership_id uuid;
begin
  perform public._assert_shop_admin();
  if p_status not in ('new','confirmed','preparing','ready','out_for_delivery','completed','cancelled') then
    raise exception 'INVALID_ORDER_STATUS';
  end if;
  select membership_id into v_membership_id from public.orders where id=p_order_id for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  update public.orders set status=p_status, updated_at=now(),
    shop_payment_confirmed_at=case when p_confirm_payment then coalesce(shop_payment_confirmed_at,now()) else shop_payment_confirmed_at end,
    shop_payment_confirmed_by=case when p_confirm_payment then coalesce(shop_payment_confirmed_by,auth.uid()) else shop_payment_confirmed_by end
    where id=p_order_id;
  if p_confirm_payment and v_membership_id is not null then
    update public.memberships set status='active' where id=v_membership_id and status='pending';
  end if;
  if p_status='cancelled' and v_membership_id is not null then
    update public.memberships set status='cancelled' where id=v_membership_id and status='pending';
  end if;
end;
$$;

create or replace function public.shop_admin_update_membership(
  p_membership_id uuid, p_status text
)
returns void language plpgsql security definer
set search_path = pg_catalog, public, auth
as $$
begin
  perform public._assert_shop_admin();
  if p_status not in ('cancelled','expired') then raise exception 'INVALID_MEMBERSHIP_STATUS'; end if;
  update public.memberships set status=p_status
    where id=p_membership_id and status in ('pending','active');
  if not found then raise exception 'MEMBERSHIP_NOT_FOUND_OR_CLOSED'; end if;
end;
$$;

revoke all on function public.shop_admin_list_orders() from public, anon;
revoke all on function public.shop_admin_list_products() from public, anon;
revoke all on function public.shop_admin_list_plans() from public, anon;
revoke all on function public.shop_admin_list_memberships() from public, anon;
revoke all on function public.shop_admin_update_product(text,text,text,text,text,integer,boolean) from public, anon;
revoke all on function public.shop_admin_update_plan(text,integer,integer,boolean) from public, anon;
revoke all on function public.shop_admin_update_order(uuid,text,boolean) from public, anon;
revoke all on function public.shop_admin_update_membership(uuid,text) from public, anon;
grant execute on function public.shop_admin_list_orders() to authenticated;
grant execute on function public.shop_admin_list_products() to authenticated;
grant execute on function public.shop_admin_list_plans() to authenticated;
grant execute on function public.shop_admin_list_memberships() to authenticated;
grant execute on function public.shop_admin_update_product(text,text,text,text,text,integer,boolean) to authenticated;
grant execute on function public.shop_admin_update_plan(text,integer,integer,boolean) to authenticated;
grant execute on function public.shop_admin_update_order(uuid,text,boolean) to authenticated;
grant execute on function public.shop_admin_update_membership(uuid,text) to authenticated;
