-- A device can have both a customer session and a shop session.
-- Keep one current account per device per role, replacing the previous account
-- when another account signs in under that role.
alter table public.push_device_tokens drop constraint push_device_tokens_pkey;
alter table public.push_device_tokens add primary key (expo_push_token, recipient_role);

create or replace function public.register_push_device(p_expo_push_token text, p_language text default 'ar')
returns void language plpgsql security definer
set search_path = pg_catalog, public, auth
as $$
declare v_customer_id uuid; v_role text; v_lang text; v_already_registered boolean;
begin
  if auth.uid() is null then raise exception 'CUSTOMER_SIGN_IN_REQUIRED'; end if;
  if p_expo_push_token is null or p_expo_push_token !~ '^(ExponentPushToken|ExpoPushToken)\[' then raise exception 'INVALID_PUSH_TOKEN'; end if;
  v_lang := case when p_language in ('ar','tr','en') then p_language else 'ar' end;
  if public._is_shop_admin() then
    v_role := 'staff';
    v_customer_id := null;
  else
    v_role := 'customer';
    select c.id into v_customer_id from public.customer_profiles c where c.auth_user_id = auth.uid();
    if v_customer_id is null then raise exception 'CUSTOMER_PROFILE_NOT_FOUND'; end if;
  end if;
  select exists(select 1 from public.push_device_tokens d where d.expo_push_token = p_expo_push_token
    and d.user_id = auth.uid() and d.recipient_role = v_role) into v_already_registered;
  insert into public.push_device_tokens(expo_push_token, user_id, customer_id, recipient_role, language)
  values(p_expo_push_token, auth.uid(), v_customer_id, v_role, v_lang)
  on conflict (expo_push_token, recipient_role) do update set
    user_id = excluded.user_id, customer_id = excluded.customer_id,
    language = excluded.language, updated_at = now();
  if v_role = 'customer' and not v_already_registered then
    insert into public.notification_outbox(event_type, recipient_role, customer_id)
      values('welcome', 'customer', v_customer_id);
  end if;
end;
$$;
revoke all on function public.register_push_device(text, text) from public, anon;
grant execute on function public.register_push_device(text, text) to authenticated;
