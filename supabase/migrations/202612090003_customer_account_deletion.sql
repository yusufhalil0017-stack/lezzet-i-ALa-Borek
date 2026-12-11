-- Customer account deletion: remove personal identifiers while keeping
-- anonymized order/accounting rows needed by the shop's history.
alter table public.customer_profiles
  add column if not exists deleted_at timestamptz;

alter table public.customer_profiles
  drop constraint if exists customer_contact_consent;
alter table public.customer_profiles
  add constraint customer_contact_consent
  check (deleted_at is not null or consent_order_contact = true);

create or replace function public.delete_customer_account_data()
returns jsonb language plpgsql security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_uid uuid := auth.uid();
  v_customer_id uuid;
begin
  if v_uid is null then
    raise exception 'CUSTOMER_SIGN_IN_REQUIRED' using errcode = '42501';
  end if;

  select id into v_customer_id
  from public.customer_profiles
  where auth_user_id = v_uid
  for update;

  -- Idempotent so the Edge Function can retry Auth deletion if the first
  -- administrative delete call failed after personal data was anonymized.
  if v_customer_id is null then
    return jsonb_build_object('anonymized', false);
  end if;

  update public.orders
  set status = case when status in ('completed', 'cancelled') then status else 'cancelled' end,
      delivery_address = case when fulfillment = 'delivery' then 'Removed after account deletion' else delivery_address end,
      customer_note = null,
      updated_at = now()
  where customer_id = v_customer_id;

  update public.memberships
  set status = 'cancelled'
  where customer_id = v_customer_id and status in ('pending', 'active');

  delete from public.notification_outbox where customer_id = v_customer_id;

  update public.customer_profiles
  set full_name = 'Deleted customer',
      email = 'deleted-' || id::text || '@deleted.invalid',
      phone = null,
      consent_order_contact = false,
      consent_version = 'withdrawn',
      auth_user_id = null,
      deleted_at = coalesce(deleted_at, now())
  where id = v_customer_id;

  return jsonb_build_object('anonymized', true);
end;
$$;

revoke all on function public.delete_customer_account_data() from public, anon;
grant execute on function public.delete_customer_account_data() to authenticated;
