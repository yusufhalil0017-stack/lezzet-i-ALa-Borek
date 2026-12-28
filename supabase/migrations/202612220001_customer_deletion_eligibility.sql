-- Only expose the eligibility decision, never the protected shop identity.
create or replace function public.can_delete_customer_account()
returns boolean language sql stable security definer
set search_path = pg_catalog, public, auth
as $$
  select auth.uid() is not null
    and exists (select 1 from public.customer_profiles p where p.auth_user_id = auth.uid())
    and not exists (select 1 from auth.users u where u.id = auth.uid()
      and lower(u.email) = 'lezzetialaborek@gmail.com')
    and not exists (select 1 from public.shop_admins a where a.user_id = auth.uid() and a.role = 'owner');
$$;
revoke all on function public.can_delete_customer_account() from public, anon;
grant execute on function public.can_delete_customer_account() to authenticated;
