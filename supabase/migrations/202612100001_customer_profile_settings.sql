-- Customer editable profile fields and private-per-user avatar uploads.
alter table public.customer_profiles
  add column if not exists avatar_url text;

-- Resolve existing profiles by Auth user ID so verified email changes update the
-- current account rather than trying to create a duplicate customer profile.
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
  if v_customer_id is null then
    select c.id into v_customer_id from public.customer_profiles c
      where lower(c.email) = v_email order by c.created_at desc limit 1 for update;
  end if;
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

create or replace function public.get_customer_account_profile()
returns jsonb language plpgsql stable security definer
set search_path = pg_catalog, public, auth
as $$
declare v_result jsonb;
begin
  if auth.uid() is null then raise exception 'CUSTOMER_SIGN_IN_REQUIRED'; end if;
  select jsonb_build_object(
    'id', c.id,
    'name', c.full_name,
    'email', c.email,
    'phone', coalesce(c.phone, ''),
    'avatarUrl', c.avatar_url
  ) into v_result
  from public.customer_profiles c where c.auth_user_id = auth.uid();
  if v_result is null then raise exception 'CUSTOMER_PROFILE_NOT_FOUND'; end if;
  return v_result;
end;
$$;
revoke all on function public.get_customer_account_profile() from public, anon;
grant execute on function public.get_customer_account_profile() to authenticated;

create or replace function public.update_customer_account_profile(
  p_full_name text,
  p_phone text,
  p_avatar_url text
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_uid uuid := auth.uid();
  v_profile public.customer_profiles%rowtype;
begin
  if v_uid is null then raise exception 'CUSTOMER_SIGN_IN_REQUIRED'; end if;
  if nullif(btrim(coalesce(p_full_name, '')), '') is null or length(btrim(p_full_name)) > 120 then
    raise exception 'CUSTOMER_NAME_INVALID';
  end if;
  if p_phone is not null and length(btrim(p_phone)) > 40 then raise exception 'CUSTOMER_PHONE_INVALID'; end if;
  if p_avatar_url is not null and length(p_avatar_url) > 2048 then raise exception 'CUSTOMER_AVATAR_URL_INVALID'; end if;

  update public.customer_profiles
    set full_name = btrim(p_full_name),
        phone = nullif(btrim(coalesce(p_phone, '')), ''),
        avatar_url = nullif(btrim(coalesce(p_avatar_url, '')), '')
    where auth_user_id = v_uid
    returning * into v_profile;
  if not found then raise exception 'CUSTOMER_PROFILE_NOT_FOUND'; end if;

  update auth.users
    set raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || jsonb_build_object(
      'full_name', v_profile.full_name,
      'phone', coalesce(v_profile.phone, '')
    )
    where id = v_uid;

  return jsonb_build_object(
    'id', v_profile.id,
    'name', v_profile.full_name,
    'email', v_profile.email,
    'phone', coalesce(v_profile.phone, ''),
    'avatarUrl', v_profile.avatar_url
  );
end;
$$;
revoke all on function public.update_customer_account_profile(text, text, text) from public, anon;
grant execute on function public.update_customer_account_profile(text, text, text) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('customer-avatars', 'customer-avatars', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists customer_avatar_insert_own_folder on storage.objects;
create policy customer_avatar_insert_own_folder on storage.objects
  for insert to authenticated
  with check (bucket_id = 'customer-avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists customer_avatar_select_own_folder on storage.objects;
create policy customer_avatar_select_own_folder on storage.objects
  for select to authenticated
  using (bucket_id = 'customer-avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists customer_avatar_update_own_folder on storage.objects;
create policy customer_avatar_update_own_folder on storage.objects
  for update to authenticated
  using (bucket_id = 'customer-avatars' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'customer-avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists customer_avatar_delete_own_folder on storage.objects;
create policy customer_avatar_delete_own_folder on storage.objects
  for delete to authenticated
  using (bucket_id = 'customer-avatars' and (storage.foldername(name))[1] = auth.uid()::text);
