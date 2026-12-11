-- Add an explicit distinction between subscription credit and shop cash orders.
alter table public.orders
  add column if not exists payment_method text not null default 'cash';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'orders_payment_method_check'
      and conrelid = 'public.orders'::regclass
  ) then
    alter table public.orders
      add constraint orders_payment_method_check
      check (payment_method in ('cash', 'subscription'));
  end if;
end;
$$;

-- Automatically label existing membership orders while leaving plan purchases as cash.
update public.orders o
set payment_method = 'subscription'
from public.memberships m
where m.id = o.membership_id
  and m.starts_at is not null
  and o.created_at >= m.starts_at
  and o.created_at < m.ends_at
  and o.payment_method <> 'subscription';

-- Existing membership orders still use the original order RPC. This trigger
-- records subscription when that RPC links an active membership.
create or replace function public._set_order_payment_method_from_membership()
returns trigger language plpgsql security definer
set search_path = pg_catalog, public
as $$
begin
  if new.membership_id is not null and exists (
    select 1 from public.memberships m
    where m.id = new.membership_id
      and m.starts_at <= now()
      and m.ends_at > now()
  ) then
    new.payment_method := 'subscription';
  else
    new.payment_method := 'cash';
  end if;
  return new;
end;
$$;

revoke all on function public._set_order_payment_method_from_membership() from public, anon, authenticated;
drop trigger if exists set_order_payment_method_from_membership on public.orders;
create trigger set_order_payment_method_from_membership
before insert on public.orders
for each row execute function public._set_order_payment_method_from_membership();

-- Cash checkout never reads or changes a membership balance.
create or replace function public.submit_customer_cash_order(
  p_customer_id uuid,
  p_fulfillment text,
  p_delivery_address text,
  p_items jsonb
)
returns jsonb language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare
  v_order_id uuid;
  v_item jsonb;
  v_product_id text;
  v_quantity integer;
  v_price integer;
  v_item_name text;
  v_subtotal integer := 0;
begin
  if not exists (select 1 from public.customer_profiles where id = p_customer_id) then
    raise exception 'Customer profile not found';
  end if;
  if p_fulfillment is null or p_fulfillment not in ('pickup', 'delivery') then
    raise exception 'Unsupported fulfillment method';
  end if;
  if p_fulfillment = 'delivery' and nullif(btrim(coalesce(p_delivery_address, '')), '') is null then
    raise exception 'Delivery address is required';
  end if;
  if p_items is null or jsonb_typeof(p_items) is distinct from 'array'
     or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 50 then
    raise exception 'Invalid order items';
  end if;

  for v_item in select value from jsonb_array_elements(p_items) as rows(value) loop
    v_product_id := v_item->>'product_id';
    if coalesce(v_item->>'quantity', '') !~ '^[0-9]+$' then
      raise exception 'Invalid item quantity';
    end if;
    v_quantity := (v_item->>'quantity')::integer;
    if v_quantity not between 1 and 50 then
      raise exception 'Invalid item quantity';
    end if;
    select price_try into v_price from public.products
      where id = v_product_id and is_active = true;
    if not found then raise exception 'A selected product is no longer available'; end if;
    v_subtotal := v_subtotal + (v_price * v_quantity);
  end loop;

  insert into public.orders(
    customer_id, membership_id, fulfillment, delivery_address,
    subtotal_try, amount_due_try, payment_method
  ) values (
    p_customer_id, null, p_fulfillment,
    nullif(btrim(p_delivery_address), ''), v_subtotal, v_subtotal, 'cash'
  ) returning id into v_order_id;

  for v_item in select value from jsonb_array_elements(p_items) as rows(value) loop
    v_product_id := v_item->>'product_id';
    v_quantity := (v_item->>'quantity')::integer;
    select name_tr, price_try into v_item_name, v_price
      from public.products where id = v_product_id and is_active = true;
    insert into public.order_items(
      order_id, product_id, item_name, quantity, unit_price_try, covered_by_membership
    ) values (v_order_id, v_product_id, v_item_name, v_quantity, v_price, false);
  end loop;

  return jsonb_build_object('order_id', v_order_id, 'amount_due_try', v_subtotal, 'covered_try', 0);
end;
$$;

revoke all on function public.submit_customer_cash_order(uuid, text, text, jsonb) from public;
grant execute on function public.submit_customer_cash_order(uuid, text, text, jsonb) to anon, authenticated;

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
        'payment_method', o.payment_method,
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
