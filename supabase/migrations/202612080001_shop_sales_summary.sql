-- Staff-only revenue summary from payments confirmed as received at the shop.
-- Uses the shop's Europe/Istanbul clock for day, ISO week (Monday start), and month boundaries.
create or replace function public.shop_admin_sales_summary()
returns jsonb language plpgsql stable security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_now timestamptz := now();
  v_today date;
  v_today_start timestamptz;
  v_tomorrow_start timestamptz;
  v_yesterday_start timestamptz;
  v_week_start timestamptz;
  v_month_start timestamptz;
  v_result jsonb;
begin
  perform public._assert_shop_admin();

  v_today := timezone('Europe/Istanbul', v_now)::date;
  v_today_start := v_today::timestamp at time zone 'Europe/Istanbul';
  v_tomorrow_start := (v_today + 1)::timestamp at time zone 'Europe/Istanbul';
  v_yesterday_start := (v_today - 1)::timestamp at time zone 'Europe/Istanbul';
  v_week_start := date_trunc('week', v_today::timestamp) at time zone 'Europe/Istanbul';
  v_month_start := date_trunc('month', v_today::timestamp) at time zone 'Europe/Istanbul';

  select jsonb_build_object(
    'today_try', coalesce(sum(amount_due_try) filter (
      where shop_payment_confirmed_at >= v_today_start
        and shop_payment_confirmed_at < v_tomorrow_start
    ), 0),
    'yesterday_try', coalesce(sum(amount_due_try) filter (
      where shop_payment_confirmed_at >= v_yesterday_start
        and shop_payment_confirmed_at < v_today_start
    ), 0),
    'week_try', coalesce(sum(amount_due_try) filter (
      where shop_payment_confirmed_at >= v_week_start
        and shop_payment_confirmed_at < v_tomorrow_start
    ), 0),
    'month_try', coalesce(sum(amount_due_try) filter (
      where shop_payment_confirmed_at >= v_month_start
        and shop_payment_confirmed_at < v_tomorrow_start
    ), 0)
  )
  into v_result
  from public.orders
  where shop_payment_confirmed_at is not null;

  return v_result;
end;
$$;

revoke all on function public.shop_admin_sales_summary() from public, anon;
grant execute on function public.shop_admin_sales_summary() to authenticated;
