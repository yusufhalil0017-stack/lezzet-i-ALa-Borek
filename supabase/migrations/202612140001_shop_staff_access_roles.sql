-- Ensure explicit shop roles exist, protect the confirmed restaurant owner,
-- and keep all shop authorization checks tied to a current shop_admins row.
alter table public.shop_admins
  add column if not exists role text not null default 'staff';

alter table public.shop_admins
  drop constraint if exists shop_admins_role_check;
alter table public.shop_admins
  add constraint shop_admins_role_check check (role in ('owner', 'manager', 'staff'));

do $$
declare
  v_owner_id uuid;
  v_owner_email text;
begin
  select id, email into v_owner_id, v_owner_email
  from auth.users
  where lower(email) = 'lezzetialaborek@gmail.com'
  limit 1;

  if v_owner_id is null then
    raise exception 'RESTAURANT_OWNER_AUTH_USER_NOT_FOUND: confirm lezzetialaborek@gmail.com exists in Supabase Auth before applying this migration';
  end if;

  insert into public.shop_admins(user_id, email, role)
  values (v_owner_id, v_owner_email, 'owner')
  on conflict (user_id) do update
    set email = excluded.email,
        role = 'owner';
end;
$$;

create or replace function public._assert_shop_admin()
returns void
language plpgsql
stable
security definer
set search_path = pg_catalog, public, auth
as $$
begin
  if auth.uid() is null or not exists (
    select 1 from public.shop_admins a
    where a.user_id = auth.uid() and a.role in ('owner', 'manager', 'staff')
  ) then
    raise exception 'SHOP_ADMIN_REQUIRED' using errcode = '42501';
  end if;
end;
$$;
revoke all on function public._assert_shop_admin() from public, anon, authenticated;

create or replace function public._is_shop_admin()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, auth
as $$
  select auth.uid() is not null and exists (
    select 1 from public.shop_admins a
    where a.user_id = auth.uid() and a.role in ('owner', 'manager', 'staff')
  );
$$;
revoke all on function public._is_shop_admin() from public, anon;
grant execute on function public._is_shop_admin() to authenticated;

create or replace function public.shop_admin_current_role()
returns text
language sql
stable
security definer
set search_path = pg_catalog, public, auth
as $$
  select a.role from public.shop_admins a where a.user_id = auth.uid()
$$;
revoke all on function public.shop_admin_current_role() from public, anon;
grant execute on function public.shop_admin_current_role() to authenticated;

create or replace function public.shop_admin_list_staff()
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_caller_role text;
  v_result jsonb;
begin
  perform public._assert_shop_admin();
  select role into v_caller_role from public.shop_admins where user_id = auth.uid();
  if v_caller_role not in ('owner', 'manager') then
    raise exception 'SHOP_STAFF_MANAGEMENT_REQUIRED' using errcode = '42501';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'user_id', a.user_id,
    'email', a.email,
    'role', a.role,
    'created_at', a.created_at,
    'full_name', coalesce(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name', '')
  ) order by case a.role when 'owner' then 0 when 'manager' then 1 else 2 end, lower(a.email)), '[]'::jsonb)
  into v_result
  from public.shop_admins a
  left join auth.users u on u.id = a.user_id
  where v_caller_role = 'owner' or a.role = 'staff';

  return v_result;
end;
$$;
revoke all on function public.shop_admin_list_staff() from public, anon;
grant execute on function public.shop_admin_list_staff() to authenticated;
