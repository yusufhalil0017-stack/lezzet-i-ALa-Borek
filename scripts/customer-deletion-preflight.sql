do $$ begin
  if to_regclass('public.customer_profiles') is null
     or to_regclass('public.shop_admins') is null
     or to_regprocedure('public.delete_customer_account_data()') is null then
    raise exception 'Required customer deletion schema is missing';
  end if;
end $$;
