-- Customer accounts, live staff/customer order updates, and push-notification outbox.
alter table public.customer_profiles
  add column if not exists auth_user_id uuid references auth.users(id) on delete set null;
create unique index if not exists customer_profiles_auth_user_id_key
  on public.customer_profiles(auth_user_id) where auth_user_id is not null;

create or replace function public._is_shop_admin()
returns boolean language sql stable security definer
set search_path = pg_catalog, public, auth
as $$
  select auth.uid() is not null and exists(
    select 1 from public.shop_admins where user_id = auth.uid()
  );
$$;
revoke all on function public._is_shop_admin() from public, anon;
grant execute on function public._is_shop_admin() to authenticated;

-- Attach a verified Supabase account to an existing guest profile with the same email,
-- or create a new profile. Verification prevents another user from claiming that email.
create or replace function public.ensure_customer_account_profile(
  p_full_name text,
  p_phone text,
  p_consent boolean,
  p_consent_version text
)
returns jsonb language plpgsql security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_email_confirmed_at timestamptz;
  v_metadata jsonb;
  v_name text;
  v_customer_id uuid;
  v_profile public.customer_profiles%rowtype;
begin
  if v_uid is null then raise exception 'CUSTOMER_SIGN_IN_REQUIRED'; end if;
  select lower(btrim(u.email)), u.email_confirmed_at, u.raw_user_meta_data
    into v_email, v_email_confirmed_at, v_metadata
    from auth.users u where u.id = v_uid;
  if v_email is null or v_email_confirmed_at is null then raise exception 'CUSTOMER_EMAIL_NOT_VERIFIED'; end if;
  v_name := nullif(btrim(coalesce(p_full_name, '')), '');
  if v_name is null then v_name := nullif(btrim(coalesce(v_metadata->>'full_name', '')), ''); end if;
  if v_name is null then raise exception 'CUSTOMER_NAME_REQUIRED'; end if;
  if length(v_name) > 120 then raise exception 'CUSTOMER_NAME_INVALID'; end if;
  if p_consent is distinct from true then raise exception 'CONTACT_CONSENT_REQUIRED'; end if;
  if nullif(btrim(coalesce(p_consent_version, '')), '') is null then raise exception 'CONSENT_VERSION_REQUIRED'; end if;

  select c.id into v_customer_id from public.customer_profiles c
    where lower(c.email) = v_email order by c.created_at desc limit 1 for update;
  if v_customer_id is not null then
    select * into v_profile from public.customer_profiles where id = v_customer_id;
    if v_profile.auth_user_id is not null and v_profile.auth_user_id <> v_uid then
      raise exception 'CUSTOMER_EMAIL_ALREADY_LINKED';
    end if;
    update public.customer_profiles set
      auth_user_id = v_uid,
      full_name = v_name,
      phone = coalesce(nullif(btrim(p_phone), ''), phone),
      consent_order_contact = true,
      consent_version = p_consent_version,
      consented_at = now()
      where id = v_customer_id returning * into v_profile;
  else
    insert into public.customer_profiles(
      auth_user_id, full_name, email, phone, consent_order_contact, consent_version
    ) values (
      v_uid, v_name, v_email, nullif(btrim(p_phone), ''), true, p_consent_version
    ) returning * into v_profile;
  end if;
  return jsonb_build_object(
    'id', v_profile.id, 'name', v_profile.full_name,
    'email', v_profile.email, 'phone', coalesce(v_profile.phone, '')
  );
end;
$$;
revoke all on function public.ensure_customer_account_profile(text, text, boolean, text) from public, anon;
grant execute on function public.ensure_customer_account_profile(text, text, boolean, text) to authenticated;

