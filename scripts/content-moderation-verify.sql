select
  to_regprocedure('public.report_app_content(text)') is not null as reporting_installed,
  to_regprocedure('public.shop_admin_moderation_overview()') is not null as review_installed,
  to_regprocedure('public.is_customer_blocked()') is not null as block_guard_installed,
  exists(select 1 from pg_trigger where tgname = 'guard_blocked_customer_order' and not tgisinternal) as order_guard_installed,
  exists(select 1 from pg_trigger where tgname = 'guard_blocked_customer_membership' and not tgisinternal) as membership_guard_installed;
