-- Daily product entitlement for paid memberships.
-- Weekly: 7 days x 750 TRY; monthly: 30 days x 750 TRY.
-- Unused daily entitlement expires at the end of its service day. Orders can
-- borrow future daily value (and product slots); any uncovered amount is due
-- at the shop. This app does not collect payments.

alter table public.subscription_plans
  add column if not exists allowance_try integer not null default 0 check (allowance_try >= 0);
alter table public.subscription_plans
  add column if not exists daily_allowance_try integer not null default 0 check (daily_allowance_try >= 0);
alter table public.memberships
  add column if not exists credit_limit_try integer not null default 0 check (credit_limit_try >= 0);
alter table public.memberships
  add column if not exists remaining_credit_try integer not null default 0;
alter table public.memberships
  drop constraint if exists memberships_remaining_credit_check;
alter table public.memberships
  add constraint memberships_remaining_credit_check check (remaining_credit_try between 0 and credit_limit_try);

update public.subscription_plans
set price_try = case id when 'weekly' then 5250 when 'monthly' then 22500 else price_try end,
    allowance_try = case id when 'weekly' then 5250 when 'monthly' then 22500 else allowance_try end,
    daily_allowance_try = case id when 'weekly' then 750 when 'monthly' then 750 else daily_allowance_try end,
    duration = case id when 'weekly' then interval '7 days' when 'monthly' then interval '30 days' else duration end
where id in ('weekly', 'monthly');

create table if not exists public.membership_daily_entitlements (
  membership_id uuid not null references public.memberships(id) on delete cascade,
  service_day date not null,
  allowance_try integer not null check (allowance_try >= 0),
  remaining_try integer not null check (remaining_try between 0 and allowance_try),
  max_products integer not null default 3 check (max_products = 3),
  products_used integer not null default 0 check (products_used between 0 and max_products),
  primary key (membership_id, service_day)
);
alter table public.membership_daily_entitlements enable row level security;
revoke all on public.membership_daily_entitlements from anon, authenticated;

-- Existing memberships receive their plan's remaining period as daily entries.
update public.memberships m
set credit_limit_try = p.allowance_try,
    remaining_credit_try = greatest(p.allowance_try - coalesce((
      select sum(oi.quantity * oi.unit_price_try)
      from public.orders o join public.order_items oi on oi.order_id = o.id
      where o.membership_id = m.id and oi.covered_by_membership = true
    ), 0), 0)
from public.subscription_plans p
where p.id = m.plan_id and m.credit_limit_try = 0;

-- Reuse an existing profile when returning customers provide the same contact.
create or replace function public.capture_customer_contact(
  p_full_name text, p_email text, p_phone text, p_consent boolean, p_consent_version text
)
returns uuid
language plpgsql security definer set search_path = pg_catalog, public
as $$
declare
  v_customer_id uuid;
  v_email text := nullif(lower(btrim(coalesce(p_email, ''))), '');
  v_phone text := nullif(btrim(coalesce(p_phone, '')), '');
  v_phone_digits text := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
begin
  if p_consent is distinct from true then raise exception 'Contact consent is required'; end if;
  if length(btrim(coalesce(p_full_name, ''))) not between 1 and 120 then raise exception 'A valid customer name is required'; end if;
  if not ((v_email is not null and v_email ~ '^[a-z0-9._%+-]+@[a-z0-9.-]+[.][a-z]{2,}$') or length(v_phone_digits) >= 7) then
    raise exception 'A valid email address or phone number is required';
  end if;
  if length(btrim(coalesce(p_consent_version, ''))) = 0 then raise exception 'Consent version is required'; end if;
  if v_email is not null then
    select id into v_customer_id from public.customer_profiles where lower(email) = v_email order by created_at desc limit 1;
  end if;
  if v_customer_id is null and length(v_phone_digits) >= 7 then
    select id into v_customer_id from public.customer_profiles
    where regexp_replace(coalesce(phone, ''), '[^0-9]', '', 'g') = v_phone_digits order by created_at desc limit 1;
  end if;
  if v_customer_id is null then
    insert into public.customer_profiles(full_name,email,phone,consent_order_contact,consent_version)
    values(btrim(p_full_name),v_email,v_phone,true,p_consent_version) returning id into v_customer_id;
  else
    update public.customer_profiles set full_name=btrim(p_full_name), email=coalesce(v_email,email),
      phone=coalesce(v_phone,phone), consent_order_contact=true, consent_version=p_consent_version,
      consented_at=now() where id=v_customer_id;
  end if;
  return v_customer_id;