create or replace function public.get_customer_account_profile()
returns jsonb language plpgsql stable security definer
set search_path = pg_catalog, public, auth
as $$
declare v_result jsonb;
begin
  if auth.uid() is null then raise exception 'CUSTOMER_SIGN_IN_REQUIRED'; end if;
  select jsonb_build_object('id', c.id, 'name', c.full_name, 'email', c.email, 'phone', coalesce(c.phone, ''))
    into v_result from public.customer_profiles c where c.auth_user_id = auth.uid();
  if v_result is null then raise exception 'CUSTOMER_PROFILE_NOT_FOUND'; end if;
  return v_result;
end;
$$;
revoke all on function public.get_customer_account_profile() from public, anon;
grant execute on function public.get_customer_account_profile() to authenticated;

drop function if exists public.get_customer_membership(uuid);
create function public.get_customer_membership(p_customer_id uuid)
returns table(
  status text, plan_id text, ends_at timestamptz, remaining_credit_try integer, credit_limit_try integer,
  daily_allowance_try integer, today_remaining_try integer, today_products_remaining integer,
  future_credit_try integer, future_products_remaining integer
)
language plpgsql stable security definer
set search_path = pg_catalog, public, auth
as $$
begin
  if auth.uid() is null or not exists (
    select 1 from public.customer_profiles c where c.id = p_customer_id and c.auth_user_id = auth.uid()
  ) then raise exception 'CUSTOMER_ACCOUNT_REQUIRED' using errcode = '42501'; end if;
  return query
  with today as (select timezone('Europe/Istanbul', now())::date as d)
  select m.status, m.plan_id, m.ends_at,
    coalesce((select sum(x.remaining_try) from public.membership_daily_entitlements x, today t
      where x.membership_id = m.id and x.service_day >= t.d and x.products_used < x.max_products), 0)::integer,
    m.credit_limit_try, p.daily_allowance_try,
    coalesce((select x.remaining_try from public.membership_daily_entitlements x, today t
      where x.membership_id = m.id and x.service_day = t.d and x.products_used < x.max_products), 0)::integer,
    greatest(0, 3 - coalesce((select x.products_used from public.membership_daily_entitlements x, today t
      where x.membership_id = m.id and x.service_day = t.d), 3)),
    coalesce((select sum(x.remaining_try) from public.membership_daily_entitlements x, today t
      where x.membership_id = m.id and x.service_day > t.d and x.products_used < x.max_products), 0)::integer,
    coalesce((select sum(3 - x.products_used) from public.membership_daily_entitlements x, today t
      where x.membership_id = m.id and x.service_day > t.d), 0)::integer
  from public.memberships m join public.subscription_plans p on p.id = m.plan_id
  where m.customer_id = p_customer_id
    and (m.status = 'pending' or (m.status = 'active' and m.starts_at <= now() and m.ends_at > now()))
  order by case when m.status = 'active' then 0 else 1 end, m.created_at desc limit 1;
end;
$$;
revoke all on function public.get_customer_membership(uuid) from public, anon;
grant execute on function public.get_customer_membership(uuid) to authenticated;

create or replace function public.get_customer_coin_history(p_customer_id uuid)
returns jsonb language plpgsql stable security definer
set search_path = pg_catalog, public, auth
as $$
begin
  if auth.uid() is null or not exists (
    select 1 from public.customer_profiles c where c.id = p_customer_id and c.auth_user_id = auth.uid()
  ) then raise exception 'CUSTOMER_ACCOUNT_REQUIRED' using errcode = '42501'; end if;
  return public._membership_coin_history(p_customer_id, null);
end;
$$;
revoke all on function public.get_customer_coin_history(uuid) from public, anon;
grant execute on function public.get_customer_coin_history(uuid) to authenticated;

-- Keep direct Realtime row access limited to the signed-in customer or shop staff.
alter table public.customer_profiles enable row level security;
alter table public.memberships enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
drop policy if exists customer_profiles_account_read on public.customer_profiles;
create policy customer_profiles_account_read on public.customer_profiles for select to authenticated
  using (auth_user_id = auth.uid() or public._is_shop_admin());
