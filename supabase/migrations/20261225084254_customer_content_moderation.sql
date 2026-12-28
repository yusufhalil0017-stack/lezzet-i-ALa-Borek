-- Moderation records are private. Only narrow, authenticated RPCs expose them.
create table if not exists public.customer_moderation_blocks (
  user_id uuid primary key references auth.users(id) on delete cascade,
  reason text not null,
  blocked_at timestamptz not null default now()
);
create table if not exists public.customer_content_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references auth.users(id) on delete set null,
  target_user_id uuid references auth.users(id) on delete set null,
  category text not null check (category in ('profile_photo', 'app_issue')),
  reason text not null check (length(reason) between 3 and 1000),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
alter table public.customer_moderation_blocks enable row level security;
alter table public.customer_content_reports enable row level security;
revoke all on public.customer_moderation_blocks, public.customer_content_reports from public, anon, authenticated;
grant all on public.customer_moderation_blocks, public.customer_content_reports to service_role;

create or replace function public.is_customer_blocked()
returns boolean language sql stable security definer
set search_path = pg_catalog, public, auth as $$
  select exists (select 1 from public.customer_moderation_blocks b where b.user_id = auth.uid());
$$;
revoke all on function public.is_customer_blocked() from public, anon;
grant execute on function public.is_customer_blocked() to authenticated;

-- Existing access tokens must also be prevented from placing orders.
create or replace function public._guard_blocked_customer_purchase()
returns trigger language plpgsql security definer
set search_path = pg_catalog, public, auth as $$
begin
  if exists (
    select 1 from public.customer_profiles p
    join public.customer_moderation_blocks b on b.user_id = p.auth_user_id
    where p.id = new.customer_id
  ) then raise exception 'CUSTOMER_ACCOUNT_BLOCKED' using errcode = '42501'; end if;
  return new;
end;
$$;
revoke all on function public._guard_blocked_customer_purchase() from public, anon, authenticated;
drop trigger if exists guard_blocked_customer_order on public.orders;
create trigger guard_blocked_customer_order before insert on public.orders
  for each row execute function public._guard_blocked_customer_purchase();
drop trigger if exists guard_blocked_customer_membership on public.memberships;
create trigger guard_blocked_customer_membership before insert on public.memberships
  for each row execute function public._guard_blocked_customer_purchase();

-- Restrictive policies compose with the existing own-folder policies.
drop policy if exists block_customer_avatar_insert on storage.objects;
create policy block_customer_avatar_insert on storage.objects as restrictive
  for insert to authenticated with check (bucket_id <> 'customer-avatars' or not public.is_customer_blocked());
drop policy if exists block_customer_avatar_update on storage.objects;
create policy block_customer_avatar_update on storage.objects as restrictive
  for update to authenticated using (bucket_id <> 'customer-avatars' or not public.is_customer_blocked())
  with check (bucket_id <> 'customer-avatars' or not public.is_customer_blocked());

-- Switch the bucket to private after releasing the signed-URL client.
drop policy if exists shop_owner_review_customer_avatars on storage.objects;
create policy shop_owner_review_customer_avatars on storage.objects for select to authenticated
  using (bucket_id = 'customer-avatars' and public._is_shop_admin());

create or replace function public.report_app_content(p_reason text)
returns uuid language plpgsql security definer
set search_path = pg_catalog, public, auth as $$
declare v_id uuid;
begin
  if auth.uid() is null or public.is_customer_blocked() then
    raise exception 'SIGN_IN_REQUIRED' using errcode = '42501';
  end if;
  if length(btrim(coalesce(p_reason, ''))) not between 3 and 1000 then
    raise exception 'INVALID_REPORT';
  end if;
  insert into public.customer_content_reports(reporter_id, category, reason)
    values (auth.uid(), 'app_issue', btrim(p_reason)) returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.report_app_content(text) from public, anon;
grant execute on function public.report_app_content(text) to authenticated;

create or replace function public.shop_admin_report_avatar(p_target uuid, p_reason text)
returns uuid language plpgsql security definer
set search_path = pg_catalog, public, auth as $$
declare v_id uuid;
begin
  perform public._assert_shop_admin();
  if length(btrim(coalesce(p_reason, ''))) not between 3 and 1000 or not exists (
    select 1 from public.customer_profiles where auth_user_id = p_target and avatar_url is not null
  ) then raise exception 'INVALID_REPORT'; end if;
  insert into public.customer_content_reports(reporter_id, target_user_id, category, reason)
    values (auth.uid(), p_target, 'profile_photo', btrim(p_reason)) returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.shop_admin_report_avatar(uuid,text) from public, anon;
grant execute on function public.shop_admin_report_avatar(uuid,text) to authenticated;

create or replace function public.shop_admin_moderation_overview()
returns jsonb language plpgsql stable security definer
set search_path = pg_catalog, public, auth as $$
begin
  perform public._assert_shop_admin();
  return jsonb_build_object(
    'customers', coalesce((select jsonb_agg(x) from (
      select u.id as user_id, p.full_name, p.avatar_url, b.blocked_at,
        (lower(u.email) = 'lezzetialaborek@gmail.com' or exists (
          select 1 from public.shop_admins a where a.user_id = u.id and a.role = 'owner'
        )) as protected
      from auth.users u left join public.customer_profiles p on p.auth_user_id = u.id
      left join public.customer_moderation_blocks b on b.user_id = u.id
      where p.avatar_url is not null or b.user_id is not null
      order by p.full_name limit 200
    ) x), '[]'::jsonb),
    'reports', coalesce((select jsonb_agg(x) from (
      select id, target_user_id, category, reason, created_at, resolved_at
      from public.customer_content_reports order by created_at desc limit 200
    ) x), '[]'::jsonb)
  );
end;
$$;
revoke all on function public.shop_admin_moderation_overview() from public, anon;
grant execute on function public.shop_admin_moderation_overview() to authenticated;

-- Search also includes customers who have not uploaded a photo.
create or replace function public.shop_admin_find_moderation_customers(p_search text)
returns jsonb language plpgsql stable security definer
set search_path = pg_catalog, public, auth as $$
begin
  perform public._assert_shop_admin();
  if length(btrim(coalesce(p_search, ''))) < 3 then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(x) from (
    select u.id as user_id, p.full_name, p.avatar_url, b.blocked_at,
      (lower(u.email) = 'lezzetialaborek@gmail.com' or exists (
        select 1 from public.shop_admins a where a.user_id = u.id and a.role = 'owner'
      )) as protected
    from public.customer_profiles p join auth.users u on u.id = p.auth_user_id
    left join public.customer_moderation_blocks b on b.user_id = u.id
    where strpos(lower(coalesce(p.full_name, '')), lower(btrim(p_search))) > 0
       or strpos(lower(coalesce(u.email, '')), lower(btrim(p_search))) > 0
       or u.id::text = lower(btrim(p_search))
    order by p.full_name limit 50
  ) x), '[]'::jsonb);
end;
$$;
revoke all on function public.shop_admin_find_moderation_customers(text) from public, anon;
grant execute on function public.shop_admin_find_moderation_customers(text) to authenticated;

create or replace function public.shop_admin_resolve_report(p_report uuid)
returns void language plpgsql security definer
set search_path = pg_catalog, public, auth as $$
begin
  perform public._assert_shop_admin();
  update public.customer_content_reports set resolved_at = coalesce(resolved_at, now()) where id = p_report;
end;
$$;
revoke all on function public.shop_admin_resolve_report(uuid) from public, anon;
grant execute on function public.shop_admin_resolve_report(uuid) to authenticated;
