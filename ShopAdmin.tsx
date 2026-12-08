import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Modal, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import type { User } from '@supabase/supabase-js';
import { supabase } from './lib/supabase';
import { nutritionFields } from './lib/nutrition';
import {
  fetchShopMemberships, fetchShopOrders, fetchShopPlans, fetchShopProducts,
  signInShopAdmin, signOutShopAdmin, updateShopMembership, updateShopOrder,
  updateShopPlan, updateShopProduct, fetchShopSalesSummary, fetchShopMembershipSummary,
  type ShopSalesSummary, type ShopMembershipSummary, type ShopMembership, type ShopOrder,
  type ShopPlan, type ShopProduct,
} from './lib/shopAdmin';

type Lang = 'tr' | 'ar' | 'en';
type Tab = 'home' | 'orders' | 'revenue' | 'products' | 'memberships' | 'plans';

const copy = {
  tr: {
    title: 'Mağaza yönetimi', signIn: 'Personel girişi', email: 'E-posta', password: 'Şifre', enter: 'Giriş yap',
    close: 'Kapat', signOut: 'Çıkış yap', refresh: 'Yenile', loading: 'Yükleniyor…', orders: 'Siparişler', products: 'Ürünler',
    memberships: 'Üyelikler', plans: 'Paketler', noOrders: 'Henüz sipariş yok.', noProducts: 'Ürün yok.', noMemberships: 'Üyelik yok.',
    error: 'İşlem tamamlanamadı. Bağlantıyı kontrol edip tekrar deneyin.', denied: 'Bu hesapta mağaza yönetim yetkisi yok.',
    paymentReceived: 'Mağaza ödemesini alındı olarak işaretle', paid: 'Ödeme alındı', due: 'Mağazada tahsil edilecek',
    save: 'Değişiklikleri kaydet', saved: 'Kaydedildi', price: 'Fiyat (TL)', daily: 'Günlük ürün hakkı (TL)',
    active: 'Yayında', inactive: 'Gizli', category: 'Kategori', bakery: 'Fırın', dessert: 'Tatlı', drinks: 'İçecek',
    cancelMembership: 'Üyeliği iptal et', pending: 'Ödeme bekliyor', status: 'Durum', pickup: 'Gel-al', delivery: 'Teslimat',
    address: 'Adres', items: 'Ürünler', customer: 'Müşteri', orderNo: 'Sipariş', expires: 'Bitiş', weekly: 'Haftalık', monthly: 'Aylık',
    authRequired: 'Personel hesabı Supabase Auth bölümünde oluşturulmalı ve mağaza yöneticisi olarak yetkilendirilmelidir.',
    forgotPassword: 'Şifrenizi mi unuttunuz?', resetTitle: 'Personel şifresini sıfırla', sendReset: 'Sıfırlama e-postası gönder', newPassword: 'Yeni şifre',
    resetSent: 'Bu e-posta bir hesaba aitse şifre sıfırlama bağlantısı gönderildi.', passwordChanged: 'Şifre güncellendi. Yeni şifrenizle giriş yapın.',
    backToSignIn: 'Girişe dön', invalidCredentials: 'E-posta veya şifre yanlış. Henüz şifre belirlemediyseniz şifremi unuttum seçeneğini kullanın.',
    emailNotConfirmed: 'Bu e-posta henüz doğrulanmadı. Önce Supabase davet e-postasının en yenisini açın.', resetError: 'Sıfırlama e-postası gönderilemedi. E-postayı kontrol edip tekrar deneyin.',
    salesSummary: 'Gelir özeti', todayRevenue: 'Bugün', yesterdayRevenue: 'Dün', weekRevenue: 'Bu hafta', monthRevenue: 'Bu ay', salesNote: 'Yalnızca mağazada alındığı onaylanan ödemeler · Mağaza saati (İstanbul)',
    home: 'Personel paneli', backToDashboard: 'Ana panele dön', chooseSection: 'Yönetmek istediğiniz bölümü seçin', revenue: 'Gelir ve kasa', ordersDetail: 'Gelen siparişleri inceleyin, ödeme ve hazırlık durumunu yönetin', revenueDetail: 'Bugün, dün, bu hafta ve bu ay tahsil edilen tutarlar', productsDetail: 'Ürün adlarını, fiyatları ve görünürlüğü düzenleyin', membershipsDetail: 'Üyelik taleplerini ve durumlarını yönetin', plansDetail: 'Haftalık ve aylık paket fiyatlarını düzenleyin', newOrders: 'Yeni sipariş',
    membershipSummary: 'Üyelik özeti', totalMemberships: 'Toplam kayıt', activeMembershipCount: 'Aktif', pendingMembershipCount: 'Ödeme bekliyor', otherMembershipCount: 'Tamamlanmış veya iptal edilmiş', startedAt: 'Başlangıç', requestedAt: 'Talep tarihi',
  },
  ar: {
    title: 'إدارة المحل', signIn: 'دخول الموظف', email: 'البريد الإلكتروني', password: 'كلمة المرور', enter: 'تسجيل الدخول',
    close: 'إغلاق', signOut: 'تسجيل الخروج', refresh: 'تحديث', loading: 'جارٍ التحميل…', orders: 'الطلبات', products: 'المنتجات',
    memberships: 'الاشتراكات', plans: 'الباقات', noOrders: 'لا توجد طلبات بعد.', noProducts: 'لا توجد منتجات.', noMemberships: 'لا توجد اشتراكات.',
    error: 'تعذر إكمال العملية. تحقق من الاتصال وحاول مجددًا.', denied: 'هذا الحساب غير مخوّل لإدارة المحل.',
    paymentReceived: 'تأكيد استلام الدفع في المحل', paid: 'تم استلام الدفع', due: 'المبلغ المطلوب في المحل',
    save: 'حفظ التغييرات', saved: 'تم الحفظ', price: 'السعر (TL)', daily: 'رصيد المنتجات اليومي (TL)',
    active: 'ظاهر للعملاء', inactive: 'مخفي', category: 'القسم', bakery: 'مخبوزات', dessert: 'حلويات', drinks: 'مشروبات',
    cancelMembership: 'إلغاء الاشتراك', pending: 'بانتظار الدفع', status: 'الحالة', pickup: 'استلام', delivery: 'توصيل',
    address: 'العنوان', items: 'المنتجات', customer: 'العميل', orderNo: 'الطلب', expires: 'ينتهي', weekly: 'أسبوعي', monthly: 'شهري',
    authRequired: 'أنشئ حساب الموظف من قسم المصادقة في Supabase ثم امنحه صلاحية إدارة المحل.',
    forgotPassword: 'نسيت كلمة المرور؟', resetTitle: 'إعادة تعيين كلمة مرور الموظف', sendReset: 'إرسال رابط التعيين', newPassword: 'كلمة المرور الجديدة',
    resetSent: 'إذا كان لهذا البريد حساب، فقد أُرسل إليه رابط إعادة تعيين كلمة المرور.', passwordChanged: 'تم تحديث كلمة المرور. سجّل الدخول بها الآن.',
    backToSignIn: 'العودة لتسجيل الدخول', invalidCredentials: 'البريد أو كلمة المرور غير صحيحين. إذا لم تعيّن كلمة مرور، استخدم «نسيت كلمة المرور؟».',
    emailNotConfirmed: 'لم يتم تأكيد هذا البريد بعد. افتح أحدث رسالة دعوة من Supabase أولًا.', resetError: 'تعذر إرسال رابط التعيين. تحقق من البريد وحاول مجددًا.',
    salesSummary: 'ملخص الإيرادات', todayRevenue: 'إيراد اليوم', yesterdayRevenue: 'إيراد أمس', weekRevenue: 'إيراد هذا الأسبوع', monthRevenue: 'إيراد هذا الشهر', salesNote: 'يشمل فقط المبالغ التي أكد الموظف استلامها في المحل · توقيت المحل (إسطنبول)',
    home: 'لوحة الموظف الرئيسية', backToDashboard: 'العودة إلى اللوحة الرئيسية', chooseSection: 'اختر القسم الذي تريد إدارته', revenue: 'الإيرادات والصندوق', ordersDetail: 'راجع الطلبات الواردة وأكد الدفع وتابع التحضير', revenueDetail: 'المبالغ المقبوضة اليوم وأمس وهذا الأسبوع وهذا الشهر', productsDetail: 'عدّل أسماء المنتجات وأسعارها وظهورها للعملاء', membershipsDetail: 'راجع طلبات الاشتراك وحالتها', plansDetail: 'عدّل أسعار الباقات الأسبوعية والشهرية', newOrders: 'طلبات جديدة',
    membershipSummary: 'ملخص الاشتراكات', totalMemberships: 'إجمالي السجلات', activeMembershipCount: 'فعّالة', pendingMembershipCount: 'بانتظار الدفع', otherMembershipCount: 'منتهية أو ملغاة', startedAt: 'تاريخ البدء', requestedAt: 'تاريخ الطلب',
  },
  en: {
    title: 'Shop management', signIn: 'Staff sign in', email: 'Email', password: 'Password', enter: 'Sign in',
    close: 'Close', signOut: 'Sign out', refresh: 'Refresh', loading: 'Loading…', orders: 'Orders', products: 'Products',
    memberships: 'Memberships', plans: 'Plans', noOrders: 'No orders yet.', noProducts: 'No products.', noMemberships: 'No memberships.',
    error: 'Could not complete the action. Check the connection and try again.', denied: 'This account is not authorized to manage the shop.',
    paymentReceived: 'Confirm payment received at shop', paid: 'Payment received', due: 'Due at shop',
    save: 'Save changes', saved: 'Saved', price: 'Price (TL)', daily: 'Daily product allowance (TL)',
    active: 'Visible', inactive: 'Hidden', category: 'Category', bakery: 'Bakery', dessert: 'Desserts', drinks: 'Drinks',
    cancelMembership: 'Cancel membership', pending: 'Awaiting payment', status: 'Status', pickup: 'Pickup', delivery: 'Delivery',
    address: 'Address', items: 'Items', customer: 'Customer', orderNo: 'Order', expires: 'Expires', weekly: 'Weekly', monthly: 'Monthly',
    authRequired: 'Create a staff account in Supabase Auth, then authorize it as a shop administrator.',
    forgotPassword: 'Forgot password?', resetTitle: 'Reset staff password', sendReset: 'Send reset email', newPassword: 'New password',
    resetSent: 'If this email has an account, a password reset link has been sent.', passwordChanged: 'Password updated. Sign in with your new password.',
    backToSignIn: 'Back to sign in', invalidCredentials: 'Email or password is incorrect. If you have not set a password, use Forgot password.',
    emailNotConfirmed: 'This email is not confirmed yet. Open the latest Supabase invitation email first.', resetError: 'Could not send the reset email. Check the email and try again.',
    salesSummary: 'Sales summary', todayRevenue: 'Today', yesterdayRevenue: 'Yesterday', weekRevenue: 'This week', monthRevenue: 'This month', salesNote: 'Only payments confirmed as received at the shop · Shop time (Istanbul)',
    home: 'Staff dashboard', backToDashboard: 'Back to dashboard', chooseSection: 'Choose a section to manage', revenue: 'Revenue and till', ordersDetail: 'Review incoming orders, confirm shop payment, and update preparation status', revenueDetail: 'Collected amounts today, yesterday, this week, and this month', productsDetail: 'Edit product names, prices, and customer visibility', membershipsDetail: 'Review membership requests and their status', plansDetail: 'Edit weekly and monthly plan prices', newOrders: 'New orders',
    membershipSummary: 'Membership summary', totalMemberships: 'Total records', activeMembershipCount: 'Active', pendingMembershipCount: 'Awaiting payment', otherMembershipCount: 'Expired or cancelled', startedAt: 'Started', requestedAt: 'Requested',
  },
} as const;

