export const nutritionFields = [
  { key: 'calories_kcal', unit: 'kcal', label: { tr: 'Kalori', ar: 'السعرات الحرارية', en: 'Calories' } },
  { key: 'protein_g', unit: 'g', label: { tr: 'Protein', ar: 'البروتين', en: 'Protein' } },
  { key: 'carbohydrates_g', unit: 'g', label: { tr: 'Karbonhidrat', ar: 'الكربوهيدرات', en: 'Carbohydrates' } },
  { key: 'total_fat_g', unit: 'g', label: { tr: 'Toplam yağ', ar: 'الدهون الكلية', en: 'Total fat' } },
  { key: 'saturated_fat_g', unit: 'g', label: { tr: 'Doymuş yağ', ar: 'الدهون المشبعة', en: 'Saturated fat' } },
  { key: 'trans_fat_g', unit: 'g', label: { tr: 'Trans yağ', ar: 'الدهون المتحولة', en: 'Trans fat' } },
  { key: 'sugar_g', unit: 'g', label: { tr: 'Şeker', ar: 'السكر', en: 'Sugar' } },
  { key: 'fiber_g', unit: 'g', label: { tr: 'Lif', ar: 'الألياف الغذائية', en: 'Fiber' } },
  { key: 'sodium_mg', unit: 'mg', label: { tr: 'Sodyum', ar: 'الصوديوم', en: 'Sodium' } },
  { key: 'cholesterol_mg', unit: 'mg', label: { tr: 'Kolesterol', ar: 'الكوليسترول', en: 'Cholesterol' } },
] as const;

export type NutritionKey = (typeof nutritionFields)[number]['key'];
export type NutritionFacts = Record<NutritionKey, number | null>;

export const emptyNutritionFacts: NutritionFacts = {
  calories_kcal: null,
  protein_g: null,
  carbohydrates_g: null,
  total_fat_g: null,
  saturated_fat_g: null,
  trans_fat_g: null,
  sugar_g: null,
  fiber_g: null,
  sodium_mg: null,
  cholesterol_mg: null,
};

export function normalizeNutritionFacts(value: Partial<NutritionFacts> | null | undefined): NutritionFacts {
  return { ...emptyNutritionFacts, ...(value ?? {}) };
}