drop policy if exists memberships_account_read on public.memberships;
create policy memberships_account_read on public.memberships for select to authenticated
  using (
    public._is_shop_admin() or exists (
      select 1 from public.customer_profiles c where c.id = customer_id and c.auth_user_id = auth.uid()
    )
  );
drop policy if exists orders_account_read on public.orders;
create policy orders_account_read on public.orders for select to authenticated
  using (
    public._is_shop_admin() or exists (
      select 1 from public.customer_profiles c where c.id = customer_id and c.auth_user_id = auth.uid()
    )
  );
drop policy if exists order_items_account_read on public.order_items;
create policy order_items_account_read on public.order_items for select to authenticated
  using (
    public._is_shop_admin() or exists (
      select 1 from public.orders o join public.customer_profiles c on c.id = o.customer_id
      where o.id = order_id and c.auth_user_id = auth.uid()
    )
  );
grant select on public.customer_profiles, public.memberships, public.orders, public.order_items to authenticated;

-- Customer checkout functions already validate IDs. This trigger additionally binds
-- every inserted order to the signed-in owner (or an explicitly authorized staff account).
create or replace function public._assert_order_customer_session()
returns trigger language plpgsql security definer
set search_path = pg_catalog, public, auth
as $$
begin
  if not public._is_shop_admin() and not exists (
    select 1 from public.customer_profiles c
    where c.id = new.customer_id and c.auth_user_id = auth.uid()
  ) then
    raise exception 'CUSTOMER_ACCOUNT_REQUIRED' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function public._assert_order_customer_session() from public, anon, authenticated;
drop trigger if exists assert_order_customer_session on public.orders;
create trigger assert_order_customer_session before insert on public.orders
  for each row execute function public._assert_order_customer_session();

-- Keep Realtime enabled for the two tables that carry order and membership state.
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'orders') then
    alter publication supabase_realtime add table public.orders;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'memberships') then
    alter publication supabase_realtime add table public.memberships;
  end if;
end;
$$;

create table if not exists public.push_device_tokens (
  expo_push_token text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  customer_id uuid references public.customer_profiles(id) on delete cascade,
  recipient_role text not null check (recipient_role in ('customer', 'staff')),
  language text not null default 'ar' check (language in ('ar', 'tr', 'en')),
  updated_at timestamptz not null default now(),
  check ((recipient_role = 'customer' and customer_id is not null) or (recipient_role = 'staff' and customer_id is null))
);
alter table public.push_device_tokens enable row level security;
revoke all on public.push_device_tokens from public, anon, authenticated;

create table if not exists public.notification_outbox (
  id bigint generated always as identity primary key,
  event_type text not null,
  recipient_role text not null check (recipient_role in ('customer', 'staff')),
  customer_id uuid references public.customer_profiles(id) on delete cascade,
  order_id uuid references public.orders(id) on delete cascade,
  membership_id uuid references public.memberships(id) on delete cascade,
  created_at timestamptz not null default now(),
  delivered_at timestamptz,
  check ((recipient_role = 'customer' and customer_id is not null) or recipient_role = 'staff')
);
alter table public.notification_outbox enable row level security;
revoke all on public.notification_outbox from public, anon, authenticated;

