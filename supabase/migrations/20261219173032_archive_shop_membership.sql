-- Remove memberships from the staff list while retaining invoices and account history.
begin;

alter table public.memberships add column if not exists archived_at timestamptz;

create or replace function public.shop_admin_archive_membership(p_membership_id uuid)
returns void language plpgsql security definer
set search_path = pg_catalog, public, auth
as $$
begin
  perform public._assert_shop_admin();
  update public.memberships
  set archived_at = now(),
      status = case when status in ('pending', 'active') then 'cancelled' else status end,
      auto_renew = false
  where id = p_membership_id and archived_at is null;
  if not found then raise exception 'MEMBERSHIP_NOT_FOUND_OR_ARCHIVED'; end if;
end;
$$;
revoke all on function public.shop_admin_archive_membership(uuid) from public, anon;
grant execute on function public.shop_admin_archive_membership(uuid) to authenticated;

create or replace function public.shop_admin_list_memberships()
returns jsonb language plpgsql stable security definer
set search_path = pg_catalog, public, auth
as $$
declare v_result jsonb;
begin
  perform public._assert_shop_admin();
  select coalesce(jsonb_agg(q.row_data order by q.created_at desc), '[]'::jsonb)
    into v_result
  from (
    select m.created_at, jsonb_build_object(
      'id', m.id, 'customer_id', m.customer_id, 'plan_id', m.plan_id,
      'status', m.status, 'starts_at', m.starts_at, 'ends_at', m.ends_at,
      'created_at', m.created_at, 'coin_limit', m.credit_limit_try,
      'coin_balance', coalesce((
        select sum(d.remaining_try) from public.membership_daily_entitlements d
        where d.membership_id = m.id
          and d.service_day >= timezone('Europe/Istanbul', now())::date
          and d.products_used < d.max_products
      ), 0),
      'customer', jsonb_build_object('full_name', c.full_name, 'email', c.email, 'phone', c.phone)
    ) as row_data
    from public.memberships m
    join public.customer_profiles c on c.id = m.customer_id
    where m.archived_at is null
    order by m.created_at desc limit 1000
  ) q;
  return v_result;
end;
$$;

create or replace function public.shop_admin_membership_summary()
returns jsonb language plpgsql stable security definer
set search_path = pg_catalog, public, auth
as $$
declare v_result jsonb;
begin
  perform public._assert_shop_admin();
  select jsonb_build_object(
    'total_count', count(*),
    'active_count', count(*) filter (where status = 'active' and starts_at <= now() and ends_at > now()),
    'pending_count', count(*) filter (where status = 'pending'),
    'other_count', count(*) filter (where status in ('cancelled', 'expired')
      or (status = 'active' and (starts_at > now() or ends_at <= now())))
  ) into v_result from public.memberships where archived_at is null;
  return v_result;
end;
$$;
revoke all on function public.shop_admin_list_memberships() from public, anon;
revoke all on function public.shop_admin_membership_summary() from public, anon;
grant execute on function public.shop_admin_list_memberships() to authenticated;
grant execute on function public.shop_admin_membership_summary() to authenticated;
commit;
