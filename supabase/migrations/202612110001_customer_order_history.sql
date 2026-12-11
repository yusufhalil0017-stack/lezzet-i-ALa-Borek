-- Expose complete order invoices to authorized shop staff and to each
-- authenticated customer for their own account only.
alter table public.orders
  add column if not exists shop_last_handled_by uuid references auth.users(id),
  add column if not exists shop_last_handled_at timestamptz;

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
      'id', o.id,
      'customer_id', o.customer_id,
      'membership_id', o.membership_id,
      'created_at', o.created_at,
      'status', o.status,
      'fulfillment', o.fulfillment,
      'delivery_address', o.delivery_address,
      'subtotal_try', o.subtotal_try,
      'amount_due_try', o.amount_due_try,
      'payment_method', o.payment_method,
      'membership_coins_spent', o.membership_coins_spent,
      'shop_payment_confirmed_at', o.shop_payment_confirmed_at,
      'shop_payment_confirmed_by', o.shop_payment_confirmed_by,
      'payment_confirmed_by_email', staff.email,
      'shop_last_handled_by', o.shop_last_handled_by,
      'shop_last_handled_at', o.shop_last_handled_at,
      'handled_by_email', handler.email,
      'customer', jsonb_build_object('full_name', c.full_name, 'email', c.email, 'phone', c.phone),
      'items', items.rows,
      'membership', case when m.id is null then null else jsonb_build_object(
        'id', m.id, 'plan_id', m.plan_id, 'status', m.status, 'ends_at', m.ends_at
      ) end
    ) as row_data
    from public.orders o
    join public.customer_profiles c on c.id = o.customer_id
    left join public.memberships m on m.id = o.membership_id
    left join public.shop_admins staff on staff.user_id = o.shop_payment_confirmed_by
    left join public.shop_admins handler on handler.user_id = o.shop_last_handled_by
    left join lateral (
      select coalesce(jsonb_agg(jsonb_build_object(
        'item_name', oi.item_name,
        'quantity', oi.quantity,
        'unit_price_try', oi.unit_price_try,
        'covered_by_membership', oi.covered_by_membership
      ) order by oi.created_at), '[]'::jsonb) as rows
      from public.order_items oi where oi.order_id = o.id
    ) items on true
    order by o.created_at desc
    limit 1000
  ) q;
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
      'id', m.id,
      'customer_id', m.customer_id,
      'plan_id', m.plan_id,
      'status', m.status,
      'starts_at', m.starts_at,
      'ends_at', m.ends_at,
      'created_at', m.created_at,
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
    order by m.created_at desc
    limit 1000
  ) q;
  return v_result;
end;
$$;

create or replace function public.get_customer_order_history()
returns jsonb language plpgsql stable security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_customer_id uuid;
  v_result jsonb;
begin
  if auth.uid() is null then raise exception 'CUSTOMER_SIGN_IN_REQUIRED' using errcode = '42501'; end if;
  select c.id into v_customer_id
  from public.customer_profiles c
  where c.auth_user_id = auth.uid()
  order by c.created_at desc
  limit 1;
  if v_customer_id is null then raise exception 'CUSTOMER_PROFILE_NOT_FOUND'; end if;

  select coalesce(jsonb_agg(q.row_data order by q.created_at desc), '[]'::jsonb)
    into v_result
  from (
    select o.created_at, jsonb_build_object(
      'id', o.id,
      'created_at', o.created_at,
      'status', o.status,
      'fulfillment', o.fulfillment,
      'delivery_address', o.delivery_address,
      'subtotal_try', o.subtotal_try,
      'amount_due_try', o.amount_due_try,
      'payment_method', o.payment_method,
      'membership_coins_spent', o.membership_coins_spent,
      'shop_payment_confirmed_at', o.shop_payment_confirmed_at,
      'payment_confirmed_by_email', staff.email,
      'shop_last_handled_at', o.shop_last_handled_at,
      'handled_by_email', handler.email,
      'items', items.rows
    ) as row_data
    from public.orders o
    left join public.shop_admins staff on staff.user_id = o.shop_payment_confirmed_by
    left join public.shop_admins handler on handler.user_id = o.shop_last_handled_by
    left join lateral (
      select coalesce(jsonb_agg(jsonb_build_object(
        'item_name', oi.item_name,
        'quantity', oi.quantity,
        'unit_price_try', oi.unit_price_try,
        'covered_by_membership', oi.covered_by_membership
      ) order by oi.created_at), '[]'::jsonb) as rows
      from public.order_items oi where oi.order_id = o.id
    ) items on true
    where o.customer_id = v_customer_id
    order by o.created_at desc
    limit 500
  ) q;
  return v_result;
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
  select membership_id into v_membership_id from public.orders where id = p_order_id for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  update public.orders set status = p_status, updated_at = now(),
    shop_last_handled_by = auth.uid(), shop_last_handled_at = now(),
    shop_payment_confirmed_at = case when p_confirm_payment then coalesce(shop_payment_confirmed_at, now()) else shop_payment_confirmed_at end,
    shop_payment_confirmed_by = case when p_confirm_payment then coalesce(shop_payment_confirmed_by, auth.uid()) else shop_payment_confirmed_by end
  where id = p_order_id;
  if p_confirm_payment and v_membership_id is not null then
    update public.memberships set status = 'active' where id = v_membership_id and status = 'pending';
  end if;
  if p_status = 'cancelled' and v_membership_id is not null then
    update public.memberships set status = 'cancelled' where id = v_membership_id and status = 'pending';
  end if;
end;
$$;

revoke all on function public.shop_admin_list_orders() from public, anon;
revoke all on function public.shop_admin_list_memberships() from public, anon;
revoke all on function public.get_customer_order_history() from public, anon;
grant execute on function public.shop_admin_list_orders() to authenticated;
grant execute on function public.shop_admin_list_memberships() to authenticated;
grant execute on function public.get_customer_order_history() to authenticated;
revoke all on function public.shop_admin_update_order(uuid, text, boolean) from public, anon;
grant execute on function public.shop_admin_update_order(uuid, text, boolean) to authenticated;
