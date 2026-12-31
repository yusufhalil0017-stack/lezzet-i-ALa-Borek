alter table public.products add column if not exists is_available boolean not null default true;

create table if not exists public.shop_service_settings (
  id boolean primary key default true check (id),
  weekly_hours jsonb,
  pickup_minutes integer check (pickup_minutes between 1 and 240),
  updated_at timestamptz not null default now()
);
insert into public.shop_service_settings(id) values (true) on conflict do nothing;
alter table public.shop_service_settings enable row level security;
revoke all on public.shop_service_settings from public, anon, authenticated;
grant select on public.shop_service_settings to anon, authenticated;
drop policy if exists shop_service_settings_read on public.shop_service_settings;
create policy shop_service_settings_read on public.shop_service_settings for select to anon, authenticated using (true);

create or replace function public.shop_admin_set_service_settings(p_hours jsonb, p_minutes integer)
returns void language plpgsql security definer set search_path = pg_catalog, public, auth as $fn$
declare d integer; entry jsonb;
begin
  perform public._assert_shop_admin();
  if p_minutes is not null and p_minutes not between 1 and 240 then raise exception 'INVALID_PICKUP_TIME'; end if;
  if p_hours is not null then
    if jsonb_typeof(p_hours) <> 'object' or (select count(*) from jsonb_object_keys(p_hours)) <> 7 then raise exception 'INVALID_HOURS'; end if;
    for d in 0..6 loop
      entry := p_hours -> d::text;
      if entry is null then raise exception 'INVALID_HOURS'; end if;
      if entry <> 'null'::jsonb then
        if jsonb_typeof(entry) <> 'object' or coalesce(entry->>'open','') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
          or coalesce(entry->>'close','') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
          or entry->>'open' >= entry->>'close' then raise exception 'INVALID_HOURS'; end if;
      end if;
    end loop;
  end if;
  update public.shop_service_settings set weekly_hours=p_hours, pickup_minutes=p_minutes, updated_at=now() where id;
end;
$fn$;
create or replace function public.shop_admin_set_product_availability(p_id text, p_available boolean)
returns void language plpgsql security definer set search_path = pg_catalog, public, auth as $fn$
begin
  perform public._assert_shop_admin();
  if p_available is null then raise exception 'INVALID_AVAILABILITY'; end if;
  update public.products set is_available=p_available, updated_at=now() where id=p_id;
  if not found then raise exception 'PRODUCT_NOT_FOUND'; end if;
end;
$fn$;
revoke all on function public.shop_admin_set_service_settings(jsonb,integer), public.shop_admin_set_product_availability(text,boolean) from public, anon;
grant execute on function public.shop_admin_set_service_settings(jsonb,integer), public.shop_admin_set_product_availability(text,boolean) to authenticated;

create or replace function public._guard_product_availability()
returns trigger language plpgsql security definer set search_path = pg_catalog, public as $fn$
begin
  if new.product_id is not null then
    perform 1 from public.products where id=new.product_id and is_active and is_available for share;
    if not found then raise exception 'PRODUCT_UNAVAILABLE'; end if;
  end if;
  return new;
end;
$fn$;
drop trigger if exists guard_product_availability on public.order_items;
create trigger guard_product_availability before insert on public.order_items
for each row execute function public._guard_product_availability();

-- Hours are displayed in the restaurant's local time in Lefkoşa.
