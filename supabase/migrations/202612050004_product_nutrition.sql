-- Store verified nutrition values per product. Null means the value is not known yet.
alter table public.products
  add column if not exists nutrition_facts jsonb not null default '{}'::jsonb,
  add column if not exists nutrition_basis text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'products_nutrition_facts_object'
      and conrelid = 'public.products'::regclass
  ) then
    alter table public.products
      add constraint products_nutrition_facts_object
      check (jsonb_typeof(nutrition_facts) = 'object');
  end if;
end;
$$;

drop function if exists public.shop_admin_update_product(text, text, text, text, text, integer, boolean);

create or replace function public.shop_admin_update_product(
  p_id text,
  p_name_tr text,
  p_name_ar text,
  p_name_en text,
  p_category text,
  p_price_try integer,
  p_is_active boolean,
  p_nutrition_facts jsonb,
  p_nutrition_basis text
)
returns void language plpgsql security definer
set search_path = pg_catalog, public, auth
as $$
declare v_fact record; v_amount numeric;
begin
  perform public._assert_shop_admin();
  if p_category not in ('bakery', 'dessert', 'drinks') then raise exception 'INVALID_CATEGORY'; end if;
  if p_price_try is null or p_price_try not between 0 and 1000000 then raise exception 'INVALID_PRICE'; end if;
  if length(btrim(coalesce(p_name_tr,''))) not between 1 and 120
    or length(btrim(coalesce(p_name_ar,''))) not between 1 and 120
    or length(btrim(coalesce(p_name_en,''))) not between 1 and 120 then raise exception 'INVALID_PRODUCT_NAME'; end if;
  if p_nutrition_facts is null or jsonb_typeof(p_nutrition_facts) <> 'object' then raise exception 'INVALID_NUTRITION_FACTS'; end if;
  if length(coalesce(p_nutrition_basis,'')) > 120 then raise exception 'INVALID_NUTRITION_BASIS'; end if;

  for v_fact in select key, value from jsonb_each(p_nutrition_facts) loop
    if v_fact.key not in (
      'calories_kcal', 'protein_g', 'carbohydrates_g', 'total_fat_g',
      'saturated_fat_g', 'trans_fat_g', 'sugar_g', 'fiber_g', 'sodium_mg', 'cholesterol_mg'
    ) then raise exception 'INVALID_NUTRITION_FIELD'; end if;
    if v_fact.value <> 'null'::jsonb then
      if jsonb_typeof(v_fact.value) <> 'number' then raise exception 'INVALID_NUTRITION_VALUE'; end if;
      v_amount := (v_fact.value #>> '{}')::numeric;
      if v_amount < 0 or v_amount > 1000000 then raise exception 'INVALID_NUTRITION_VALUE'; end if;
    end if;
  end loop;

  update public.products set
    name_tr=btrim(p_name_tr), name_ar=btrim(p_name_ar), name_en=btrim(p_name_en),
    category=p_category, price_try=p_price_try, is_active=p_is_active,
    nutrition_facts=p_nutrition_facts,
    nutrition_basis=nullif(btrim(coalesce(p_nutrition_basis,'')), ''),
    updated_at=now()
  where id=p_id;
  if not found then raise exception 'PRODUCT_NOT_FOUND'; end if;
end;
$$;

revoke all on function public.shop_admin_update_product(text, text, text, text, text, integer, boolean, jsonb, text) from public, anon;
grant execute on function public.shop_admin_update_product(text, text, text, text, text, integer, boolean, jsonb, text) to authenticated;
