-- Owner, manager, and staff access for Shop Management.
-- Existing admins retain their shop access as staff. Set the real owner explicitly
-- after confirming that owner's Supabase Auth account; do not infer ownership by age.
alter table public.shop_admins
  add column if not exists role text not null default 'staff';

alter table public.shop_admins
  drop constraint if exists shop_admins_role_check;
alter table public.shop_admins
  add constraint shop_admins_role_check check (role in ('owner', 'manager', 'staff'));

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
declare v_result jsonb;
begin
  perform public._assert_shop_admin();
  if not exists (select 1 from public.shop_admins where user_id = auth.uid() and role in ('owner', 'manager')) then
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
  where (select role from public.shop_admins where user_id = auth.uid()) = 'owner'
     or a.role = 'staff';

  return v_result;
end;
$$;
revoke all on function public.shop_admin_list_staff() from public, anon;
grant execute on function public.shop_admin_list_staff() to authenticated;