end;
$$;

create or replace function public.prepare_membership_activation()
returns trigger language plpgsql security definer set search_path = pg_catalog, public
as $$
declare v_duration interval; v_allowance integer;
begin
  if new.status = 'active' and (tg_op = 'INSERT' or old.status is distinct from 'active') then
    select duration, allowance_try into v_duration, v_allowance from public.subscription_plans where id=new.plan_id;
    new.starts_at := coalesce(new.starts_at, now());
    new.ends_at := coalesce(new.ends_at, new.starts_at + v_duration);
    new.credit_limit_try := v_allowance;
    new.remaining_credit_try := v_allowance;
  end if;
  return new;
end;
$$;
drop trigger if exists prepare_membership_activation on public.memberships;
create trigger prepare_membership_activation before insert or update of status on public.memberships
for each row execute function public.prepare_membership_activation();

create or replace function public.create_membership_daily_entitlements()
returns trigger language plpgsql security definer set search_path = pg_catalog, public
as $$
declare
  v_daily integer; v_days integer; v_first_day date;
begin
  if new.status <> 'active' then return new; end if;
  select daily_allowance_try, greatest(1, ceil(extract(epoch from duration)/86400)::integer)
    into v_daily, v_days from public.subscription_plans where id=new.plan_id;
  v_first_day := timezone('Europe/Istanbul', new.starts_at)::date;
  insert into public.membership_daily_entitlements(membership_id,service_day,allowance_try,remaining_try,max_products,products_used)
    select new.id, v_first_day + g.day_offset, v_daily, v_daily, 3, 0
    from generate_series(0,v_days-1) as g(day_offset)
    on conflict (membership_id,service_day) do nothing;
  update public.memberships set remaining_credit_try = coalesce((
    select sum(d.remaining_try) from public.membership_daily_entitlements d
      where d.membership_id=new.id and d.service_day >= timezone('Europe/Istanbul',now())::date and d.products_used<d.max_products
  ),0) where id=new.id;
  return new;
end;
$$;
drop trigger if exists create_membership_daily_entitlements on public.memberships;
create trigger create_membership_daily_entitlements after insert or update of status on public.memberships
for each row execute function public.create_membership_daily_entitlements();

-- Backfill active memberships through the same idempotent trigger.
update public.memberships set status=status where status='active';

drop function if exists public.get_customer_membership(uuid);
create function public.get_customer_membership(p_customer_id uuid)
returns table(
  status text, plan_id text, ends_at timestamptz, remaining_credit_try integer, credit_limit_try integer,
  daily_allowance_try integer, today_remaining_try integer, today_products_remaining integer,
  future_credit_try integer, future_products_remaining integer
)
language sql security definer set search_path = pg_catalog, public
as $$
  with today as (select timezone('Europe/Istanbul',now())::date as d)
  select m.status,m.plan_id,m.ends_at,
    coalesce((select sum(x.remaining_try) from public.membership_daily_entitlements x,today t
      where x.membership_id=m.id and x.service_day>=t.d and x.products_used<x.max_products),0)::integer,
    m.credit_limit_try,p.daily_allowance_try,
    coalesce((select x.remaining_try from public.membership_daily_entitlements x,today t
      where x.membership_id=m.id and x.service_day=t.d and x.products_used<x.max_products),0)::integer,
    greatest(0,3-coalesce((select x.products_used from public.membership_daily_entitlements x,today t
      where x.membership_id=m.id and x.service_day=t.d),3)),
    coalesce((select sum(x.remaining_try) from public.membership_daily_entitlements x,today t
      where x.membership_id=m.id and x.service_day>t.d and x.products_used<x.max_products),0)::integer,
    coalesce((select sum(3-x.products_used) from public.membership_daily_entitlements x,today t
      where x.membership_id=m.id and x.service_day>t.d),0)::integer
  from public.memberships m join public.subscription_plans p on p.id=m.plan_id
  where m.customer_id=p_customer_id and (m.status='pending' or (m.status='active' and m.starts_at<=now() and m.ends_at>now()))
  order by case when m.status='active' then 0 else 1 end,m.created_at desc limit 1;
