-- Only the restaurant owner's verified Auth identity may access shop data.
begin;

create or replace function public._is_shop_admin()
returns boolean
language sql stable security definer
set search_path = pg_catalog, public, auth
as $$
  select auth.uid() is not null and exists (
    select 1
    from public.shop_admins a
    join auth.users u on u.id = a.user_id
    where a.user_id = auth.uid()
      and a.role = 'owner'
      and lower(u.email) = 'lezzetialaborek@gmail.com'
      and u.email_confirmed_at is not null
  );
$$;
revoke all on function public._is_shop_admin() from public, anon;
grant execute on function public._is_shop_admin() to authenticated;

create or replace function public._assert_shop_admin()
returns void
language plpgsql stable security definer
set search_path = pg_catalog, public, auth
as $$
begin
  if not public._is_shop_admin() then
    raise exception 'SHOP_ADMIN_REQUIRED' using errcode = '42501';
  end if;
end;
$$;
revoke all on function public._assert_shop_admin() from public, anon, authenticated;

create or replace function public.shop_admin_current_role()
returns text
language sql stable security definer
set search_path = pg_catalog, public, auth
as $$
  select case when public._is_shop_admin() then 'owner'::text else null::text end;
$$;
revoke all on function public.shop_admin_current_role() from public, anon;
grant execute on function public.shop_admin_current_role() to authenticated;

-- Preserve old records for order history while showing only the owner here.
create or replace function public.shop_admin_list_staff()
returns jsonb
language plpgsql stable security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_result jsonb;
begin
  perform public._assert_shop_admin();
  select coalesce(jsonb_agg(jsonb_build_object(
    'user_id', a.user_id, 'email', u.email, 'role', 'owner',
    'created_at', a.created_at,
    'full_name', coalesce(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name', '')
  )), '[]'::jsonb) into v_result
  from public.shop_admins a join auth.users u on u.id = a.user_id
  where a.user_id = auth.uid();
  return v_result;
end;
$$;
revoke all on function public.shop_admin_list_staff() from public, anon;
grant execute on function public.shop_admin_list_staff() to authenticated;

commit;
