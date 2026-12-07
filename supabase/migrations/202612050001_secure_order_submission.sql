-- Public clients submit orders through narrow RPCs only. The functions validate
-- customer/product/plan IDs and calculate prices from database records.

create or replace function public.capture_customer_contact(
  p_full_name text,
  p_email text,
  p_phone text,
  p_consent boolean,
  p_consent_version text
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_customer_id uuid;
begin
  if p_consent is distinct from true then
    raise exception 'Contact consent is required';
  end if;
  if length(btrim(coalesce(p_full_name, ''))) not between 1 and 120 then
    raise exception 'A valid customer name is required';
  end if;
  if not (
    (nullif(btrim(coalesce(p_email, '')), '') is not null
      and btrim(p_email) ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+[.][A-Z]{2,}$')
    or (length(regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g')) >= 7)
  ) then
    raise exception 'A valid email address or phone number is required';
  end if;
  if length(btrim(coalesce(p_consent_version, ''))) = 0 then
    raise exception 'Consent version is required';
  end if;

  insert into public.customer_profiles (full_name, email, phone, consent_order_contact, consent_version)
  values (btrim(p_full_name), nullif(btrim(p_email), ''), nullif(btrim(p_phone), ''), true, p_consent_version)
  returning id into v_customer_id;

  return v_customer_id;
end;
$$;

create or replace function public.submit_customer_order(
  p_customer_id uuid,
  p_fulfillment text,
  p_delivery_address text,
  p_items jsonb,
  p_plan_id text default null
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_order_id uuid;
  v_membership_id uuid;
  v_item jsonb;
  v_product_id text;
  v_quantity integer;
  v_price integer;
  v_item_name text;
  v_subtotal integer := 0;
  v_amount_due integer;
  v_plan_price integer;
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
  if p_items is null or jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 50 then
    raise exception 'The order must contain between 1 and 50 items';
  end if;

  for v_item in select value from jsonb_array_elements(p_items) as rows(value) loop
    v_product_id := v_item ->> 'product_id';
    if coalesce(v_item ->> 'quantity', '') !~ '^[0-9]+$' then
      raise exception 'Invalid item quantity';
    end if;
    v_quantity := (v_item ->> 'quantity')::integer;
    if v_quantity not between 1 and 50 then
      raise exception 'Invalid item quantity';
    end if;
    select price_try into v_price from public.products where id = v_product_id and is_active = true;
    if not found then
      raise exception 'A selected product is no longer available';
    end if;
    v_subtotal := v_subtotal + (v_price * v_quantity);
  end loop;

  if p_plan_id is not null then
    select price_try into v_plan_price from public.subscription_plans where id = p_plan_id and is_active = true and includes_menu_items = true;
    if not found then
      raise exception 'The selected membership plan is unavailable';
    end if;
    insert into public.memberships (customer_id, plan_id, status, auto_renew)
    values (p_customer_id, p_plan_id, 'pending', false)
    returning id into v_membership_id;
    v_amount_due := v_plan_price;
  else
    v_amount_due := v_subtotal;
  end if;

  insert into public.orders (customer_id, membership_id, fulfillment, delivery_address, subtotal_try, amount_due_try)
  values (p_customer_id, v_membership_id, p_fulfillment, nullif(btrim(p_delivery_address), ''), v_subtotal, v_amount_due)
  returning id into v_order_id;

  for v_item in select value from jsonb_array_elements(p_items) as rows(value) loop
    v_product_id := v_item ->> 'product_id';
    v_quantity := (v_item ->> 'quantity')::integer;
    select name_tr, price_try into v_item_name, v_price from public.products where id = v_product_id and is_active = true;
    insert into public.order_items (order_id, product_id, item_name, quantity, unit_price_try, covered_by_membership)
    values (v_order_id, v_product_id, v_item_name, v_quantity, v_price, v_membership_id is not null);
  end loop;

  return v_order_id;
end;
$$;

revoke all on function public.capture_customer_contact(text, text, text, boolean, text) from public;
revoke all on function public.submit_customer_order(uuid, text, text, jsonb, text) from public;
grant execute on function public.capture_customer_contact(text, text, text, boolean, text) to anon, authenticated;
grant execute on function public.submit_customer_order(uuid, text, text, jsonb, text) to anon, authenticated;

revoke insert on public.customer_profiles from anon;
revoke insert (full_name, email, phone, consent_order_contact, consent_version) on public.customer_profiles from anon;
drop policy if exists "Visitors can submit consented contact details" on public.customer_profiles;
