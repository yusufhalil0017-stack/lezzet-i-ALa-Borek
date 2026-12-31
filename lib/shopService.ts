import { supabase, customerSupabase } from './supabase';

export type Hours = Record<string, { open: string; close: string } | null>;
export type ShopService = { weekly_hours: Hours | null; pickup_minutes: number | null };
export const shopTimeZone = 'Europe/Nicosia';
export function estimatedPickupTime(minutes: number, now: Date, lang: 'ar' | 'tr' | 'en'): string | null {
  try {
    return new Intl.DateTimeFormat(lang, { timeZone: shopTimeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .format(new Date(now.getTime() + minutes * 60000));
  } catch { return null; }
}
export const serviceCopy = {
  ar: { search: 'ابحث عن وجبة', noResults: 'لا توجد نتائج مطابقة', unavailable: 'غير متوفر حاليًا', open: 'المطعم مفتوح', closed: 'المطعم مغلق', unknown: 'ساعات العمل غير محددة', pickup: 'وقت الاستلام المتوقع بعد التأكيد', minutes: 'دقيقة', settings: 'ساعات العمل والاستلام', save: 'حفظ الإعدادات', hours: 'ساعات العمل الأسبوعية', closedDay: 'مغلق', start: 'يفتح', end: 'يغلق', eta: 'مدة التحضير بالدقائق', available: 'متوفر للطلب', invalid: 'تحقق من الأوقات، يجب أن يكون الإغلاق بعد الفتح في اليوم نفسه.', failure: 'تعذر حفظ الإعدادات', saved: 'تم الحفظ', closedOrder: 'المطعم مغلق حاليًا' },
  tr: { search: 'Menüde ara', noResults: 'Sonuç bulunamadı', unavailable: 'Şu anda mevcut değil', open: 'Restoran açık', closed: 'Restoran kapalı', unknown: 'Çalışma saatleri belirlenmedi', pickup: 'Onaydan sonra tahmini teslim süresi', minutes: 'dakika', settings: 'Çalışma ve teslim saatleri', save: 'Ayarları kaydet', hours: 'Haftalık çalışma saatleri', closedDay: 'Kapalı', start: 'Açılış', end: 'Kapanış', eta: 'Hazırlama süresi (dakika)', available: 'Siparişe açık', invalid: 'Saatleri kontrol edin. Kapanış aynı gün açılıştan sonra olmalıdır.', failure: 'Ayarlar kaydedilemedi', saved: 'Kaydedildi', closedOrder: 'Restoran şu anda kapalı' },
  en: { search: 'Search menu', noResults: 'No matching products', unavailable: 'Currently unavailable', open: 'Restaurant open', closed: 'Restaurant closed', unknown: 'Opening hours not set', pickup: 'Estimated pickup after confirmation', minutes: 'min', settings: 'Hours and pickup', save: 'Save settings', hours: 'Weekly opening hours', closedDay: 'Closed', start: 'Opens', end: 'Closes', eta: 'Preparation time in minutes', available: 'Available to order', invalid: 'Check the hours. Closing must follow opening on the same day.', failure: 'Could not save settings', saved: 'Saved', closedOrder: 'Restaurant is currently closed' },
};
export async function fetchShopService(): Promise<ShopService | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.from('shop_service_settings').select('weekly_hours,pickup_minutes').eq('id', true).maybeSingle();
  if (error) return null;
  return data as ShopService | null;
}
export async function saveShopService(service: ShopService) {
  if (!customerSupabase) throw new Error('SUPABASE_NOT_CONFIGURED');
  const { error } = await customerSupabase.rpc('shop_admin_set_service_settings', { p_hours: service.weekly_hours, p_minutes: service.pickup_minutes });
  if (error) throw error;
}
export async function setProductAvailability(id: string, available: boolean) {
  if (!customerSupabase) throw new Error('SUPABASE_NOT_CONFIGURED');
  const { error } = await customerSupabase.rpc('shop_admin_set_product_availability', { p_id: id, p_available: available });
  if (error) throw error;
}
export function shopIsOpen(hours: Hours | null | undefined, now = new Date()): boolean | null {
  if (!hours) return null;
  try {
    const parts = new Intl.DateTimeFormat('en-GB', { timeZone: shopTimeZone, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now);
    const part = (type: string) => parts.find(p => p.type === type)?.value ?? '';
    const day = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].indexOf(part('weekday'));
    if (day < 0 || !(String(day) in hours)) return null;
    const entry = hours[String(day)];
    if (!entry) return false;
    const time = `${part('hour')}:${part('minute')}`;
    return time >= entry.open && time < entry.close;
  } catch { return null; }
}
export function validHours(hours: Hours): boolean {
  const time = /^([01]\d|2[0-3]):[0-5]\d$/;
  return Array.from({ length: 7 }, (_, i) => hours[String(i)]).every(d => d === null || (!!d && time.test(d.open) && time.test(d.close) && d.open < d.close));
}