$$;
revoke all on function public.get_customer_membership(uuid) from public;
grant execute on function public.get_customer_membership(uuid) to anon,authenticated;

drop function if exists public.submit_customer_order(uuid,text,text,jsonb,text);
drop function if exists public.submit_customer_order(uuid,text,text,jsonb,text,boolean);
create function public.submit_customer_order(
  p_customer_id uuid, p_fulfillment text, p_delivery_address text, p_items jsonb,
  p_plan_id text default null, p_borrow_future boolean default true
)
returns jsonb language plpgsql security definer set search_path = pg_catalog, public
as $$
declare
  v_order_id uuid; v_membership_id uuid; v_item jsonb; v_credit record;
  v_product_id text; v_quantity integer; v_price integer; v_item_name text;
  v_subtotal integer:=0; v_amount_due integer:=0; v_plan_price integer; v_allowance integer;
  v_today date:=timezone('Europe/Istanbul',now())::date; v_slot_day date;
  v_available integer; v_cover integer; v_take integer; v_cost_left integer;
  v_covered integer:=0; v_due integer:=0; v_is_member boolean:=false; v_unit integer;
begin
  if not exists(select 1 from public.customer_profiles where id=p_customer_id) then raise exception 'Customer profile not found'; end if;
  if p_fulfillment is null or p_fulfillment not in ('pickup','delivery') then raise exception 'Unsupported fulfillment method'; end if;
  if p_fulfillment='delivery' and nullif(btrim(coalesce(p_delivery_address,'')),'') is null then raise exception 'Delivery address is required'; end if;
  if p_items is null or jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items)>50 then raise exception 'Invalid order items'; end if;
  if jsonb_array_length(p_items)=0 and p_plan_id is null then raise exception 'An order must contain a product'; end if;

  for v_item in select value from jsonb_array_elements(p_items) as rows(value) loop
    v_product_id:=v_item->>'product_id';
    if coalesce(v_item->>'quantity','') !~ '^[0-9]+$' then raise exception 'Invalid item quantity'; end if;
    v_quantity:=(v_item->>'quantity')::integer;
    if v_quantity not between 1 and 50 then raise exception 'Invalid item quantity'; end if;
    select price_try into v_price from public.products where id=v_product_id and is_active=true;
    if not found then raise exception 'A selected product is no longer available'; end if;
    v_subtotal:=v_subtotal+(v_price*v_quantity);
  end loop;

  if p_plan_id is not null then
    if exists(select 1 from public.memberships m where m.customer_id=p_customer_id and m.status='active' and m.starts_at<=now() and m.ends_at>now()) then
      raise exception 'An active membership already exists';
    end if;
    select price_try,allowance_try into v_plan_price,v_allowance from public.subscription_plans
      where id=p_plan_id and is_active=true and includes_menu_items=true;
    if not found then raise exception 'The selected membership plan is unavailable'; end if;
    insert into public.memberships(customer_id,plan_id,status,auto_renew,credit_limit_try,remaining_credit_try)
      values(p_customer_id,p_plan_id,'pending',false,v_allowance,v_allowance) returning id into v_membership_id;
    v_amount_due:=v_plan_price+v_subtotal;
  else
    select m.id into v_membership_id from public.memberships m
      where m.customer_id=p_customer_id and m.status='active' and m.starts_at<=now() and m.ends_at>now()
      order by m.ends_at desc limit 1 for update;
    if v_membership_id is not null then v_is_member:=true; end if;
    if v_is_member then
      -- Lazily backfill missing daily rows for an existing active membership.
      insert into public.membership_daily_entitlements(membership_id,service_day,allowance_try,remaining_try,max_products,products_used)
      select m.id,timezone('Europe/Istanbul',m.starts_at)::date+g.day_offset,p.daily_allowance_try,p.daily_allowance_try,3,0
      from public.memberships m join public.subscription_plans p on p.id=m.plan_id
      cross join lateral generate_series(0,greatest(1,ceil(extract(epoch from p.duration)/86400)::integer)-1) g(day_offset)
      where m.id=v_membership_id and m.status='active' and m.ends_at>now()
      on conflict(membership_id,service_day) do nothing;

      for v_item in select value from jsonb_array_elements(p_items) as rows(value) loop
        v_product_id:=v_item->>'product_id'; v_quantity:=(v_item->>'quantity')::integer;
        select price_try into v_price from public.products where id=v_product_id and is_active=true;
        for v_unit in 1..v_quantity loop
          if p_borrow_future then
            select service_day into v_slot_day from public.membership_daily_entitlements
              where membership_id=v_membership_id and service_day>=v_today and products_used<max_products
              order by service_day limit 1;
          else
            select service_day into v_slot_day from public.membership_daily_entitlements
              where membership_id=v_membership_id and service_day=v_today and products_used<max_products limit 1;
          end if;
          if v_slot_day is null then v_due:=v_due+v_price; continue; end if;
          if p_borrow_future then
            select coalesce(sum(remaining_try),0) into v_available from public.membership_daily_entitlements
              where membership_id=v_membership_id and service_day>=v_today and (products_used<max_products or service_day=v_slot_day);
          else
            select remaining_try into v_available from public.membership_daily_entitlements
              where membership_id=v_membership_id and service_day=v_today;
          end if;
          v_cover:=least(v_price,coalesce(v_available,0));
          v_cost_left:=v_cover;
          if v_cost_left>0 then
            for v_credit in select service_day,remaining_try from public.membership_daily_entitlements
              where membership_id=v_membership_id and service_day>=v_today and remaining_try>0
                and (p_borrow_future or service_day=v_today)
                and (products_used<max_products or service_day=v_slot_day)
              order by service_day for update loop
              exit when v_cost_left<=0;
              v_take:=least(v_cost_left,v_credit.remaining_try);
              update public.membership_daily_entitlements set remaining_try=remaining_try-v_take
                where membership_id=v_membership_id and service_day=v_credit.service_day;
              v_cost_left:=v_cost_left-v_take;
            end loop;
          end if;
          update public.membership_daily_entitlements set products_used=products_used+1
            where membership_id=v_membership_id and service_day=v_slot_day;
          v_covered:=v_covered+v_cover;
          v_due:=v_due+(v_price-v_cover);
          v_slot_day:=null;
        end loop;
      end loop;
      v_amount_due:=v_due;
      update public.memberships set remaining_credit_try=coalesce((
        select sum(d.remaining_try) from public.membership_daily_entitlements d
        where d.membership_id=v_membership_id and d.service_day>=v_today and d.products_used<d.max_products
      ),0) where id=v_membership_id;
    else
      v_amount_due:=v_subtotal;
    end if;
  end if;

  insert into public.orders(customer_id,membership_id,fulfillment,delivery_address,subtotal_try,amount_due_try)
    values(p_customer_id,v_membership_id,p_fulfillment,nullif(btrim(p_delivery_address),''),v_subtotal,v_amount_due)
    returning id into v_order_id;
  for v_item in select value from jsonb_array_elements(p_items) as rows(value) loop
    v_product_id:=v_item->>'product_id'; v_quantity:=(v_item->>'quantity')::integer;
    select name_tr,price_try into v_item_name,v_price from public.products where id=v_product_id and is_active=true;
    insert into public.order_items(order_id,product_id,item_name,quantity,unit_price_try,covered_by_membership)
      values(v_order_id,v_product_id,v_item_name,v_quantity,v_price,v_is_member and v_amount_due=0);
  end loop;
  return jsonb_build_object('order_id',v_order_id,'amount_due_try',v_amount_due,'covered_try',v_covered);
end;
$$;

revoke all on function public.submit_customer_order(uuid,text,text,jsonb,text,boolean) from public;
grant execute on function public.submit_customer_order(uuid,text,text,jsonb,text,boolean) to anon,authenticated;
