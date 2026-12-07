-- Lezzet-i Âlâ Börek initial schema.
-- Customer/order tables are private. Only the customer intake form may INSERT
-- a consented contact record; it cannot read customer data back.

create extension if not exists pgcrypto;

create table if not exists public.products (
  id text primary key,
  name_tr text not null,
  name_ar text not null,
  name_en text not null,
  category text not null check (category in ('bakery', 'dessert', 'drinks')),
  price_try integer not null check (price_try >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.subscription_plans (
  id text primary key,
  name_tr text not null,
  name_ar text not null,
  name_en text not null,
  price_try integer not null check (price_try >= 0),
  duration interval not null,
  includes_menu_items boolean not null default true,
  is_active boolean not null default true
);

create table if not exists public.customer_profiles (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (length(btrim(full_name)) between 1 and 120),
  email text,
  phone text,
  consent_order_contact boolean not null default false,
  consent_version text not null,
  consented_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint customer_has_contact check (
    (email is not null and length(btrim(email)) > 3)
    or (phone is not null and length(regexp_replace(phone, '[^0-9]', '', 'g')) >= 7)
  ),
  constraint customer_contact_consent check (consent_order_contact = true)
);

create table if not exists public.memberships (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customer_profiles(id),
  plan_id text not null references public.subscription_plans(id),
  status text not null default 'pending' check (status in ('pending', 'active', 'expired', 'cancelled')),
  starts_at timestamptz,
  ends_at timestamptz,
  auto_renew boolean not null default false,
  created_at timestamptz not null default now(),
  check (ends_at is null or starts_at is null or ends_at > starts_at)
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customer_profiles(id),
  membership_id uuid references public.memberships(id),
  fulfillment text not null check (fulfillment in ('pickup', 'delivery')),
  delivery_address text,
  status text not null default 'new' check (status in ('new', 'confirmed', 'preparing', 'ready', 'out_for_delivery', 'completed', 'cancelled')),
  subtotal_try integer not null default 0 check (subtotal_try >= 0),
  amount_due_try integer not null default 0 check (amount_due_try >= 0),
  currency text not null default 'TRY' check (currency = 'TRY'),
  customer_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (fulfillment <> 'delivery' or nullif(btrim(delivery_address), '') is not null)
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id text references public.products(id),
  item_name text not null,
  quantity integer not null check (quantity > 0),
  unit_price_try integer not null check (unit_price_try >= 0),
  covered_by_membership boolean not null default false,
  created_at timestamptz not null default now()
);

insert into public.products (id, name_tr, name_ar, name_en, category, price_try) values
  ('kir-pidesi', 'Kır Pidesi', 'فطيرة ريفية', 'Country Pide', 'bakery', 150),
  ('kol-boregi-porsiyon', 'Kol Böreği Porsiyon', 'بورك كول (حصة)', 'Kol Böreği (portion)', 'bakery', 250),
  ('kurt-boregi-porsiyon', 'Kürt Böreği Porsiyon', 'بورك كردي (حصة)', 'Kurdish Börek (portion)', 'bakery', 200),
  ('su-boregi-porsiyon', 'Su Böreği Porsiyon', 'بورك الماء (حصة)', 'Su Böreği (portion)', 'bakery', 250),
  ('boyoz', 'Boyoz', 'بويز', 'Boyoz', 'bakery', 100),
  ('pogaca-sade', 'Poğaça Sade', 'بوغاتشا سادة', 'Plain Poğaça', 'bakery', 50),
  ('pogaca-peynirli', 'Poğaça Peynirli', 'بوغاتشا بالجبن', 'Cheese Poğaça', 'bakery', 80),
  ('pogaca-kasarli', 'Poğaça Kaşarlı', 'بوغاتشا بجبنة كاشار', 'Kaşar Cheese Poğaça', 'bakery', 80),
  ('pogaca-zeytinli', 'Poğaça Zeytinli', 'بوغاتشا بالزيتون', 'Olive Poğaça', 'bakery', 80),
  ('acma-sade', 'Açma Sade', 'آتشما سادة', 'Plain Açma', 'bakery', 50),
  ('acma-kasarli', 'Açma Kaşarlı', 'آتشما بجبنة كاشار', 'Kaşar Cheese Açma', 'bakery', 80),
  ('acma-zeytinli', 'Açma Zeytinli', 'آتشما بالزيتون', 'Olive Açma', 'bakery', 80),
  ('acma-cikolatali', 'Açma Çikolatalı', 'آتشما بالشوكولاتة', 'Chocolate Açma', 'bakery', 80),
  ('pizza', 'Pizza', 'بيتزا', 'Pizza', 'bakery', 100),
  ('simit-sade', 'Simit Sade', 'سميت سادة', 'Plain Simit', 'bakery', 50),
  ('simit-tereyagli', 'Simit Tereyağlı', 'سميت بالزبدة', 'Butter Simit', 'bakery', 70),
  ('simit-kasarli', 'Simit Kaşarlı', 'سميت بجبنة كاشار', 'Kaşar Cheese Simit', 'bakery', 80),
  ('simit-zeytinli', 'Simit Zeytinli', 'سميت بالزيتون', 'Olive Simit', 'bakery', 80),
  ('sandvic', 'Sandviç', 'ساندويتش', 'Sandwich', 'bakery', 250),
  ('kucuk-cay', 'Küçük Çay', 'شاي صغير', 'Small Tea', 'drinks', 30),
  ('buyuk-cay', 'Büyük Çay', 'شاي كبير', 'Large Tea', 'drinks', 50),
  ('ekler-kg', 'Ekler Kg', 'إكلير (كيلوغرام)', 'Eclair (kg)', 'dessert', 1000),
  ('snickers-ekler-kg', 'Snickers Ekler Kg', 'إكلير سنيكرز (كيلوغرام)', 'Snickers Eclair (kg)', 'dessert', 1200),
  ('supangle', 'Supangle', 'سوبانغله', 'Supangle', 'dessert', 200),
  ('profiterol', 'Profiterol', 'بروفيترول', 'Profiterole', 'dessert', 200),
  ('sutlac', 'Sütlaç', 'أرز بالحليب', 'Rice Pudding', 'dessert', 150),
  ('muhallebi-cesitleri', 'Muhallebi Çeşitleri', 'أنواع المهلبية', 'Assorted Muhallebi', 'dessert', 200),
  ('kazandibi', 'Kazandibi', 'كازانديبي', 'Kazandibi', 'dessert', 200),
  ('tahinli', 'Tahinli', 'بالحلاوة الطحينية', 'Tahinli Pastry', 'dessert', 120),
  ('elmali', 'Elmalı', 'بالتفاح', 'Apple Pastry', 'dessert', 120),
  ('portakalli', 'Portakallı', 'بالبرتقال', 'Orange Pastry', 'dessert', 120),
  ('havuc-kek', 'Havuçlu Kek', 'كعكة الجزر', 'Carrot Cake', 'dessert', 120),
  ('izmir-bombasi', 'İzmir Bombası', 'قنبلة إزمير', 'İzmir Bombası', 'dessert', 120),
  ('trilece', 'Triliçe', 'تريليتشه', 'Trileçe', 'dessert', 250)
on conflict (id) do update set
  name_tr = excluded.name_tr,
  name_ar = excluded.name_ar,
  name_en = excluded.name_en,
  category = excluded.category,
  price_try = excluded.price_try;

insert into public.subscription_plans (id, name_tr, name_ar, name_en, price_try, duration, includes_menu_items) values
  ('weekly', 'Haftalık', 'أسبوعي', 'Weekly', 2000, interval '7 days', true),
  ('monthly', 'Aylık', 'شهري', 'Monthly', 3500, interval '1 month', true)
on conflict (id) do update set
  name_tr = excluded.name_tr,
  name_ar = excluded.name_ar,
  name_en = excluded.name_en,
  price_try = excluded.price_try,
  duration = excluded.duration,
  includes_menu_items = excluded.includes_menu_items;

alter table public.products enable row level security;
alter table public.subscription_plans enable row level security;
alter table public.customer_profiles enable row level security;
alter table public.memberships enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

revoke all on table public.products, public.subscription_plans, public.customer_profiles, public.memberships, public.orders, public.order_items from anon, authenticated;
grant select on table public.products, public.subscription_plans to anon, authenticated;
grant insert (full_name, email, phone, consent_order_contact, consent_version) on public.customer_profiles to anon;

create policy "Anyone can view active products"
  on public.products for select to anon, authenticated
  using (is_active = true);

create policy "Anyone can view active membership plans"
  on public.subscription_plans for select to anon, authenticated
  using (is_active = true);

create policy "Visitors can submit consented contact details"
  on public.customer_profiles for insert to anon
  with check (
    consent_order_contact = true
    and length(btrim(full_name)) between 1 and 120
    and (
      (email is not null and length(btrim(email)) > 3)
      or (phone is not null and length(regexp_replace(phone, '[^0-9]', '', 'g')) >= 7)
    )
  );

-- No client SELECT/UPDATE/DELETE policy exists for customer, membership, or order data.
-- Add server-side abuse protection/rate limiting before public launch.