const categories: ShopProduct['category'][] = ['bakery', 'dessert', 'drinks'];
const orderStatuses = ['new', 'confirmed', 'preparing', 'ready', 'out_for_delivery', 'completed', 'cancelled'];
const nutritionAdminCopy = {
  tr: { edit: 'Besin değerlerini düzenle', hide: 'Besin değerlerini gizle', basis: 'Porsiyon temeli (ör. 100 g veya 1 adet)', note: 'Yalnızca tarif veya güvenilir ürün etiketinden doğrulanmış değerleri girin.' },
  ar: { edit: 'إدخال المعلومات الغذائية', hide: 'إخفاء المعلومات الغذائية', basis: 'أساس الحصة (مثل 100 غ أو قطعة واحدة)', note: 'أدخل القيم الموثقة من الوصفة أو ملصق غذائي موثوق فقط.' },
  en: { edit: 'Edit nutrition facts', hide: 'Hide nutrition facts', basis: 'Serving basis (for example, per 100 g or 1 piece)', note: 'Enter values only when verified from the recipe or a reliable nutrition label.' },
} as const;

export default function ShopAdmin({ visible, onClose, lang }: { visible: boolean; onClose: () => void; lang: Lang }) {
  const t = copy[lang];
  const nutritionText = nutritionAdminCopy[lang];
  const isRtl = lang === 'ar';
  const [user, setUser] = useState<User | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [recoveryMode, setRecoveryMode] = useState(false);
  const [tab, setTab] = useState<Tab>('home');
  const [orders, setOrders] = useState<ShopOrder[]>([]);
  const [salesSummary, setSalesSummary] = useState<ShopSalesSummary | null>(null);
  const [membershipSummary, setMembershipSummary] = useState<ShopMembershipSummary | null>(null);
  const [products, setProducts] = useState<ShopProduct[]>([]);
  const [nutritionEditProductId, setNutritionEditProductId] = useState<string | null>(null);
  const [plans, setPlans] = useState<ShopPlan[]>([]);
  const [memberships, setMemberships] = useState<ShopMembership[]>([]);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');

  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    if (typeof window !== 'undefined' && window.location?.hash?.includes('type=recovery')) setRecoveryMode(true);
    void supabase.auth.getSession().then(({ data }) => { if (alive) setUser(data.session?.user ?? null); });
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') setRecoveryMode(true);
      setUser(session?.user ?? null);
    });
    return () => { alive = false; data.subscription.unsubscribe(); };
  }, []);

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true); setError(''); setSaved('');
    try {
      const [nextOrders, nextProducts, nextPlans, nextMemberships, nextSalesSummary, nextMembershipSummary] = await Promise.all([
        fetchShopOrders(), fetchShopProducts(), fetchShopPlans(), fetchShopMemberships(), fetchShopSalesSummary(), fetchShopMembershipSummary(),
      ]);
      setOrders(nextOrders); setProducts(nextProducts); setPlans(nextPlans); setMemberships(nextMemberships); setSalesSummary(nextSalesSummary); setMembershipSummary(nextMembershipSummary);
    } catch (e) {
      setError(e instanceof Error && (e.message.includes('SHOP_ADMIN_REQUIRED') || e.message.includes('42501')) ? t.denied : t.error);
    } finally { setLoading(false); }
  }, [t.denied, t.error, user]);

  useEffect(() => { if (visible && user) void loadData(); }, [visible, user, loadData]);

  const signIn = async () => {
    setBusy(true); setError('');
    try { setUser(await signInShopAdmin(email, password)); setPassword(''); setTab('home'); }
    catch (e) {
      const message = e instanceof Error ? e.message.toLowerCase() : '';
      setError(message.includes('invalid login credentials') ? t.invalidCredentials
        : message.includes('email not confirmed') ? t.emailNotConfirmed : t.error);
    }
    finally { setBusy(false); }
  };

  const sendPasswordReset = async () => {
    if (!supabase) { setError(t.error); return; }
    setBusy(true); setError(''); setSaved('');
    try {
      const redirectTo = typeof window !== 'undefined' ? window.location?.origin : undefined;
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), redirectTo ? { redirectTo } : undefined);
      if (resetError) throw resetError;
      setSaved(t.resetSent);
    } catch { setError(t.resetError); }
    finally { setBusy(false); }
  };

  const updateRecoveredPassword = async () => {
    if (!supabase) { setError(t.error); return; }
    setBusy(true); setError(''); setSaved('');
    try {
      const { data, error: updateError } = await supabase.auth.updateUser({ password: newPassword });
      if (updateError) throw updateError;
      setRecoveryMode(false); setNewPassword(''); setPassword(''); setUser(data.user);
      setSaved(t.passwordChanged);
    } catch (e) {
      setError(e instanceof Error ? e.message : t.error);
    } finally { setBusy(false); }
  };

  const signOut = async () => {
    setBusy(true); setError('');
    try { await signOutShopAdmin(); setUser(null); setOrders([]); setProducts([]); setPlans([]); setMemberships([]); setSalesSummary(null); setMembershipSummary(null); setTab('home'); }
    catch { setError(t.error); }
    finally { setBusy(false); }
  };

  const mutate = async (action: () => Promise<unknown>) => {
    setBusy(true); setError(''); setSaved('');
    try { await action(); setSaved(t.saved); await loadData(); }
    catch { setError(t.error); }
    finally { setBusy(false); }
  };

  const sectionTitles: Record<Tab, string> = {
    home: t.home, orders: t.orders, revenue: t.revenue, products: t.products, memberships: t.memberships, plans: t.plans,
  };
  const salesSummaryCard = salesSummary && <View style={styles.card}>
    <Text style={styles.cardTitle}>{t.salesSummary}</Text>
    <View style={[styles.salesGrid, isRtl && styles.rtl]}>
      {([
        [t.todayRevenue, salesSummary.today_try],
        [t.yesterdayRevenue, salesSummary.yesterday_try],
        [t.weekRevenue, salesSummary.week_try],
        [t.monthRevenue, salesSummary.month_try],
      ] as const).map(([label, amount]) => <View key={label} style={styles.salesTile}>
        <Text style={[styles.muted, isRtl && styles.textRtl]}>{label}</Text>
        <Text style={styles.salesAmount}>{amount.toLocaleString(lang)} TL</Text>
      </View>)}
    </View>
    <Text style={[styles.muted, isRtl && styles.textRtl]}>{t.salesNote}</Text>
  </View>;
  const homeSections: Array<{ id: Tab; title: string; detail: string }> = [
    { id: 'orders', title: t.orders, detail: t.ordersDetail },
    { id: 'revenue', title: t.revenue, detail: t.revenueDetail },
    { id: 'products', title: t.products, detail: t.productsDetail },
    { id: 'memberships', title: t.memberships, detail: t.membershipsDetail },
    { id: 'plans', title: t.plans, detail: t.plansDetail },
  ];
  const membershipStatusLabel = (status: string) => status === 'active' ? t.activeMembershipCount
    : status === 'pending' ? t.pending : status === 'expired' ? t.otherMembershipCount
      : status === 'cancelled' ? t.otherMembershipCount : status;
  const statusLabel = useMemo(() => ({
    new: lang === 'ar' ? 'جديد' : lang === 'tr' ? 'Yeni' : 'New',
    confirmed: lang === 'ar' ? 'مؤكد' : lang === 'tr' ? 'Onaylandı' : 'Confirmed',
    preparing: lang === 'ar' ? 'قيد التحضير' : lang === 'tr' ? 'Hazırlanıyor' : 'Preparing',
    ready: lang === 'ar' ? 'جاهز' : lang === 'tr' ? 'Hazır' : 'Ready',
    out_for_delivery: lang === 'ar' ? 'خرج للتوصيل' : lang === 'tr' ? 'Kurye yolda' : 'Out for delivery',
    completed: lang === 'ar' ? 'مكتمل' : lang === 'tr' ? 'Tamamlandı' : 'Completed',
    cancelled: lang === 'ar' ? 'ملغي' : lang === 'tr' ? 'İptal edildi' : 'Cancelled',
  }), [lang]);

  return <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
    <View style={styles.safe}>
      <View style={[styles.header, isRtl && styles.rtl]}>
        <Text style={[styles.heading, isRtl && styles.textRtl]}>{t.title}</Text>
        <TouchableOpacity style={styles.headerActionButton} onPress={onClose}><Text style={styles.headerAction}>{t.close}</Text></TouchableOpacity>
      </View>
      {recoveryMode ? <ScrollView style={styles.scroll} contentContainerStyle={styles.login} keyboardShouldPersistTaps="handled">
        <Text style={styles.loginTitle}>{t.resetTitle}</Text>
        <TextInput style={styles.input} value={newPassword} onChangeText={setNewPassword} placeholder={t.newPassword} secureTextEntry autoCapitalize="none" />
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <TouchableOpacity disabled={busy || newPassword.length < 6} style={[styles.primary, busy && styles.disabled]} onPress={() => void updateRecoveredPassword()}>
          <Text style={styles.primaryText}>{busy ? t.loading : t.newPassword}</Text>
        </TouchableOpacity>
      </ScrollView> : !user ? <ScrollView style={styles.scroll} contentContainerStyle={styles.login} keyboardShouldPersistTaps="handled">
        <Text style={styles.loginTitle}>{t.signIn}</Text>
        <TextInput style={styles.input} value={email} onChangeText={setEmail} placeholder={t.email} autoCapitalize="none" keyboardType="email-address" />
        <TextInput style={styles.input} value={password} onChangeText={setPassword} placeholder={t.password} secureTextEntry autoCapitalize="none" />
        <Text style={[styles.help, isRtl && styles.textRtl]}>{t.authRequired}</Text>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {saved ? <Text style={styles.saved}>{saved}</Text> : null}
        <TouchableOpacity disabled={busy || !email || !password} style={[styles.primary, busy && styles.disabled]} onPress={signIn}>
          <Text style={styles.primaryText}>{busy ? t.loading : t.enter}</Text>
        </TouchableOpacity>
        <TouchableOpacity disabled={busy || !email} style={styles.textLink} onPress={() => void sendPasswordReset()}>
          <Text style={styles.secondaryText}>{t.forgotPassword}</Text>
        </TouchableOpacity>
      </ScrollView> : <>
        <View style={[styles.toolbar, isRtl && styles.rtl]}>
          <Text style={styles.userEmail} numberOfLines={1}>{user.email}</Text>
          <TouchableOpacity style={styles.headerActionButton} onPress={() => void signOut()} disabled={busy}><Text style={styles.headerAction}>{t.signOut}</Text></TouchableOpacity>
          <TouchableOpacity style={styles.headerActionButton} onPress={() => void loadData()} disabled={busy}><Text style={styles.headerAction}>{t.refresh}</Text></TouchableOpacity>
        </View>
        {tab !== 'home' && <View style={[styles.pageToolbar, isRtl && styles.rtl]}>
          <TouchableOpacity style={styles.backButton} onPress={() => setTab('home')}>
            <Text style={styles.backButtonText}>{isRtl ? '→' : '←'} {t.backToDashboard}</Text>
          </TouchableOpacity>
          <Text style={[styles.pageTitle, isRtl && styles.textRtl]}>{sectionTitles[tab]}</Text>
        </View>}
        {loading ? <ActivityIndicator style={styles.loader} color="#806849" /> : <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {error ? <Text style={styles.error}>{error}</Text> : null}
          {saved ? <Text style={styles.saved}>{saved}</Text> : null}
          {tab === 'home' && <>
            <Text style={[styles.sectionTitle, isRtl && styles.textRtl]}>{t.chooseSection}</Text>
            {homeSections.map(({ id, title, detail }) => <TouchableOpacity key={id} style={[styles.homeCard, isRtl && styles.rtl]} onPress={() => setTab(id)}>
              <View style={styles.homeCardText}>
                <Text style={[styles.homeCardTitle, isRtl && styles.textRtl]}>{title}</Text>
                <Text style={[styles.homeCardDetail, isRtl && styles.textRtl]}>{detail}</Text>
                {id === 'orders' && <Text style={styles.homeCardBadge}>{t.newOrders}: {orders.filter((order) => order.status === 'new').length}</Text>}
              </View>
              <Text style={styles.homeCardArrow}>{isRtl ? '‹' : '›'}</Text>
            </TouchableOpacity>)}
          </>}
          {tab === 'revenue' && (salesSummaryCard ?? <Text style={styles.empty}>{t.loading}</Text>)}
          {tab === 'orders' && <>
            {orders.length ? orders.map((order) => <View key={order.id} style={styles.card}>
            <View style={[styles.cardTop, isRtl && styles.rtl]}><Text style={styles.cardTitle}>{t.orderNo} #{order.id.slice(0, 8).toUpperCase()}</Text><Text style={styles.muted}>{new Date(order.created_at).toLocaleString(lang)}</Text></View>
            <Text style={[styles.body, isRtl && styles.textRtl]}>{t.customer}: {order.customer.full_name}</Text>
            {order.customer.phone ? <Text style={styles.body} selectable>{order.customer.phone}</Text> : null}
            {order.customer.email ? <Text style={styles.body} selectable>{order.customer.email}</Text> : null}
            <Text style={[styles.body, isRtl && styles.textRtl]}>{order.fulfillment === 'delivery' ? t.delivery : t.pickup}{order.delivery_address ? ` · ${order.delivery_address}` : ''}</Text>
            <Text style={[styles.body, isRtl && styles.textRtl]}>{t.items}: {order.items.map((item) => `${item.quantity}× ${item.item_name}`).join('، ')}</Text>
            <Text style={styles.money}>{t.due}: {order.amount_due_try.toLocaleString()} TL</Text>
            {order.shop_payment_confirmed_at ? <Text style={styles.saved}>{t.paid}</Text> : <TouchableOpacity disabled={busy} style={styles.secondary} onPress={() => void mutate(() => updateShopOrder(order.id, order.status, true))}><Text style={styles.secondaryText}>{t.paymentReceived}</Text></TouchableOpacity>}
            <Text style={styles.muted}>{t.status}: {statusLabel[order.status as keyof typeof statusLabel] ?? order.status}</Text>
            <View style={[styles.statusRow, isRtl && styles.rtl]}>{orderStatuses.map((status) => <TouchableOpacity key={status} disabled={busy || status === order.status} style={[styles.statusChip, status === order.status && styles.statusChipSelected]} onPress={() => void mutate(() => updateShopOrder(order.id, status, false))}><Text style={[styles.statusChipText, status === order.status && styles.statusChipTextSelected]}>{statusLabel[status as keyof typeof statusLabel]}</Text></TouchableOpacity>)}</View>
          </View>) : <Text style={styles.empty}>{t.noOrders}</Text>}
          </>}

          {tab === 'products' && (products.length ? products.map((product) => <View key={product.id} style={styles.card}>
            <Text style={styles.cardTitle}>{product.id}</Text>
            <TextInput style={styles.input} value={product.name_tr} placeholder="Türkçe" onChangeText={(value) => setProducts((old) => old.map((p) => p.id === product.id ? { ...p, name_tr: value } : p))} />
            <TextInput style={styles.input} value={product.name_ar} placeholder="العربية" onChangeText={(value) => setProducts((old) => old.map((p) => p.id === product.id ? { ...p, name_ar: value } : p))} />
            <TextInput style={styles.input} value={product.name_en} placeholder="English" onChangeText={(value) => setProducts((old) => old.map((p) => p.id === product.id ? { ...p, name_en: value } : p))} />
            <Text style={styles.muted}>{t.category}</Text>
            <View style={[styles.statusRow, isRtl && styles.rtl]}>{categories.map((category) => <TouchableOpacity key={category} style={[styles.statusChip, product.category === category && styles.statusChipSelected]} onPress={() => setProducts((old) => old.map((p) => p.id === product.id ? { ...p, category } : p))}><Text style={[styles.statusChipText, product.category === category && styles.statusChipTextSelected]}>{t[category]}</Text></TouchableOpacity>)}</View>
            <TextInput style={styles.input} value={String(product.price_try)} keyboardType="numeric" placeholder={t.price} onChangeText={(value) => setProducts((old) => old.map((p) => p.id === product.id ? { ...p, price_try: Number.parseInt(value, 10) || 0 } : p))} />
            <TouchableOpacity style={styles.secondary} onPress={() => setNutritionEditProductId(nutritionEditProductId === product.id ? null : product.id)}><Text style={styles.secondaryText}>{nutritionEditProductId === product.id ? nutritionText.hide : nutritionText.edit}</Text></TouchableOpacity>
            {nutritionEditProductId === product.id && <View style={styles.nutritionForm}>
              <Text style={styles.help}>{nutritionText.note}</Text>
              <TextInput style={styles.input} value={product.nutrition_basis ?? ''} placeholder={nutritionText.basis} onChangeText={(value) => setProducts((old) => old.map((p) => p.id === product.id ? { ...p, nutrition_basis: value || null } : p))} />
              {nutritionFields.map((field) => <View key={field.key}>
                <Text style={styles.muted}>{field.label[lang]} ({field.unit})</Text>
                <TextInput style={styles.input} value={product.nutrition_facts[field.key] == null ? '' : String(product.nutrition_facts[field.key])} keyboardType="decimal-pad" placeholder="—" onChangeText={(value) => {
                  const parsed = value.trim() === '' ? null : Number.parseFloat(value.replace(',', '.'));
                  setProducts((old) => old.map((p) => p.id === product.id ? { ...p, nutrition_facts: { ...p.nutrition_facts, [field.key]: parsed === null ? null : Number.isFinite(parsed) && parsed >= 0 ? parsed : null } } : p));
                }} />
              </View>)}
            </View>}
            <TouchableOpacity style={styles.secondary} onPress={() => setProducts((old) => old.map((p) => p.id === product.id ? { ...p, is_active: !p.is_active } : p))}><Text style={styles.secondaryText}>{product.is_active ? t.active : t.inactive} · {product.is_active ? t.inactive : t.active}</Text></TouchableOpacity>
            <TouchableOpacity disabled={busy} style={styles.primary} onPress={() => void mutate(() => updateShopProduct(product))}><Text style={styles.primaryText}>{busy ? t.loading : t.save}</Text></TouchableOpacity>
          </View>) : <Text style={styles.empty}>{t.noProducts}</Text>)}

          {tab === 'plans' && plans.map((plan) => <View key={plan.id} style={styles.card}>
            <Text style={styles.cardTitle}>{plan.id === 'weekly' ? t.weekly : t.monthly}</Text>
            <TextInput style={styles.input} value={String(plan.price_try)} keyboardType="numeric" placeholder={t.price} onChangeText={(value) => setPlans((old) => old.map((p) => p.id === plan.id ? { ...p, price_try: Number.parseInt(value, 10) || 0 } : p))} />
            <TextInput style={styles.input} value={String(plan.daily_allowance_try)} keyboardType="numeric" placeholder={t.daily} onChangeText={(value) => setPlans((old) => old.map((p) => p.id === plan.id ? { ...p, daily_allowance_try: Number.parseInt(value, 10) || 0 } : p))} />
            <Text style={styles.muted}>{(plan.daily_allowance_try * (plan.id === 'weekly' ? 7 : 30)).toLocaleString()} TL · {plan.id === 'weekly' ? '7' : '30'} {lang === 'ar' ? 'يومًا' : lang === 'tr' ? 'gün' : 'days'}</Text>
            <TouchableOpacity style={styles.secondary} onPress={() => setPlans((old) => old.map((p) => p.id === plan.id ? { ...p, is_active: !p.is_active } : p))}><Text style={styles.secondaryText}>{plan.is_active ? t.active : t.inactive} · {plan.is_active ? t.inactive : t.active}</Text></TouchableOpacity>
            <TouchableOpacity disabled={busy} style={styles.primary} onPress={() => void mutate(() => updateShopPlan(plan))}><Text style={styles.primaryText}>{busy ? t.loading : t.save}</Text></TouchableOpacity>
          </View>)}

          {tab === 'memberships' && <>
            {membershipSummary && <View style={styles.card}>
              <Text style={styles.cardTitle}>{t.membershipSummary}</Text>
              <View style={[styles.salesGrid, isRtl && styles.rtl]}>
                {([
                  [t.totalMemberships, membershipSummary.total_count],
                  [t.activeMembershipCount, membershipSummary.active_count],
                  [t.pendingMembershipCount, membershipSummary.pending_count],
                  [t.otherMembershipCount, membershipSummary.other_count],
                ] as const).map(([label, amount]) => <View key={label} style={styles.salesTile}>
                  <Text style={[styles.muted, isRtl && styles.textRtl]}>{label}</Text>
                  <Text style={styles.salesAmount}>{amount.toLocaleString(lang)}</Text>
                </View>)}
              </View>
            </View>}
            {memberships.length ? memberships.map((membership) => <View key={membership.id} style={styles.card}>
            <Text style={styles.cardTitle}>{membership.plan_id === 'weekly' ? t.weekly : t.monthly} · {membershipStatusLabel(membership.status)}</Text>
            <Text style={styles.muted}>ID: {membership.id.slice(0, 8).toUpperCase()}</Text>
            <Text style={[styles.body, isRtl && styles.textRtl]}>{t.customer}: {membership.customer.full_name}</Text>
            {membership.customer.phone ? <Text style={styles.body} selectable>{membership.customer.phone}</Text> : null}
            {membership.customer.email ? <Text style={styles.body} selectable>{membership.customer.email}</Text> : null}
            <Text style={[styles.muted, isRtl && styles.textRtl]}>{t.requestedAt}: {new Date(membership.created_at).toLocaleString(lang)}</Text>
            {membership.starts_at ? <Text style={[styles.muted, isRtl && styles.textRtl]}>{t.startedAt}: {new Date(membership.starts_at).toLocaleDateString(lang)}</Text> : null}
            {membership.ends_at ? <Text style={styles.muted}>{t.expires}: {new Date(membership.ends_at).toLocaleDateString(lang)}</Text> : null}
            {membership.status === 'active' || membership.status === 'pending' ? <TouchableOpacity disabled={busy} style={styles.danger} onPress={() => void mutate(() => updateShopMembership(membership.id, 'cancelled'))}><Text style={styles.dangerText}>{t.cancelMembership}</Text></TouchableOpacity> : null}
          </View>) : <Text style={styles.empty}>{t.noMemberships}</Text>}
          </>}
        </ScrollView>}
      </>}
    </View>
  </Modal>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, width: '100%', backgroundColor: '#f5f1ea', alignItems: 'stretch' },
  scroll: { flex: 1, width: '100%', alignSelf: 'stretch' },
  header: { width: '96%', maxWidth: 880, alignSelf: 'center', minHeight: 56, marginTop: 8, paddingHorizontal: 14, borderRadius: 14, backgroundColor: '#29232b', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heading: { color: '#f5eddb', fontSize: 19, fontWeight: '800', flexShrink: 1 }, headerActionButton: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 }, headerAction: { color: '#d9c18c', fontSize: 12, fontWeight: '800' },
  rtl: { flexDirection: 'row-reverse' }, textRtl: { textAlign: 'right', writingDirection: 'rtl' },
  login: { flexGrow: 1, width: '96%', maxWidth: 480, alignSelf: 'center', justifyContent: 'center', padding: 20 }, loginTitle: { color: '#29232b', fontSize: 22, fontWeight: '800', marginBottom: 15 },
  input: { minHeight: 44, backgroundColor: '#fffdf8', borderWidth: 1, borderColor: '#e5ddd1', borderRadius: 10, paddingHorizontal: 12, marginTop: 9, color: '#322d2c', fontSize: 14 },
  textLink: { alignSelf: 'flex-start', paddingHorizontal: 3, paddingVertical: 12 },
  help: { color: '#766f6b', fontSize: 12, lineHeight: 18, marginTop: 12 }, error: { color: '#a34236', fontSize: 12, marginVertical: 10, lineHeight: 18 }, saved: { color: '#46724d', fontSize: 12, fontWeight: '700', marginVertical: 7 },
  primary: { minHeight: 44, backgroundColor: '#29232b', borderRadius: 11, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, marginTop: 11 }, primaryText: { color: '#f4e7ca', fontSize: 12, fontWeight: '800' }, disabled: { opacity: 0.6 },
  secondary: { minHeight: 44, backgroundColor: '#e9e1d5', borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, marginTop: 8 }, secondaryText: { color: '#514943', fontSize: 12, fontWeight: '800', textAlign: 'center' },
  danger: { minHeight: 44, backgroundColor: '#f2dfdc', borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, marginTop: 8 }, dangerText: { color: '#8f312b', fontSize: 12, fontWeight: '800', textAlign: 'center' },
  toolbar: { width: '96%', maxWidth: 880, alignSelf: 'center', paddingHorizontal: 8, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4 }, userEmail: { color: '#766f6b', fontSize: 11, flex: 1, flexShrink: 1 }, tabs: { gap: 7, paddingHorizontal: 14, paddingVertical: 7 }, tab: { paddingHorizontal: 13, paddingVertical: 9, backgroundColor: '#e9e1d5', borderRadius: 10 }, tabSelected: { backgroundColor: '#55434e' }, tabText: { color: '#514943', fontWeight: '700', fontSize: 12 }, tabTextSelected: { color: '#f4e7ca' },
  content: { width: '96%', maxWidth: 880, alignSelf: 'center', alignItems: 'stretch', paddingTop: 10, paddingHorizontal: 10, paddingBottom: 28, gap: 10 }, loader: { marginTop: 35 }, empty: { color: '#766f6b', textAlign: 'center', padding: 24 }, card: { width: '100%', alignSelf: 'stretch', backgroundColor: '#fffdf8', borderWidth: 1, borderColor: '#e8e0d4', borderRadius: 14, padding: 14 }, cardTop: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }, cardTitle: { color: '#29232b', fontSize: 15, fontWeight: '800', marginBottom: 8, flexShrink: 1 }, body: { color: '#514943', fontSize: 12, lineHeight: 18, marginTop: 3, flexShrink: 1 }, muted: { color: '#8b8178', fontSize: 11, marginTop: 6, flexShrink: 1 }, money: { color: '#29232b', fontSize: 14, fontWeight: '800', marginTop: 8 }, statusRow: { width: '100%', flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 7 }, statusChip: { minHeight: 44, borderWidth: 1, borderColor: '#e5ddd1', borderRadius: 9, paddingVertical: 8, paddingHorizontal: 10, justifyContent: 'center' }, statusChipSelected: { backgroundColor: '#55434e', borderColor: '#55434e' }, statusChipText: { color: '#514943', fontSize: 11, fontWeight: '700' }, statusChipTextSelected: { color: '#f4e7ca' }, salesGrid: { width: '100%', flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, salesTile: { width: '48%', flexBasis: '48%', flexGrow: 0, minWidth: 0, backgroundColor: '#f5f1ea', borderRadius: 10, padding: 10 }, salesAmount: { color: '#29232b', fontSize: 17, fontWeight: '800', marginTop: 4 },
  pageToolbar: { width: '96%', maxWidth: 880, alignSelf: 'center', paddingHorizontal: 14, paddingVertical: 10, marginTop: 6, backgroundColor: '#fffdf8', borderWidth: 1, borderColor: '#e8e0d4', borderRadius: 12 }, backButton: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center', paddingHorizontal: 3 }, backButtonText: { color: '#806849', fontSize: 13, fontWeight: '800' }, pageTitle: { color: '#29232b', fontSize: 19, fontWeight: '800', marginTop: 3 }, sectionTitle: { color: '#29232b', fontSize: 16, fontWeight: '800', marginTop: 5 }, homeCard: { width: '100%', flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#fffdf8', borderWidth: 1, borderColor: '#e8e0d4', borderRadius: 14, padding: 14 }, homeCardText: { flex: 1, minWidth: 0 }, homeCardTitle: { color: '#29232b', fontSize: 16, fontWeight: '800' }, homeCardDetail: { color: '#766f6b', fontSize: 12, lineHeight: 18, marginTop: 4 }, homeCardBadge: { color: '#8f5c2a', fontSize: 12, fontWeight: '800', marginTop: 7 }, homeCardArrow: { color: '#c27b3d', fontSize: 25, fontWeight: '800', paddingHorizontal: 4 },
  nutritionForm: { marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#e8e0d4' },
});
