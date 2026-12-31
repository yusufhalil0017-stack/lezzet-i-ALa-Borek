-- NULL means the recipe has not been verified. An empty array means the
-- owner verified that none of the listed allergens are ingredients.
alter table public.products add column if not exists allergens text[];
alter table public.products drop constraint if exists products_allergens_valid;
alter table public.products add constraint products_allergens_valid check (
  allergens is null or (array_position(allergens, null) is null and allergens <@ array[
    'wheat','milk','egg','nuts','peanuts','soy','sesame','fish','crustaceans',
    'molluscs','celery','mustard','lupin','sulphites','barley','rye','oats'
  ]::text[])
);

create or replace function public.shop_admin_set_product_allergens(p_id text, p_allergens text[])
returns void language plpgsql security definer
set search_path = pg_catalog, public, auth as $fn$
begin
  perform public._assert_shop_admin();
  update public.products set allergens = p_allergens, updated_at = now() where id = p_id;
  if not found then raise exception 'PRODUCT_NOT_FOUND'; end if;
end;
$fn$;
revoke all on function public.shop_admin_set_product_allergens(text,text[]) from public, anon;
grant execute on function public.shop_admin_set_product_allergens(text,text[]) to authenticated;

-- The Edge Function marks the request and removes the storage object first.
-- Prevent direct RPC calls from orphaning an avatar or an active Auth user.
create or replace function public.delete_customer_account_data()
returns jsonb language plpgsql security definer
set search_path = pg_catalog, public, auth as $fn$
declare v_uid uuid := auth.uid(); v_customer_id uuid;
begin
  if v_uid is null then raise exception 'CUSTOMER_SIGN_IN_REQUIRED' using errcode = '42501'; end if;
  if exists (select 1 from auth.users u where u.id = v_uid and lower(u.email) = 'lezzetialaborek@gmail.com')
     or exists (select 1 from public.shop_admins a where a.user_id = v_uid and a.role = 'owner') then
    raise exception 'SHOP_OWNER_ACCOUNT_PROTECTED' using errcode = '42501';
  end if;
  if not exists (select 1 from auth.users u where u.id = v_uid
      and u.raw_app_meta_data ->> 'customer_account_deletion_requested' = 'true') then
    raise exception 'ACCOUNT_DELETION_NOT_REQUESTED' using errcode = '42501';
  end if;
  if exists (select 1 from storage.objects where bucket_id = 'customer-avatars'
      and (storage.foldername(name))[1] = v_uid::text) then
    raise exception 'ACCOUNT_AVATAR_DELETION_REQUIRED';
  end if;
  select id into v_customer_id from public.customer_profiles where auth_user_id = v_uid for update;
  if v_customer_id is null then return jsonb_build_object('anonymized', false); end if;
  update public.orders set
    status = case when status in ('completed','cancelled') then status else 'cancelled' end,
    delivery_address = case when fulfillment = 'delivery' then 'Removed after account deletion' else delivery_address end,
    customer_note = null, updated_at = now() where customer_id = v_customer_id;
  update public.memberships set status = 'cancelled'
    where customer_id = v_customer_id and status in ('pending','active');
  delete from public.notification_outbox where customer_id = v_customer_id;
  delete from public.push_device_tokens where customer_id = v_customer_id;
  delete from public.customer_content_reports where reporter_id = v_uid or target_user_id = v_uid;
  update public.customer_profiles set full_name = 'Deleted customer',
    email = 'deleted-' || id::text || '@deleted.invalid', phone = null, avatar_url = null,
    consent_order_contact = false, consent_version = 'withdrawn', auth_user_id = null,
    deleted_at = coalesce(deleted_at, now()) where id = v_customer_id;
  return jsonb_build_object('anonymized', true);
end;
$fn$;
revoke all on function public.delete_customer_account_data() from public, anon;
grant execute on function public.delete_customer_account_data() to authenticated;
