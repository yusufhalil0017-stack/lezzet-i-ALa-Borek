-- Staff-only totals for all membership records, independent of the recent list limit.
create or replace function public.shop_admin_membership_summary()
returns jsonb language plpgsql stable security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_result jsonb;
begin
  perform public._assert_shop_admin();

  select jsonb_build_object(
    'total_count', count(*),
    'active_count', count(*) filter (
      where status = 'active'
        and starts_at <= now()
        and ends_at > now()
    ),
    'pending_count', count(*) filter (where status = 'pending'),
    'other_count', count(*) filter (
      where status in ('cancelled', 'expired')
        or (status = 'active' and (starts_at > now() or ends_at <= now()))
    )
  )
  into v_result
  from public.memberships;

  return v_result;
end;
$$;

revoke all on function public.shop_admin_membership_summary() from public, anon;
grant execute on function public.shop_admin_membership_summary() to authenticated;