create or replace function public.register_push_device(p_expo_push_token text, p_language text default 'ar')
returns void language plpgsql security definer
set search_path = pg_catalog, public, auth
as $$
declare v_customer_id uuid; v_role text; v_lang text; v_already_registered boolean;
begin
  if auth.uid() is null then raise exception 'CUSTOMER_SIGN_IN_REQUIRED'; end if;
  if p_expo_push_token is null or p_expo_push_token !~ '^(ExponentPushToken|ExpoPushToken)\[' then raise exception 'INVALID_PUSH_TOKEN'; end if;
  v_lang := case when p_language in ('ar','tr','en') then p_language else 'ar' end;
  if public._is_shop_admin() then
    v_role := 'staff';
    v_customer_id := null;
  else
    v_role := 'customer';
    select c.id into v_customer_id from public.customer_profiles c where c.auth_user_id = auth.uid();
    if v_customer_id is null then raise exception 'CUSTOMER_PROFILE_NOT_FOUND'; end if;
  end if;
  select exists(select 1 from public.push_device_tokens d where d.expo_push_token = p_expo_push_token
    and d.user_id = auth.uid() and d.recipient_role = v_role) into v_already_registered;
  insert into public.push_device_tokens(expo_push_token, user_id, customer_id, recipient_role, language)
  values(p_expo_push_token, auth.uid(), v_customer_id, v_role, v_lang)
  on conflict (expo_push_token) do update set
    user_id = excluded.user_id, customer_id = excluded.customer_id,
    recipient_role = excluded.recipient_role, language = excluded.language, updated_at = now();
  if v_role = 'customer' and not v_already_registered then
    insert into public.notification_outbox(event_type, recipient_role, customer_id)
      values('welcome', 'customer', v_customer_id);
  end if;
end;
$$;
revoke all on function public.register_push_device(text, text) from public, anon;
grant execute on function public.register_push_device(text, text) to authenticated;

create or replace function public.unregister_push_device(p_expo_push_token text)
returns void language sql security definer
set search_path = pg_catalog, public, auth
as $$
  delete from public.push_device_tokens where expo_push_token = p_expo_push_token and user_id = auth.uid();
$$;
revoke all on function public.unregister_push_device(text) from public, anon;
grant execute on function public.unregister_push_device(text) to authenticated;

create or replace function public._queue_order_notification()
returns trigger language plpgsql security definer
set search_path = pg_catalog, public
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.notification_outbox(event_type, recipient_role, customer_id, order_id, membership_id)
      values('order_new', 'staff', new.customer_id, new.id, new.membership_id);
    return new;
  end if;
  if new.status is distinct from old.status and not exists (
    select 1 from public.memberships m where m.id = new.membership_id and m.status = 'pending'
  ) then
    if new.status = 'cancelled' then
      insert into public.notification_outbox(event_type, recipient_role, customer_id, order_id, membership_id)
        values('order_cancelled', 'customer', new.customer_id, new.id, new.membership_id);
    elsif new.status in ('confirmed', 'preparing', 'ready', 'out_for_delivery', 'completed') then
      insert into public.notification_outbox(event_type, recipient_role, customer_id, order_id, membership_id)
        values('order_' || new.status, 'customer', new.customer_id, new.id, new.membership_id);
    end if;
  end if;
  if new.shop_payment_confirmed_at is distinct from old.shop_payment_confirmed_at
      and new.shop_payment_confirmed_at is not null
      and not exists(select 1 from public.memberships m where m.id = new.membership_id and m.status = 'pending') then
    insert into public.notification_outbox(event_type, recipient_role, customer_id, order_id, membership_id)
      values('payment_confirmed', 'customer', new.customer_id, new.id, new.membership_id);
  end if;
  return new;
end;
$$;
revoke all on function public._queue_order_notification() from public, anon, authenticated;
drop trigger if exists queue_order_notification on public.orders;
create trigger queue_order_notification after insert or update of status, shop_payment_confirmed_at on public.orders
  for each row execute function public._queue_order_notification();

create or replace function public._queue_membership_notification()
returns trigger language plpgsql security definer
set search_path = pg_catalog, public
as $$
begin
  if new.status is distinct from old.status and new.status in ('active', 'cancelled') then
    insert into public.notification_outbox(event_type, recipient_role, customer_id, membership_id)
      values(case new.status when 'active' then 'subscription_confirmed' else 'subscription_cancelled' end,
        'customer', new.customer_id, new.id);
  end if;
  return new;
end;
$$;
revoke all on function public._queue_membership_notification() from public, anon, authenticated;
drop trigger if exists queue_membership_notification on public.memberships;
create trigger queue_membership_notification after update of status on public.memberships
  for each row execute function public._queue_membership_notification();
