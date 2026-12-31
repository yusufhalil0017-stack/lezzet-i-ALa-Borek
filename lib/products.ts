import { supabase } from './supabase';
import { emptyNutritionFacts, normalizeNutritionFacts, type NutritionFacts } from './nutrition';
import { allergenKeys, type Allergen } from './allergens';

export type MenuProduct = {
  id: string;
  tr: string;
  ar: string;
  en: string;
  price: number;
  category: 'bakery' | 'dessert' | 'drinks';
  nutrition_facts: NutritionFacts;
  nutrition_basis: string | null;
  image_url: string | null;
  allergens: Allergen[] | null;
  is_available: boolean;
};

// Keep the menu in the same readable order as the shop's printed list.
const productOrder = [
  'kir-pidesi', 'kol-boregi-porsiyon', 'kurt-boregi-porsiyon', 'su-boregi-porsiyon',
  'boyoz', 'pogaca-sade', 'pogaca-peynirli', 'pogaca-kasarli', 'pogaca-zeytinli',
  'acma-sade', 'acma-kasarli', 'acma-zeytinli', 'acma-cikolatali', 'pizza',
  'simit-sade', 'simit-tereyagli', 'simit-kasarli', 'simit-zeytinli', 'sandvic',
  'ekler-kg', 'snickers-ekler-kg', 'supangle', 'profiterol', 'sutlac',
  'muhallebi-cesitleri', 'kazandibi', 'tahinli', 'elmali', 'portakalli',
  'havuc-kek', 'izmir-bombasi', 'trilece', 'kucuk-cay', 'buyuk-cay',
];

export async function fetchMenuProducts(): Promise<MenuProduct[]> {
  if (!supabase) throw new Error('SUPABASE_NOT_CONFIGURED');

  let { data, error } = await supabase
    .from('products')
    .select('id, name_tr, name_ar, name_en, category, price_try, nutrition_facts, nutrition_basis, image_url, allergens, is_available')
    .eq('is_active', true);

  if (error?.code === '42703' || error?.message?.includes('is_available') || error?.message?.includes('allergens')) {
    const previous = await supabase.from('products')
      .select('id, name_tr, name_ar, name_en, category, price_try, nutrition_facts, nutrition_basis, image_url, allergens').eq('is_active', true);
    data = previous.data?.map(row => ({ ...row, is_available: true })) ?? null;
    error = previous.error;
  }
  // Keep the menu working if older migrations have not been applied.
  if (error?.code === '42703' || error?.message?.includes('nutrition') || error?.message?.includes('image_url')) {
    const fallback = await supabase
      .from('products')
      .select('id, name_tr, name_ar, name_en, category, price_try')
      .eq('is_active', true);
    data = fallback.data?.map((row) => ({ ...row, nutrition_facts: null, nutrition_basis: null, image_url: null, allergens: null, is_available: true })) ?? null;
    error = fallback.error;
  }
  if (error) throw error;

  const orderIndex = new Map(productOrder.map((id, index) => [id, index]));
  return (data ?? [])
    .map((row) => ({
      id: row.id,
      tr: row.name_tr,
      ar: row.name_ar,
      en: row.name_en,
      price: row.price_try,
      category: row.category as MenuProduct['category'],
      nutrition_facts: normalizeNutritionFacts(row.nutrition_facts ?? emptyNutritionFacts),
      nutrition_basis: row.nutrition_basis ?? null,
      image_url: row.image_url ?? null,
      allergens: Array.isArray(row.allergens) ? row.allergens.filter((key): key is Allergen => allergenKeys.includes(key as Allergen)) : null,
      is_available: row.is_available !== false,
    }))
    .sort((a, b) => (orderIndex.get(a.id) ?? productOrder.length) - (orderIndex.get(b.id) ?? productOrder.length) || a.id.localeCompare(b.id));
}
