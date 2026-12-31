export const allergenLabels = {
  wheat: { ar: 'القمح', tr: 'Buğday', en: 'Wheat' },
  milk: { ar: 'الحليب', tr: 'Süt', en: 'Milk' },
  egg: { ar: 'البيض', tr: 'Yumurta', en: 'Egg' },
  nuts: { ar: 'المكسرات', tr: 'Sert kabuklu yemişler', en: 'Tree nuts' },
  peanuts: { ar: 'الفول السوداني', tr: 'Yer fıstığı', en: 'Peanuts' },
  soy: { ar: 'الصويا', tr: 'Soya', en: 'Soy' },
  sesame: { ar: 'السمسم', tr: 'Susam', en: 'Sesame' },
  fish: { ar: 'السمك', tr: 'Balık', en: 'Fish' },
  crustaceans: { ar: 'القشريات', tr: 'Kabuklular', en: 'Crustaceans' },
  molluscs: { ar: 'الرخويات', tr: 'Yumuşakçalar', en: 'Molluscs' },
  celery: { ar: 'الكرفس', tr: 'Kereviz', en: 'Celery' },
  mustard: { ar: 'الخردل', tr: 'Hardal', en: 'Mustard' },
  lupin: { ar: 'الترمس', tr: 'Acı bakla', en: 'Lupin' },
  sulphites: { ar: 'الكبريتيت', tr: 'Sülfitler', en: 'Sulphites' },
  barley: { ar: 'الشعير', tr: 'Arpa', en: 'Barley' },
  rye: { ar: 'الجاودار', tr: 'Çavdar', en: 'Rye' },
  oats: { ar: 'الشوفان', tr: 'Yulaf', en: 'Oats' },
} as const;
export type Allergen = keyof typeof allergenLabels;
export const allergenKeys = Object.keys(allergenLabels) as Allergen[];
export const allergenCopy = {
  ar: { title: 'مسببات الحساسية', unknown: 'لم تُؤكّد معلومات الحساسية بعد. اسأل المحل قبل الطلب.', none: 'لم يحدد المالك مسببات حساسية ضمن المكونات المسجلة.', note: 'قد يحدث تلامس متبادل أثناء التحضير. اسأل المحل عن الحساسية الشديدة.', edit: 'مكونات تسبب الحساسية', verified: 'تأكيد مراجعة الوصفة والمكونات' },
  tr: { title: 'Alerjen bilgisi', unknown: 'Alerjen bilgisi henüz doğrulanmadı. Siparişten önce işletmeye danışın.', none: 'Kayıtlı malzemelerde listelenen alerjen yok.', note: 'Hazırlama sırasında çapraz temas olabilir. Ciddi alerjiler için işletmeye danışın.', edit: 'İçerikteki alerjenler', verified: 'Tarifi ve malzemeleri kontrol ettim' },
  en: { title: 'Allergen information', unknown: 'Allergen information is unverified. Ask the shop before ordering.', none: 'No listed allergens in the recorded ingredients.', note: 'Cross-contact may occur during preparation. Ask the shop about severe allergies.', edit: 'Ingredient allergens', verified: 'I checked the recipe and ingredients' },
};
