import React, { useCallback, useEffect, useState } from 'react';
import { Image, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { findModerationCustomers, getModerationOverview, moderateCustomer, reportAvatar, resolveContentReport, type ModerationCustomer, type ModerationOverview } from '../lib/contentModeration';
import { signAvatarUrl } from '../lib/customerAvatar';

const words = {
  en: { title: 'Reports and photos', refresh: 'Refresh', reports: 'Reports', photos: 'Customer photos', empty: 'Nothing to review.', report: 'Report photo', block: 'Block account', unblock: 'Unblock account', remove: 'Remove photo', resolve: 'Mark resolved', reason: 'Reason (required for reports and blocks)', confirm: 'Confirm', cancel: 'Cancel', done: 'Action completed.', error: 'Could not complete the action.', blocked: 'Blocked' },
  ar: { title: 'البلاغات والصور', refresh: 'تحديث', reports: 'البلاغات', photos: 'صور العملاء', empty: 'لا يوجد شيء للمراجعة.', report: 'الإبلاغ عن الصورة', block: 'حظر الحساب', unblock: 'إلغاء الحظر', remove: 'إزالة الصورة', resolve: 'تحديد كمحلول', reason: 'السبب مطلوب للبلاغ والحظر', confirm: 'تأكيد', cancel: 'إلغاء', done: 'تمت العملية.', error: 'تعذر إكمال العملية.', blocked: 'محظور' },
  tr: { title: 'Bildirimler ve fotoğraflar', refresh: 'Yenile', reports: 'Bildirimler', photos: 'Müşteri fotoğrafları', empty: 'İncelenecek kayıt yok.', report: 'Fotoğrafı bildir', block: 'Hesabı engelle', unblock: 'Engeli kaldır', remove: 'Fotoğrafı kaldır', resolve: 'Çözüldü işaretle', reason: 'Bildirim ve engelleme için neden gerekli', confirm: 'Onayla', cancel: 'Vazgeç', done: 'İşlem tamamlandı.', error: 'İşlem tamamlanamadı.', blocked: 'Engellendi' },
};
type Action = 'report' | 'block' | 'unblock' | 'remove';
export default function ShopModeration({ lang }: { lang: keyof typeof words }) {
  const t = words[lang];
  const [data, setData] = useState<ModerationOverview>({ customers: [], reports: [] });
  const [images, setImages] = useState<Record<string, string | null>>({});
  const [pending, setPending] = useState<{ id: string; action: Action } | null>(null);
  const [reason, setReason] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState('');
  const [results, setResults] = useState<ModerationCustomer[] | null>(null);
  const searchLabel = lang === 'ar' ? 'ابحث بالاسم أو البريد' : lang === 'tr' ? 'Ad veya e-posta ile ara' : 'Search by name or email';
  const searchButton = lang === 'ar' ? 'بحث' : lang === 'tr' ? 'Ara' : 'Search';
  const load = useCallback(async () => {
    const next = await getModerationOverview();
    setData(next);
    setResults(null);
    setSearch('');
    const signed = await Promise.all(next.customers.map(async c => [c.user_id, await signAvatarUrl(c.avatar_url, c.user_id).catch(() => null)] as const));
    setImages(Object.fromEntries(signed));
  }, []);
  useEffect(() => { void load().catch(() => setMessage(t.error)); }, [load, t.error]);
  const run = async (fn: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true); setMessage('');
    try { await fn(); setPending(null); setReason(''); await load(); setMessage(t.done); }
    catch (error) { setMessage(error instanceof Error && /^[A-Z_]+$/.test(error.message) ? t.error + ' (' + error.message + ')' : t.error); }
    finally { setBusy(false); }
  };
  const confirm = () => {
    if (!pending || ((pending.action === 'report' || pending.action === 'block') && reason.trim().length < 3)) return;
    const { id, action } = pending;
    void run(() => action === 'report' ? reportAvatar(id, reason) : moderateCustomer(id, action === 'remove' ? 'remove_avatar' : action, reason));
  };
  const button = (label: string, press: () => void) => <TouchableOpacity key={label} accessibilityRole="button" disabled={busy} style={s.button} onPress={press}><Text style={s.buttonText}>{label}</Text></TouchableOpacity>;
  const select = (id: string, action: Action) => { setReason(''); setPending({ id, action }); setMessage(''); };
  const searchCustomers = async () => {
    if (busy || search.trim().length < 3) return;
    setBusy(true); setMessage('');
    try {
      const found = await findModerationCustomers(search);
      setResults(found);
      const signed = await Promise.all(found.map(async c => [c.user_id, await signAvatarUrl(c.avatar_url, c.user_id).catch(() => null)] as const));
      setImages(Object.fromEntries(signed));
    } catch { setMessage(t.error); }
    finally { setBusy(false); }
  };
  return <View style={s.container}>
    {button(t.refresh, () => { void run(load); })}
    {message ? <Text accessibilityRole="alert" style={s.text}>{message}</Text> : null}
    <Text style={s.title}>{t.reports}</Text>
    {!data.reports.length && <Text style={s.text}>{t.empty}</Text>}
    {data.reports.map(r => <View key={r.id} style={s.card}>
      <Text style={s.text}>{r.category} · {new Date(r.created_at).toLocaleString(lang)}</Text>
      <Text style={s.text}>{r.reason}</Text>
      {!r.resolved_at && button(t.resolve, () => void run(() => resolveContentReport(r.id)))}
    </View>)}
    <Text style={s.title}>{lang === 'ar' ? 'العملاء والصور' : lang === 'tr' ? 'Müşteriler ve fotoğraflar' : 'Customers and photos'}</Text>
    <TextInput style={s.input} value={search} onChangeText={value => { setSearch(value); setResults(null); }} placeholder={searchLabel} placeholderTextColor="#b9ada3" maxLength={150} />
    {button(searchButton, () => void searchCustomers())}
    {!(results ?? data.customers).length && <Text style={s.text}>{t.empty}</Text>}
    {(results ?? data.customers).map(c => <View key={c.user_id} style={s.card}>
      <Text style={s.title}>{c.full_name} {c.blocked_at ? ' · ' + t.blocked : ''}</Text>
      <Text style={s.text}>{c.user_id}</Text>
      {images[c.user_id] && <Image source={{ uri: images[c.user_id]! }} style={s.photo} resizeMode="contain" />}
      {c.avatar_url && button(t.report, () => select(c.user_id, 'report'))}
      {!c.protected && c.avatar_url && button(t.remove, () => select(c.user_id, 'remove'))}
      {!c.protected && button(c.blocked_at ? t.unblock : t.block, () => select(c.user_id, c.blocked_at ? 'unblock' : 'block'))}
      {pending?.id === c.user_id && <View style={s.card}>
        <Text style={s.text}>{t[pending.action]}</Text>
        {(pending.action === 'report' || pending.action === 'block') && <TextInput style={s.input} value={reason} onChangeText={setReason} maxLength={1000} placeholder={t.reason} placeholderTextColor="#b9ada3" />}
        {button(t.confirm, confirm)}{button(t.cancel, () => setPending(null))}
      </View>}
    </View>)}
  </View>;
}
const s = StyleSheet.create({
  container: { gap: 12 }, card: { padding: 14, gap: 9, backgroundColor: '#242123', borderRadius: 12, borderWidth: 1, borderColor: '#493b39' },
  title: { color: '#f4eadb', fontWeight: '800', fontSize: 16 }, text: { color: '#d3c3b4', fontSize: 13 },
  photo: { width: 110, height: 110, borderRadius: 10 }, button: { minHeight: 44, paddingHorizontal: 12, justifyContent: 'center', borderRadius: 9, borderWidth: 1, borderColor: '#765b4c' },
  buttonText: { color: '#e0bb90', fontWeight: '700' }, input: { color: '#f4eadb', borderWidth: 1, borderColor: '#655653', padding: 10, borderRadius: 9 },
});
