-- Keep customer history bound to Auth user IDs even with email autoconfirm.
create or replace function public.ensure_customer_account_profile(
  p_full_name text,
  p_phone text,
  p_consent boolean,
  p_consent_version text
)
returns jsonb language plpgsql security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_email_confirmed_at timestamptz;
  v_metadata jsonb;
  v_name text;
  v_customer_id uuid;
  v_profile public.customer_profiles%rowtype;
begin
  if v_uid is null then raise exception 'CUSTOMER_SIGN_IN_REQUIRED'; end if;
  select lower(btrim(u.email)), u.email_confirmed_at, u.raw_user_meta_data
    into v_email, v_email_confirmed_at, v_metadata
    from auth.users u where u.id = v_uid;
  if v_email is null or v_email_confirmed_at is null then raise exception 'CUSTOMER_EMAIL_NOT_VERIFIED'; end if;
  v_name := nullif(btrim(coalesce(p_full_name, '')), '');
  if v_name is null then v_name := nullif(btrim(coalesce(v_metadata->>'full_name', '')), ''); end if;
  if v_name is null then raise exception 'CUSTOMER_NAME_REQUIRED'; end if;
  if length(v_name) > 120 then raise exception 'CUSTOMER_NAME_INVALID'; end if;
  if p_consent is distinct from true then raise exception 'CONTACT_CONSENT_REQUIRED'; end if;
  if nullif(btrim(coalesce(p_consent_version, '')), '') is null then raise exception 'CONSENT_VERSION_REQUIRED'; end if;

  select c.id into v_customer_id from public.customer_profiles c
    where c.auth_user_id = v_uid for update;
  -- Never claim a guest profile by email. Email may be unverified when
  -- automatic confirmation is enabled in Supabase Auth.
  if v_customer_id is not null then
    select * into v_profile from public.customer_profiles where id = v_customer_id;
    if v_profile.auth_user_id is not null and v_profile.auth_user_id <> v_uid then
      raise exception 'CUSTOMER_EMAIL_ALREADY_LINKED';
    end if;
    update public.customer_profiles set
      auth_user_id = v_uid,
      full_name = v_name,
      email = v_email,
      phone = coalesce(nullif(btrim(p_phone), ''), phone),
      consent_order_contact = true,
      consent_version = p_consent_version,
      consented_at = now()
      where id = v_customer_id returning * into v_profile;
  else
    insert into public.customer_profiles(
      auth_user_id, full_name, email, phone, consent_order_contact, consent_version
    ) values (
      v_uid, v_name, v_email, nullif(btrim(p_phone), ''), true, p_consent_version
    ) returning * into v_profile;
  end if;
  return jsonb_build_object(
    'id', v_profile.id,
    'name', v_profile.full_name,
    'email', v_profile.email,
    'phone', coalesce(v_profile.phone, ''),
    'avatarUrl', v_profile.avatar_url
  );
end;
$$;
revoke all on function public.ensure_customer_account_profile(text, text, boolean, text) from public, anon;
grant execute on function public.ensure_customer_account_profile(text, text, boolean, text) to authenticated;

