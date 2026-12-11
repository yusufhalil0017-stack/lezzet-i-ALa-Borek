-- Initial approximate nutrition estimates for the current menu.
-- Serving sizes and values are estimates based on common versions of these foods,
-- not measurements of the shop's recipes. Replace with recipe/label or lab data
-- before presenting them as verified nutrition declarations.
with estimates (id, nutrition_basis, nutrition_facts) as (
  values
    ('kir-pidesi', '200 g', '{"calories_kcal":480,"protein_g":18,"carbohydrates_g":70,"total_fat_g":13,"saturated_fat_g":5,"trans_fat_g":0.2,"sugar_g":4,"fiber_g":3,"sodium_mg":900,"cholesterol_mg":20}'::jsonb),
    ('kol-boregi-porsiyon', '200 g', '{"calories_kcal":620,"protein_g":15,"carbohydrates_g":62,"total_fat_g":35,"saturated_fat_g":14,"trans_fat_g":0.4,"sugar_g":3,"fiber_g":2,"sodium_mg":1100,"cholesterol_mg":90}'::jsonb),
    ('kurt-boregi-porsiyon', '180 g', '{"calories_kcal":640,"protein_g":9,"carbohydrates_g":80,"total_fat_g":34,"saturated_fat_g":15,"trans_fat_g":0.4,"sugar_g":4,"fiber_g":2,"sodium_mg":700,"cholesterol_mg":70}'::jsonb),
    ('su-boregi-porsiyon', '200 g', '{"calories_kcal":550,"protein_g":22,"carbohydrates_g":48,"total_fat_g":28,"saturated_fat_g":14,"trans_fat_g":0.3,"sugar_g":2,"fiber_g":1,"sodium_mg":1000,"cholesterol_mg":130}'::jsonb),
    ('boyoz', '80 g', '{"calories_kcal":300,"protein_g":5,"carbohydrates_g":32,"total_fat_g":17,"saturated_fat_g":7,"trans_fat_g":0.2,"sugar_g":1,"fiber_g":1,"sodium_mg":450,"cholesterol_mg":35}'::jsonb),
    ('pogaca-sade', '75 g', '{"calories_kcal":260,"protein_g":5,"carbohydrates_g":24,"total_fat_g":16,"saturated_fat_g":6.5,"trans_fat_g":0.2,"sugar_g":2,"fiber_g":1,"sodium_mg":350,"cholesterol_mg":40}'::jsonb),
    ('pogaca-peynirli', '80 g', '{"calories_kcal":270,"protein_g":8,"carbohydrates_g":28,"total_fat_g":14,"saturated_fat_g":6,"trans_fat_g":0.2,"sugar_g":2,"fiber_g":1,"sodium_mg":500,"cholesterol_mg":45}'::jsonb),
    ('pogaca-kasarli', '80 g', '{"calories_kcal":290,"protein_g":9,"carbohydrates_g":27,"total_fat_g":16,"saturated_fat_g":8,"trans_fat_g":0.2,"sugar_g":2,"fiber_g":1,"sodium_mg":520,"cholesterol_mg":45}'::jsonb),
    ('pogaca-zeytinli', '80 g', '{"calories_kcal":270,"protein_g":6,"carbohydrates_g":29,"total_fat_g":14,"saturated_fat_g":5,"trans_fat_g":0.2,"sugar_g":2,"fiber_g":2,"sodium_mg":450,"cholesterol_mg":25}'::jsonb),
    ('acma-sade', '90 g', '{"calories_kcal":330,"protein_g":7,"carbohydrates_g":44,"total_fat_g":14,"saturated_fat_g":6,"trans_fat_g":0.2,"sugar_g":6,"fiber_g":1.5,"sodium_mg":450,"cholesterol_mg":35}'::jsonb),
    ('acma-kasarli', '100 g', '{"calories_kcal":350,"protein_g":10,"carbohydrates_g":40,"total_fat_g":17,"saturated_fat_g":8,"trans_fat_g":0.2,"sugar_g":5,"fiber_g":1.5,"sodium_mg":600,"cholesterol_mg":50}'::jsonb),
    ('acma-zeytinli', '100 g', '{"calories_kcal":340,"protein_g":8,"carbohydrates_g":43,"total_fat_g":15,"saturated_fat_g":6,"trans_fat_g":0.2,"sugar_g":5,"fiber_g":2,"sodium_mg":520,"cholesterol_mg":30}'::jsonb),
    ('acma-cikolatali', '100 g', '{"calories_kcal":390,"protein_g":7,"carbohydrates_g":51,"total_fat_g":18,"saturated_fat_g":10,"trans_fat_g":0.2,"sugar_g":20,"fiber_g":2.5,"sodium_mg":450,"cholesterol_mg":40}'::jsonb),
    ('pizza', '120 g', '{"calories_kcal":300,"protein_g":12,"carbohydrates_g":35,"total_fat_g":12,"saturated_fat_g":5,"trans_fat_g":0.2,"sugar_g":4,"fiber_g":2,"sodium_mg":700,"cholesterol_mg":25}'::jsonb),
    ('simit-sade', '100 g', '{"calories_kcal":320,"protein_g":10,"carbohydrates_g":55,"total_fat_g":6,"saturated_fat_g":1,"trans_fat_g":0.1,"sugar_g":4,"fiber_g":3,"sodium_mg":600,"cholesterol_mg":0}'::jsonb),
    ('simit-tereyagli', '100 g', '{"calories_kcal":360,"protein_g":10,"carbohydrates_g":53,"total_fat_g":11,"saturated_fat_g":5,"trans_fat_g":0.2,"sugar_g":5,"fiber_g":2.5,"sodium_mg":650,"cholesterol_mg":5}'::jsonb),
    ('simit-kasarli', '100 g', '{"calories_kcal":350,"protein_g":14,"carbohydrates_g":48,"total_fat_g":10,"saturated_fat_g":5,"trans_fat_g":0.2,"sugar_g":4,"fiber_g":2,"sodium_mg":700,"cholesterol_mg":20}'::jsonb),
    ('simit-zeytinli', '100 g', '{"calories_kcal":340,"protein_g":11,"carbohydrates_g":50,"total_fat_g":9,"saturated_fat_g":2,"trans_fat_g":0.1,"sugar_g":4,"fiber_g":3,"sodium_mg":650,"cholesterol_mg":0}'::jsonb),
    ('sandvic', '220 g', '{"calories_kcal":520,"protein_g":25,"carbohydrates_g":55,"total_fat_g":22,"saturated_fat_g":8,"trans_fat_g":0.3,"sugar_g":6,"fiber_g":5,"sodium_mg":1200,"cholesterol_mg":80}'::jsonb),
    ('ekler-kg', '100 g', '{"calories_kcal":330,"protein_g":5.5,"carbohydrates_g":40,"total_fat_g":17,"saturated_fat_g":10,"trans_fat_g":0.2,"sugar_g":22,"fiber_g":1,"sodium_mg":250,"cholesterol_mg":100}'::jsonb),
    ('snickers-ekler-kg', '100 g', '{"calories_kcal":420,"protein_g":6,"carbohydrates_g":55,"total_fat_g":21,"saturated_fat_g":11,"trans_fat_g":0.3,"sugar_g":38,"fiber_g":2,"sodium_mg":220,"cholesterol_mg":65}'::jsonb),
    ('supangle', '180 g', '{"calories_kcal":280,"protein_g":7,"carbohydrates_g":38,"total_fat_g":11,"saturated_fat_g":7,"trans_fat_g":0.3,"sugar_g":27,"fiber_g":2,"sodium_mg":140,"cholesterol_mg":35}'::jsonb),
    ('profiterol', '180 g', '{"calories_kcal":390,"protein_g":8,"carbohydrates_g":42,"total_fat_g":21,"saturated_fat_g":13,"trans_fat_g":0.4,"sugar_g":28,"fiber_g":2,"sodium_mg":180,"cholesterol_mg":100}'::jsonb),
    ('sutlac', '200 g', '{"calories_kcal":220,"protein_g":6,"carbohydrates_g":38,"total_fat_g":5,"saturated_fat_g":3,"trans_fat_g":0.1,"sugar_g":22,"fiber_g":0.4,"sodium_mg":100,"cholesterol_mg":20}'::jsonb),
    ('muhallebi-cesitleri', '200 g', '{"calories_kcal":260,"protein_g":7,"carbohydrates_g":42,"total_fat_g":7,"saturated_fat_g":4,"trans_fat_g":0.1,"sugar_g":30,"fiber_g":0.3,"sodium_mg":150,"cholesterol_mg":35}'::jsonb),
    ('kazandibi', '180 g', '{"calories_kcal":260,"protein_g":6,"carbohydrates_g":40,"total_fat_g":8,"saturated_fat_g":5,"trans_fat_g":0.2,"sugar_g":28,"fiber_g":0.3,"sodium_mg":180,"cholesterol_mg":35}'::jsonb),
    ('tahinli', '80 g', '{"calories_kcal":370,"protein_g":7,"carbohydrates_g":38,"total_fat_g":21,"saturated_fat_g":4,"trans_fat_g":0.1,"sugar_g":12,"fiber_g":4,"sodium_mg":150,"cholesterol_mg":0}'::jsonb),
    ('elmali', '80 g', '{"calories_kcal":250,"protein_g":3,"carbohydrates_g":40,"total_fat_g":9,"saturated_fat_g":3,"trans_fat_g":0.1,"sugar_g":16,"fiber_g":2,"sodium_mg":180,"cholesterol_mg":10}'::jsonb),
    ('portakalli', '80 g', '{"calories_kcal":260,"protein_g":4,"carbohydrates_g":42,"total_fat_g":9,"saturated_fat_g":3,"trans_fat_g":0.1,"sugar_g":20,"fiber_g":2,"sodium_mg":160,"cholesterol_mg":15}'::jsonb),
    ('havuc-kek', '100 g', '{"calories_kcal":390,"protein_g":5,"carbohydrates_g":55,"total_fat_g":17,"saturated_fat_g":4,"trans_fat_g":0.2,"sugar_g":34,"fiber_g":2.5,"sodium_mg":300,"cholesterol_mg":45}'::jsonb),
    ('izmir-bombasi', '70 g', '{"calories_kcal":300,"protein_g":4,"carbohydrates_g":41,"total_fat_g":14,"saturated_fat_g":8,"trans_fat_g":0.1,"sugar_g":24,"fiber_g":2,"sodium_mg":100,"cholesterol_mg":10}'::jsonb),
    ('trilece', '150 g', '{"calories_kcal":360,"protein_g":8,"carbohydrates_g":50,"total_fat_g":14,"saturated_fat_g":8,"trans_fat_g":0.2,"sugar_g":38,"fiber_g":0.5,"sodium_mg":220,"cholesterol_mg":70}'::jsonb),
    ('kucuk-cay', '150 ml', '{"calories_kcal":1,"protein_g":0,"carbohydrates_g":0,"total_fat_g":0,"saturated_fat_g":0,"trans_fat_g":0,"sugar_g":0,"fiber_g":0,"sodium_mg":2,"cholesterol_mg":0}'::jsonb),
    ('buyuk-cay', '250 ml', '{"calories_kcal":2,"protein_g":0,"carbohydrates_g":0,"total_fat_g":0,"saturated_fat_g":0,"trans_fat_g":0,"sugar_g":0,"fiber_g":0,"sodium_mg":3,"cholesterol_mg":0}'::jsonb)
)
update public.products as p
set nutrition_basis = e.nutrition_basis,
    nutrition_facts = e.nutrition_facts,
    updated_at = now()
from estimates as e
where p.id = e.id
  -- Fill only blank products; preserve any nutrition data a staff member has edited.
  and not exists (
    select 1
    from jsonb_each(coalesce(p.nutrition_facts, '{}'::jsonb)) as fact(key, value)
    where jsonb_typeof(fact.value) = 'number'
  );
