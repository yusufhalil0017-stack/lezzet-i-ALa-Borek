import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Image, ImageBackground, Modal, SafeAreaView, ScrollView, StatusBar, StyleSheet, Text, TextInput, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { saveCustomerContact } from './lib/customerIntake';
import { fetchMenuProducts, type MenuProduct } from './lib/products';
import { submitCustomerOrder } from './lib/orders';
import { fetchCustomerMembership, type CustomerMembership } from './lib/memberships';
import { fetchMembershipPlans, type MembershipPlan } from './lib/plans';
import { nutritionFields } from './lib/nutrition';
import ShopAdmin from './ShopAdmin';
import { getProductImage, heroImage } from './lib/productImages';

type Lang = 'tr' | 'ar' | 'en';

const words = {
  tr: { subtitle: 'Lezzet kapınızda', menu: 'Menü', membership: 'Üyelik', subscribe: 'Bize abone ol', noSubscribe: 'Üyelik olmadan alışverişe devam et', pickup: 'Gel-al', delivery: 'Teslimat', add: 'Ekle', items: 'ürün', bakery: 'Fırın ürünleri', dessert: 'Tatlılar', drinks: 'İçecekler', address: 'Girne Caddesi, Polis Sokak No: 2 · Lefkoşa', weekly: 'Haftalık', monthly: 'Aylık', included: 'Ürün bakiyesi', intro: 'Üyelik isteğe bağlıdır. Her gün en fazla 3 ürün ve toplam 750 TL ürün hakkı vardır. Fazlası gelecek günlerden düşebilir veya mağazada ödenebilir; günlük kullanılmayan hak gün sonunda silinir.', weeklyCredit: 'Günde 750 TL · 7 günde 5.250 TL', monthlyCredit: 'Günde 750 TL · 30 günde 22.500 TL', checkout: 'Sipariş özeti', checkoutCta: 'Siparişi incele', total: 'Toplam', plan: 'Üyelik paketi', covered: 'Önce üyelikten düşülür', back: 'Kapat', paymentSetup: 'Sipariş ve üyelik ücretleri mağazada ödenir. Uygulama ödeme almaz; üyelik personel ödemeyi onaylayınca başlar.', menuLoading: 'Menü yükleniyor…', menuError: 'Menü şu anda yüklenemedi.', menuEmpty: 'Menüde şu anda ürün bulunmuyor.', retry: 'Tekrar dene', addressLabel: 'Teslimat adresi', addressRequired: 'Lütfen teslimat adresini girin.', placeOrder: 'Siparişi gönder', sending: 'Gönderiliyor…', orderSuccess: 'Siparişiniz alındı. Mağaza ödemeyi onayladıktan sonra hazırlanacaktır.', orderError: 'Sipariş gönderilemedi. Bilgileriniz korundu; tekrar deneyebilirsiniz.', orderNumber: 'Sipariş numarası', activeMembership: 'Etkin üyeliğiniz', pendingMembership: 'Üyelik talebiniz ödeme onayı bekliyor.', memberExpires: 'Bitiş tarihi', membershipItemTotal: 'Etkin üyelik kapsamında', balanceRemaining: 'Kalan toplam hak', todayRemainingLabel: 'Bugünkü bakiye', todayProductsRemaining: 'Bugün kalan ürün hakkı', futureDeduction: 'Aşan kısmı gelecek günlerden düş', payExtraAtShop: 'Aşan kısmı mağazada öde', amountDueAtShop: 'Mağazada ödenecek', subscriptionOverLimit: 'Sepet toplamı bu paketin ürün bakiyesini aşıyor.', balanceOverLimit: 'Sepet toplamı kalan ürün bakiyenizi aşıyor.', membershipLookupError: 'Üyelik durumu şu anda alınamadı.' },
  ar: { subtitle: 'الطعم الأصيل عند بابك', menu: 'القائمة', membership: 'الاشتراك', subscribe: 'اشترك معنا', noSubscribe: 'متابعة التسوق دون اشتراك', pickup: 'استلام من المحل', delivery: 'توصيل', add: 'أضف', items: 'منتجات', bakery: 'المخبوزات', dessert: 'الحلويات', drinks: 'المشروبات', address: 'شارع Girne، زقاق Polis رقم 2 · لفكوشا', weekly: 'أسبوعي', monthly: 'شهري', included: 'رصيد للمنتجات', intro: 'الاشتراك اختياري. يحق للعميل 3 منتجات يوميًا بقيمة تصل إلى 750 TL. يمكن خصم الزيادة من الأيام القادمة أو دفعها في المحل. رصيد اليوم غير المستخدم ينتهي في نهاية اليوم.', weeklyCredit: '750 TL يوميًا · 5,250 TL خلال 7 أيام', monthlyCredit: '750 TL يوميًا · 22,500 TL خلال 30 يومًا', checkout: 'ملخص الطلب', checkoutCta: 'مراجعة الطلب', total: 'الإجمالي', plan: 'باقة الاشتراك', covered: 'يُخصم من رصيد الاشتراك أولًا', back: 'إغلاق', paymentSetup: 'تُدفع قيمة الطلب والاشتراك في المحل فقط. التطبيق لا يستقبل مدفوعات، وتبدأ صلاحية الاشتراك بعد تأكيد الموظف للدفع.', menuLoading: 'جارٍ تحميل القائمة…', menuError: 'تعذّر تحميل القائمة الآن.', menuEmpty: 'لا توجد منتجات في القائمة حاليًا.', retry: 'أعد المحاولة', addressLabel: 'عنوان التوصيل', addressRequired: 'يرجى إدخال عنوان التوصيل.', placeOrder: 'إرسال الطلب', sending: 'جارٍ الإرسال…', orderSuccess: 'تم استلام طلبك. سيُحضّر بعد أن يؤكد المحل الدفع.', orderError: 'تعذر إرسال الطلب. احتفظنا ببياناته؛ يمكنك المحاولة مجددًا.', orderNumber: 'رقم الطلب', activeMembership: 'اشتراكك الفعّال', pendingMembership: 'طلب اشتراكك بانتظار تأكيد الدفع في المحل.', memberExpires: 'ينتهي في', membershipItemTotal: 'تُخصم قيمة المنتجات من رصيد الاشتراك', balanceRemaining: 'رصيد الاشتراك المتبقي', todayRemainingLabel: 'رصيد المنتجات المتاح اليوم', todayProductsRemaining: 'عدد المنتجات المتبقية لليوم', futureDeduction: 'اخصم الزيادة من استحقاق الأيام القادمة', payExtraAtShop: 'سأدفع الزيادة في المحل', amountDueAtShop: 'المبلغ المستحق في المحل', subscriptionOverLimit: 'قيمة السلة تتجاوز رصيد المنتجات في هذه الباقة.', balanceOverLimit: 'قيمة السلة تتجاوز رصيد المنتجات المتبقي.', membershipLookupError: 'تعذّر تحميل حالة الاشتراك الآن.' },
  en: { subtitle: 'Fresh flavor, made for you', menu: 'Menu', membership: 'Membership', subscribe: 'Subscribe with us', noSubscribe: 'Continue shopping without a subscription', pickup: 'Pickup', delivery: 'Delivery', add: 'Add', items: 'items', bakery: 'Bakery', dessert: 'Desserts', drinks: 'Drinks', address: 'Girne Caddesi, Polis Sokak No: 2 · Lefkoşa', weekly: 'Weekly', monthly: 'Monthly', included: 'Product credit', intro: 'Membership is optional. Members can choose from any category, up to 3 products and 750 TL per day. Extra can use future days or be paid at the shop; unused daily value expires that day.', weeklyCredit: '750 TL per day · 5,250 TL over 7 days', monthlyCredit: '750 TL per day · 22,500 TL over 30 days', checkout: 'Order summary', checkoutCta: 'Review order', total: 'Total', plan: 'Membership plan', covered: 'Deducted from membership credit first', back: 'Close', paymentSetup: 'Pay for orders and memberships at the shop. The app does not take payments; memberships start after staff confirms payment.', menuLoading: 'Loading the menu…', menuError: 'The menu could not be loaded right now.', menuEmpty: 'There are no products in the menu right now.', retry: 'Try again', addressLabel: 'Delivery address', addressRequired: 'Enter the delivery address.', placeOrder: 'Place order', sending: 'Sending…', orderSuccess: 'Your order was received. It will be prepared after the shop confirms payment.', orderError: 'The order could not be sent. Your details are kept; you can try again.', orderNumber: 'Order number', activeMembership: 'Your active membership', pendingMembership: 'Your membership request is awaiting payment confirmation at the shop.', memberExpires: 'Expires', membershipItemTotal: 'Deducted from membership credit', balanceRemaining: 'Membership credit remaining', todayRemainingLabel: 'Product credit available today', todayProductsRemaining: 'Products remaining today', futureDeduction: 'Deduct the extra from future days', payExtraAtShop: 'I’ll pay the extra at the shop', amountDueAtShop: 'Due at the shop', subscriptionOverLimit: 'The cart exceeds this plan’s product credit.', balanceOverLimit: 'The cart exceeds your remaining product credit.', membershipLookupError: 'Membership status could not be loaded right now.' },
};

const customerWords = {
  tr: { title: 'Seni tanıyalım', message: 'Siparişlerinle ilgili sana ulaşabilmemiz için adını ve e-posta adresini veya telefon numaranı yaz.', name: 'Adın', email: 'E-posta adresi', phone: 'Telefon numarası', hint: 'E-posta ya da telefon numarasından en az birini gir.', consent: 'Bilgilerimin siparişlerimle ilgili olarak saklanıp kullanılmasını kabul ediyorum.', privacyLink: 'Gizlilik politikasını oku', privacyTitle: 'Gizlilik bilgisi', privacyBody: 'Adınızı ve iletişim bilginizi siparişleri yönetmek ve sizinle iletişim kurmak için kullanıp Supabase veri tabanında saklarız. Proje Avrupa bölgesinde yapılandırılmıştır. İletişim bilgileri son siparişten sonra 12 ay içinde silinir. Uygulama ödeme almaz; sipariş ve üyelik ücretleri mağazada ödenir. Canlı kullanımdan önce gizlilik politikası ve yurt dışına veri aktarımı gereklilikleri tamamlanacaktır.', save: 'Kaydet', skip: 'Şimdi değil', error: 'Adını ve geçerli bir e-posta veya telefon numarasını girip onay kutusunu işaretle.', backendMissing: 'Müşteri veri tabanı henüz bağlanmadı. Kurulum tamamlanınca bilgilerin kaydedilebilecek.', saveError: 'Bilgiler kaydedilemedi. İnternet bağlantını kontrol edip tekrar dene.', thanks: 'Teşekkürler' },
  ar: { title: 'عرّفنا بنفسك', message: 'لنتواصل معك بخصوص طلباتك، أدخل اسمك وبريدك الإلكتروني أو رقم هاتفك.', name: 'الاسم', email: 'البريد الإلكتروني', phone: 'رقم الهاتف', hint: 'أدخل البريد الإلكتروني أو رقم الهاتف على الأقل.', consent: 'أوافق على حفظ بياناتي واستخدامها لإدارة طلباتي والتواصل معي بشأنها.', privacyLink: 'اقرأ سياسة الخصوصية', privacyTitle: 'معلومات الخصوصية', privacyBody: 'نستخدم اسمك ووسيلة التواصل لإدارة الطلبات والتواصل معك، ونحفظهما في قاعدة بيانات Supabase في منطقة أوروبية. نحذف بيانات التواصل بعد 12 شهرًا من آخر طلب. التطبيق لا يستقبل مدفوعات؛ تُدفع قيمة الطلب والاشتراك في المحل. قبل الاستخدام الفعلي، يجب استكمال سياسة الخصوصية والتحقق من متطلبات نقل البيانات خارج البلد.', save: 'حفظ البيانات', skip: 'ليس الآن', error: 'أدخل اسمك وبريدًا إلكترونيًا أو رقم هاتف صحيحًا، ثم وافق على استخدام البيانات.', backendMissing: 'لم يتم ربط قاعدة بيانات العملاء بعد. سيُحفظ طلبك بعد إكمال الإعداد.', saveError: 'تعذر حفظ البيانات. تحقق من اتصال الإنترنت وحاول مجددًا.', thanks: 'شكرًا لك' },
  en: { title: 'A quick hello', message: 'Share your name and email address or phone number so we can contact you about your orders.', name: 'Your name', email: 'Email address', phone: 'Phone number', hint: 'Enter at least an email address or phone number.', consent: 'I agree to the storage and use of my details to manage and contact me about my orders.', privacyLink: 'Read the privacy policy', privacyTitle: 'Privacy information', privacyBody: 'We use your name and contact details to manage orders and contact you, and store them in the Supabase database configured in a Europe region. Contact details are deleted 12 months after your last order. The app does not take payments; orders and memberships are paid for at the shop. The full privacy policy and cross-border transfer requirements must be completed before production use.', save: 'Save details', skip: 'Not now', error: 'Enter your name and a valid email address or phone number, then accept the consent.', backendMissing: 'The customer database is not connected yet. Your details can be saved after setup is complete.', saveError: 'Could not save your details. Check your internet connection and try again.', thanks: 'Thank you' },
};

const nutritionCopy = {
  tr: { title: 'Besin değerleri', basis: 'Porsiyon bilgisi belirtilmedi', missing: 'Henüz girilmedi', close: 'Kapat' },
  ar: { title: 'المعلومات الغذائية', basis: 'حجم الحصة غير محدد', missing: 'لم تُضف بعد', close: 'إغلاق' },
  en: { title: 'Nutrition facts', basis: 'Serving basis not specified', missing: 'Not entered yet', close: 'Close' },
} as const;

export default function App() {
  const { width: windowWidth } = useWindowDimensions();
  const [nutritionProduct, setNutritionProduct] = useState<MenuProduct | null>(null);
  const [lang, setLang] = useState<Lang>('tr');
  const [products, setProducts] = useState<MenuProduct[]>([]);
  const [membershipPlans, setMembershipPlans] = useState<MembershipPlan[]>([]);
  const [menuStatus, setMenuStatus] = useState<'loading' | 'ready' | 'error' | 'empty'>('loading');
  const [mode, setMode] = useState<'pickup' | 'delivery'>('pickup');
  const [cart, setCart] = useState<Record<string, number>>({});
  const [selectedPlan, setSelectedPlan] = useState<'weekly' | 'monthly' | null>(null);
  const [showPlans, setShowPlans] = useState(false);
  const [checkout, setCheckout] = useState(false);
  const [customerPrompt, setCustomerPrompt] = useState(false);
  const [privacyVisible, setPrivacyVisible] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerConsent, setCustomerConsent] = useState(false);
  const [customerError, setCustomerError] = useState('');
  const [savingCustomer, setSavingCustomer] = useState(false);
  const [customerPromptHandled, setCustomerPromptHandled] = useState(false);
  const [customerProfile, setCustomerProfile] = useState<{ id: string; name: string; email: string; phone: string } | null>(null);
  const [customerMembership, setCustomerMembership] = useState<CustomerMembership | null>(null);
  const [membershipLookupError, setMembershipLookupError] = useState(false);
  const [pendingCheckout, setPendingCheckout] = useState(false);
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [orderSending, setOrderSending] = useState(false);
  const [orderError, setOrderError] = useState('');
  const [orderId, setOrderId] = useState<string | null>(null);
  const [orderDueAtShop, setOrderDueAtShop] = useState(0);
  const [borrowFuture, setBorrowFuture] = useState(true);
  const [shopAdminVisible, setShopAdminVisible] = useState(false);
  const isRtl = lang === 'ar';
  const t = words[lang];
  const c = customerWords[lang];
  const loadProducts = useCallback(async () => {
    setMenuStatus('loading');
    try {
      const rows = await fetchMenuProducts();
      setProducts(rows);
      setMenuStatus(rows.length ? 'ready' : 'empty');
    } catch {
      setMenuStatus('error');
    }
  }, []);
  useEffect(() => { void loadProducts(); }, [loadProducts]);
  useEffect(() => { void fetchMembershipPlans().then(setMembershipPlans).catch(() => setMembershipPlans([])); }, []);
  const count = useMemo(() => Object.values(cart).reduce((a, b) => a + b, 0), [cart]);
  const subtotal = useMemo(() => Object.entries(cart).reduce((sum, [id, quantity]) => sum + (products.find((p) => p.id === id)?.price ?? 0) * quantity, 0), [cart, products]);
  const planPrice = selectedPlan ? membershipPlans.find((plan) => plan.id === selectedPlan)?.price ?? 0 : 0;
  const activeMembership = customerMembership?.status === 'active';
  const estimatedShopDue = useMemo(() => {
    if (!activeMembership || !customerMembership) return selectedPlan ? planPrice + subtotal : subtotal;
    let remainingTry = borrowFuture ? customerMembership.remainingCredit : customerMembership.todayRemaining;
    let remainingProducts = borrowFuture
      ? customerMembership.todayProductsRemaining + customerMembership.futureProductsRemaining
      : customerMembership.todayProductsRemaining;
    let due = 0;
    for (const [productId, quantity] of Object.entries(cart)) {
      const price = products.find((product) => product.id === productId)?.price ?? 0;
      for (let unit = 0; unit < quantity; unit += 1) {
        if (remainingProducts > 0 && remainingTry > 0) {
          const covered = Math.min(price, remainingTry);
          remainingProducts -= 1;
          remainingTry -= covered;
          due += price - covered;
        } else due += price;
      }
    }
    return due;
  }, [activeMembership, borrowFuture, cart, customerMembership, planPrice, products, selectedPlan, subtotal]);
  const total = activeMembership ? estimatedShopDue : selectedPlan ? planPrice + subtotal : subtotal;
  const label = (p: MenuProduct) => p[lang];
  const add = (id: string) => setCart((old) => ({ ...old, [id]: (old[id] || 0) + 1 }));
  useEffect(() => {
    if (customerPromptHandled) return;
    const timer = setTimeout(() => setCustomerPrompt(true), 15000);
    return () => clearTimeout(timer);
  }, [customerPromptHandled]);
  const dismissCustomerPrompt = () => {
    setCustomerPrompt(false);
    setCustomerPromptHandled(true);
    setPendingCheckout(false);
  };
  const openCheckout = () => {
    if (customerProfile) {
      setOrderId(null);
      setOrderDueAtShop(0);
      setOrderError('');
      setCheckout(true);
    }
    else {
      setPendingCheckout(true);
      setCustomerPrompt(true);
    }
  };
  const saveCustomerDetails = async () => {
    const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail.trim());
    const validPhone = customerPhone.replace(/\D/g, '').length >= 7;
    if (!customerName.trim() || (!validEmail && !validPhone) || !customerConsent) {
      setCustomerError(c.error);
      return;
    }
    setCustomerError('');
    setSavingCustomer(true);
    try {
      const customerId = await saveCustomerContact({ fullName: customerName, email: validEmail ? customerEmail : undefined, phone: validPhone ? customerPhone : undefined });
      setCustomerProfile({ id: customerId, name: customerName.trim(), email: customerEmail.trim(), phone: customerPhone.trim() });
      void fetchCustomerMembership(customerId)
        .then((membership) => { setCustomerMembership(membership); setMembershipLookupError(false); })
        .catch(() => setMembershipLookupError(true));
      const continueToCheckout = pendingCheckout;
      dismissCustomerPrompt();
      if (continueToCheckout) setCheckout(true);
    } catch (error) {
      setCustomerError(error instanceof Error && error.message === 'SUPABASE_NOT_CONFIGURED' ? c.backendMissing : c.saveError);
    } finally {
      setSavingCustomer(false);
    }
  };
  const decrease = (id: string) => setCart((old) => {
    const next = { ...old };
    if (next[id] <= 1) delete next[id];
    else next[id] -= 1;
    return next;
  });
  const placeOrder = async () => {
    if (!customerProfile) return;
    if (mode === 'delivery' && !deliveryAddress.trim()) {
      setOrderError(t.addressRequired);
      return;
    }
    if (count === 0 && !selectedPlan) {
      setOrderError(t.orderError);
      return;
    }
    setOrderError('');
    setOrderSending(true);
    const requestedPlan = selectedPlan;
    try {
      const result = await submitCustomerOrder({
        customerId: customerProfile.id,
        fulfillment: mode,
        deliveryAddress,
        planId: selectedPlan,
        borrowFuture,
        items: Object.entries(cart).map(([productId, quantity]) => ({ productId, quantity })),
      });
      setOrderId(result.orderId);
      setOrderDueAtShop(result.amountDueAtShop);
      setCart({});
      setSelectedPlan(null);
      setShowPlans(false);
      if (requestedPlan || activeMembership) {
        void fetchCustomerMembership(customerProfile.id)
          .then(setCustomerMembership)
          .catch(() => setMembershipLookupError(true));
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      setOrderError(message === 'SUBSCRIPTION_CREDIT_EXCEEDED' ? t.subscriptionOverLimit : message === 'MEMBERSHIP_BALANCE_EXCEEDED' ? t.balanceOverLimit : t.orderError);
    } finally {
      setOrderSending(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" />
      <ScrollView contentContainerStyle={styles.page}>
        <View style={styles.pageContent}>
        <ImageBackground source={{ uri: heroImage }} imageStyle={styles.heroImage} style={[styles.hero, styles.centeredSection]}>
          <View pointerEvents="none" style={styles.heroShade} />
          <View style={[styles.topline, isRtl && styles.rowRtl]}><Text style={styles.mark}>LA</Text><Text style={styles.brandSmall}>LEZZET-İ ÂLÂ BÖREK</Text>
            <View style={styles.languages}>{(['tr', 'ar', 'en'] as Lang[]).map((l) => <TouchableOpacity key={l} onPress={() => setLang(l)}><Text style={[styles.lang, lang === l && styles.langOn]}>{l.toUpperCase()}</Text></TouchableOpacity>)}</View>
          </View>
          <Text style={styles.title}>Lezzet-i Âlâ{ '\n' }Börek</Text>
          <Text style={[styles.tagline, isRtl && styles.textRtl]}>{t.subtitle}</Text>
          <View style={[styles.heroBottom, isRtl && styles.rowRtl]}><Text style={styles.open}>●  OPEN TODAY</Text><Text style={styles.time}>08:00 — 21:00</Text></View>
        </ImageBackground>

        {customerProfile && <Text style={[styles.customerGreeting, isRtl && styles.textRtl]}>{c.thanks}, {customerProfile.name}</Text>}
        <View style={[styles.membershipBox, styles.centeredSection]}>
          <Text style={[styles.section, isRtl && styles.textRtl]}>{t.membership}</Text>
          {customerMembership?.status === 'active' ? <>
            <Text style={[styles.explain, isRtl && styles.textRtl]}>{t.activeMembership}: {customerMembership.planId === 'weekly' ? t.weekly : t.monthly}</Text>
            <Text style={[styles.explain, isRtl && styles.textRtl]}>{t.todayRemainingLabel}: {customerMembership.todayRemaining.toLocaleString()} TL · {t.todayProductsRemaining}: {customerMembership.todayProductsRemaining}</Text>
            <Text style={[styles.explain, isRtl && styles.textRtl]}>{t.balanceRemaining}: {customerMembership.remainingCredit.toLocaleString()} TL / {customerMembership.creditLimit.toLocaleString()} TL</Text>
            {customerMembership.endsAt && <Text style={[styles.explain, isRtl && styles.textRtl]}>{t.memberExpires}: {new Date(customerMembership.endsAt).toLocaleDateString()}</Text>}
          </> : customerMembership?.status === 'pending' ? <Text style={[styles.explain, isRtl && styles.textRtl]}>{t.pendingMembership}</Text> : <>
            <Text style={[styles.explain, isRtl && styles.textRtl]}>{t.intro}</Text>
            <TouchableOpacity style={[styles.subscribeButton, isRtl && styles.rowRtl]} onPress={() => setShowPlans(true)}><Text style={styles.subscribeButtonText}>{t.subscribe}</Text><Text style={styles.subscribeArrow}>{isRtl ? '‹' : '›'}</Text></TouchableOpacity>
          </>}
          {membershipLookupError ? <Text style={[styles.customerError, isRtl && styles.textRtl]}>{t.membershipLookupError}</Text> : null}
          {showPlans && !customerMembership && <>
            <View style={[styles.plans, isRtl && styles.rowRtl]}>
              {membershipPlans.map((plan, index) => <TouchableOpacity key={plan.id} onPress={() => setSelectedPlan(selectedPlan === plan.id ? null : plan.id)} style={[styles.plan, index === 1 && styles.planDark, selectedPlan === plan.id && styles.planSelected]}>
                <Text style={[styles.planName, index === 1 && styles.light, isRtl && styles.textRtl]}>{plan.id === 'weekly' ? t.weekly : t.monthly}</Text>
                <Text style={[styles.price, index === 1 && styles.light, isRtl && styles.textRtl]}>{plan.price.toLocaleString()} <Text style={[styles.currency, index === 1 && styles.light]}>TL</Text></Text>
                <Text style={[styles.planFoot, index === 1 && styles.light, isRtl && styles.textRtl]}>{plan.dailyAllowance.toLocaleString()} TL × {plan.id === 'weekly' ? 7 : 30} = {plan.totalAllowance.toLocaleString()} TL</Text>
              </TouchableOpacity>)}
            </View>
            {selectedPlan && <Text style={[styles.planFoot, isRtl && styles.textRtl]}>{t.paymentSetup}</Text>}
            {selectedPlan && <TouchableOpacity style={styles.subscribeButton} onPress={openCheckout}><Text style={styles.subscribeButtonText}>{t.checkoutCta}</Text></TouchableOpacity>}
            <TouchableOpacity style={styles.skipButton} onPress={() => { setSelectedPlan(null); setShowPlans(false); }}><Text style={[styles.skipText, isRtl && styles.textRtl]}>{t.noSubscribe}</Text></TouchableOpacity>
          </>}
        </View>

        <View style={[styles.orderRow, styles.centeredSection, isRtl && styles.rowRtl]}><Text style={[styles.section, isRtl && styles.textRtl]}>{t.menu}</Text><View style={[styles.modeToggle, isRtl && styles.rowRtl]}>{(['pickup', 'delivery'] as const).map((m) => <TouchableOpacity key={m} onPress={() => setMode(m)} style={[styles.modeButton, mode === m && styles.modeActive]}><Text style={[styles.modeText, mode === m && styles.modeTextActive, isRtl && styles.textRtl]}>{t[m]}</Text></TouchableOpacity>)}</View></View>
        {menuStatus === 'loading' && <Text style={[styles.menuState, isRtl && styles.textRtl]}>{t.menuLoading}</Text>}
        {menuStatus === 'error' && <View style={styles.menuStateBox}><Text style={[styles.menuState, isRtl && styles.textRtl]}>{t.menuError}</Text><TouchableOpacity onPress={() => void loadProducts()}><Text style={styles.menuRetry}>{t.retry}</Text></TouchableOpacity></View>}
        {menuStatus === 'empty' && <Text style={[styles.menuState, isRtl && styles.textRtl]}>{t.menuEmpty}</Text>}
        {menuStatus === 'ready' && (['bakery', 'dessert', 'drinks'] as const).map((category) => <View key={category} style={[styles.categorySection, styles.centeredSection]}>
          <Text style={[styles.category, isRtl && styles.textRtl]}>{t[category]}</Text>
          <View style={styles.productGrid}>{products.filter((p) => p.category === category).map((p) => <View key={p.id} style={[styles.productCard, { width: windowWidth >= 980 ? (Math.min(windowWidth - 28, 1180) - 24) / 3 : (Math.min(windowWidth - 28, 1180) - 12) / 2 }]}>
            <Image source={{ uri: getProductImage(p) }} accessibilityLabel={label(p)} style={styles.productPhoto} resizeMode="cover" />
            <View style={styles.productCardBody}>
              <Text numberOfLines={2} style={[styles.productName, isRtl && styles.textRtl]}>{label(p)}</Text><Text style={[styles.productSub, isRtl && styles.textRtl]}>{p.price} TL</Text>
              <TouchableOpacity onPress={() => setNutritionProduct(p)} style={styles.nutritionLink}><Text style={styles.nutritionLinkText}>{lang === 'ar' ? 'المعلومات الغذائية' : lang === 'tr' ? 'Besin değerleri' : 'Nutrition facts'}</Text></TouchableOpacity>
            </View>
            <View style={[styles.productActions, isRtl && styles.rowRtl]}>
              {cart[p.id] ? <><TouchableOpacity accessibilityLabel="Decrease quantity" style={styles.quantityButton} onPress={() => decrease(p.id)}><Text style={styles.quantityButtonText}>−</Text></TouchableOpacity><Text style={styles.quantityText}>{cart[p.id]}</Text></> : null}
              <TouchableOpacity accessibilityLabel={`Add ${label(p)}`} style={styles.addButton} onPress={() => add(p.id)}><Text style={styles.addText}>+</Text></TouchableOpacity>
            </View>
          </View>)}</View>
        </View>)}
        <View style={[styles.address, styles.centeredSection]}><Text style={styles.addressTitle}>LEZZET-İ ÂLÂ BÖREK</Text><Text style={[styles.addressText, isRtl && styles.textRtl]}>{t.address}</Text><Text style={[styles.addressText, isRtl && styles.textRtl]}>WhatsApp · 0539 129 99 54</Text><TouchableOpacity style={styles.adminLink} onPress={() => setShopAdminVisible(true)}><Text style={styles.adminLinkText}>{lang === 'ar' ? 'إدارة المحل' : lang === 'tr' ? 'Mağaza yönetimi' : 'Shop management'}</Text></TouchableOpacity></View>
        </View>
      </ScrollView>
      {count > 0 && <TouchableOpacity style={[styles.cartBar, styles.cartBarFrame, isRtl && styles.rowRtl]} onPress={openCheckout}><Text style={[styles.cartLabel, isRtl && styles.textRtl]}>{count} {t.items} · {mode === 'pickup' ? t.pickup : t.delivery}</Text><View style={styles.checkoutButton}><Text style={styles.checkoutButtonText}>{t.checkoutCta}</Text></View></TouchableOpacity>}
      {checkout && <View style={styles.checkoutOverlay}><ScrollView style={[styles.checkoutCard, styles.checkoutCardFrame]} contentContainerStyle={styles.checkoutContent}><TouchableOpacity onPress={() => setCheckout(false)}><Text style={[styles.back, isRtl && styles.textRtl]}>{'‹  '}{t.back}</Text></TouchableOpacity><Text style={[styles.checkoutTitle, isRtl && styles.textRtl]}>{t.checkout}</Text><Text style={[styles.checkoutMode, isRtl && styles.textRtl]}>{mode === 'pickup' ? t.pickup : t.delivery}</Text>
        {orderId ? <View style={styles.orderConfirmation}><Text style={[styles.orderSuccess, isRtl && styles.textRtl]}>{t.orderSuccess}</Text><Text style={styles.orderNumber}>{t.orderNumber}: {orderId.slice(0, 8).toUpperCase()}</Text><Text style={styles.orderNumber}>{t.amountDueAtShop}: {orderDueAtShop.toLocaleString()} TL</Text></View> : <>
        {mode === 'delivery' && <TextInput style={[styles.deliveryAddress, isRtl && styles.textRtl]} value={deliveryAddress} onChangeText={setDeliveryAddress} placeholder={t.addressLabel} multiline />}
        {selectedPlan ? <Text style={[styles.renewalTitle, isRtl && styles.textRtl]}>{t.plan}: {selectedPlan === 'weekly' ? t.weekly : t.monthly} · {planPrice} TL</Text> : null}
        {Object.entries(cart).filter(([, quantity]) => quantity > 0).map(([id, quantity]) => { const p = products.find((item) => item.id === id); if (!p) return null; return <View style={[styles.summaryRow, isRtl && styles.rowRtl]} key={p.id}><Text style={[styles.summaryText, isRtl && styles.textRtl]}>{quantity} × {label(p)}</Text><Text style={[styles.summaryText, isRtl && styles.textRtl]}>{activeMembership ? `${quantity * p.price} TL · ${t.covered}` : `${quantity * p.price} TL`}</Text></View>; })}
        {selectedPlan && <View style={[styles.summaryRow, isRtl && styles.rowRtl]}><Text style={[styles.summaryText, isRtl && styles.textRtl]}>{t.plan}: {selectedPlan === 'weekly' ? t.weekly : t.monthly}</Text><Text style={[styles.summaryText, isRtl && styles.textRtl]}>{planPrice} TL</Text></View>}
        {activeMembership && count > 0 && <TouchableOpacity style={styles.skipButton} onPress={() => setBorrowFuture(!borrowFuture)}><Text style={[styles.skipText, isRtl && styles.textRtl]}>{borrowFuture ? `✓ ${t.futureDeduction}` : `✓ ${t.payExtraAtShop}`}</Text></TouchableOpacity>}
        <View style={[styles.totalRow, isRtl && styles.rowRtl]}><Text style={[styles.totalText, isRtl && styles.textRtl]}>{activeMembership ? t.amountDueAtShop : t.total}</Text><Text style={[styles.totalText, isRtl && styles.textRtl]}>{total.toLocaleString()} TL</Text></View><Text style={[styles.setupNote, isRtl && styles.textRtl]}>{t.paymentSetup}</Text>
        {orderError ? <Text style={[styles.customerError, isRtl && styles.textRtl]}>{orderError}</Text> : null}
        <TouchableOpacity disabled={orderSending} style={[styles.customerSave, orderSending && styles.customerSaveDisabled]} onPress={placeOrder}><Text style={styles.customerSaveText}>{orderSending ? t.sending : t.placeOrder}</Text></TouchableOpacity>
        </>}</ScrollView></View>}
      <Modal visible={customerPrompt} transparent animationType="fade" onRequestClose={dismissCustomerPrompt}>
        <View style={styles.customerBackdrop}>
          <ScrollView contentContainerStyle={styles.customerCard} keyboardShouldPersistTaps="handled">
            {privacyVisible ? <>
              <Text style={[styles.customerTitle, isRtl && styles.textRtl]}>{c.privacyTitle}</Text>
              <Text style={[styles.customerMessage, styles.privacyBody, isRtl && styles.textRtl]}>{c.privacyBody}</Text>
              <TouchableOpacity style={styles.customerSave} onPress={() => setPrivacyVisible(false)}><Text style={styles.customerSaveText}>{t.back}</Text></TouchableOpacity>
            </> : <>
              <Text style={[styles.customerTitle, isRtl && styles.textRtl]}>{c.title}</Text>
              <Text style={[styles.customerMessage, isRtl && styles.textRtl]}>{c.message}</Text>
              <TextInput style={[styles.customerInput, isRtl && styles.textRtl]} value={customerName} onChangeText={setCustomerName} placeholder={c.name} autoCapitalize="words" />
              <TextInput style={styles.customerInput} value={customerEmail} onChangeText={setCustomerEmail} placeholder={c.email} keyboardType="email-address" autoCapitalize="none" />
              <Text style={[styles.customerHint, isRtl && styles.textRtl]}>{c.hint}</Text>
              <TextInput style={styles.customerInput} value={customerPhone} onChangeText={setCustomerPhone} placeholder={c.phone} keyboardType="phone-pad" />
              <TouchableOpacity onPress={() => setPrivacyVisible(true)}><Text style={[styles.privacyLink, isRtl && styles.textRtl]}>{c.privacyLink}</Text></TouchableOpacity>
              <TouchableOpacity style={[styles.consentRow, isRtl && styles.rowRtl]} onPress={() => setCustomerConsent(!customerConsent)}>
                <View style={styles.checkbox}>{customerConsent ? <Text style={styles.checkmark}>✓</Text> : null}</View>
                <Text style={[styles.consentText, isRtl && styles.textRtl]}>{c.consent}</Text>
              </TouchableOpacity>
              {customerError ? <Text style={[styles.customerError, isRtl && styles.textRtl]}>{customerError}</Text> : null}
              <TouchableOpacity disabled={savingCustomer} style={[styles.customerSave, savingCustomer && styles.customerSaveDisabled]} onPress={saveCustomerDetails}><Text style={styles.customerSaveText}>{savingCustomer ? '…' : c.save}</Text></TouchableOpacity>
              <TouchableOpacity style={styles.customerSkip} onPress={dismissCustomerPrompt}><Text style={[styles.customerSkipText, isRtl && styles.textRtl]}>{c.skip}</Text></TouchableOpacity>
            </>}
          </ScrollView>
        </View>
      </Modal>
      <Modal visible={nutritionProduct !== null} transparent animationType="fade" onRequestClose={() => setNutritionProduct(null)}>
        <View style={styles.nutritionBackdrop}>
          <ScrollView contentContainerStyle={styles.nutritionCard}>
            <Text style={[styles.nutritionTitle, isRtl && styles.textRtl]}>{nutritionProduct ? label(nutritionProduct) : ''}</Text>
            <Text style={[styles.nutritionSubtitle, isRtl && styles.textRtl]}>{nutritionCopy[lang].title}</Text>
            <Text style={[styles.nutritionBasis, isRtl && styles.textRtl]}>{nutritionProduct?.nutrition_basis || nutritionCopy[lang].basis}</Text>
            {nutritionFields.map((field) => {
              const value = nutritionProduct?.nutrition_facts[field.key];
              return <View key={field.key} style={[styles.nutritionRow, isRtl && styles.rowRtl]}>
                <Text style={[styles.nutritionLabel, isRtl && styles.textRtl]}>{field.label[lang]}</Text>
                <Text style={styles.nutritionValue}>{value == null ? nutritionCopy[lang].missing : `${value.toLocaleString()} ${field.unit}`}</Text>
              </View>;
            })}
            <TouchableOpacity style={styles.customerSave} onPress={() => setNutritionProduct(null)}><Text style={styles.customerSaveText}>{nutritionCopy[lang].close}</Text></TouchableOpacity>
          </ScrollView>
        </View>
      </Modal>
      <ShopAdmin visible={shopAdminVisible} onClose={() => setShopAdminVisible(false)} lang={lang} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#111011' }, page: { paddingHorizontal: 14, paddingBottom: 36, backgroundColor: '#111011', alignItems: 'center' }, pageContent: { width: '100%', maxWidth: 1180, alignSelf: 'center' }, centeredSection: { width: '100%', maxWidth: 1180, alignSelf: 'center', marginHorizontal: 0 }, rowRtl: { flexDirection: 'row-reverse' }, textRtl: { textAlign: 'right', writingDirection: 'rtl' },
  customerGreeting: { color: '#d8b28e', fontSize: 13, fontWeight: '700', marginTop: 16, marginHorizontal: 16 }, customerBackdrop: { flex: 1, backgroundColor: 'rgba(25,20,25,0.62)', justifyContent: 'center', padding: 18 }, customerCard: { alignSelf: 'center', width: '100%', maxWidth: 480, maxHeight: '92%', backgroundColor: '#f8f4ed', borderRadius: 22, padding: 22 }, customerTitle: { color: '#29232b', fontSize: 23, fontWeight: '800', textAlign: 'center' }, customerMessage: { color: '#766f6b', fontSize: 13, lineHeight: 20, textAlign: 'center', marginTop: 9, marginBottom: 16 }, privacyBody: { textAlign: 'left', marginTop: 18 }, customerInput: { minHeight: 46, backgroundColor: '#fffdf8', borderWidth: 1, borderColor: '#e5ddd1', borderRadius: 10, paddingHorizontal: 12, marginTop: 9, color: '#322d2c', fontSize: 14 }, customerHint: { color: '#8b8178', fontSize: 11, marginTop: 8 }, privacyLink: { color: '#806849', textDecorationLine: 'underline', fontSize: 11, fontWeight: '700', marginTop: 12 }, consentRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginTop: 11 }, checkbox: { width: 21, height: 21, borderRadius: 5, borderWidth: 1, borderColor: '#9e8968', backgroundColor: '#fffdf8', alignItems: 'center', justifyContent: 'center' }, checkmark: { color: '#44313a', fontWeight: '900' }, consentText: { flex: 1, color: '#514943', fontSize: 11, lineHeight: 17 }, customerError: { color: '#a34236', fontSize: 11, marginTop: 10, lineHeight: 16 }, customerSave: { minHeight: 46, backgroundColor: '#29232b', borderRadius: 11, justifyContent: 'center', alignItems: 'center', marginTop: 17 }, customerSaveDisabled: { opacity: 0.6 }, customerSaveText: { color: '#f4e7ca', fontSize: 13, fontWeight: '800' }, customerSkip: { paddingVertical: 13, alignItems: 'center' }, customerSkipText: { color: '#806849', fontSize: 12, fontWeight: '700' },
  membershipBox: { marginHorizontal: 16, padding: 18, marginTop: 16, marginBottom: 10, borderRadius: 18, backgroundColor: '#1d1b1c', borderWidth: 1, borderColor: '#393234' }, subscribeButton: { marginTop: 13, minHeight: 44, paddingHorizontal: 15, borderRadius: 11, backgroundColor: '#b86b3c', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, subscribeButtonText: { color: '#fff2df', fontSize: 13, fontWeight: '800' }, subscribeArrow: { color: '#f4d0a6', fontSize: 23, fontWeight: '700' }, skipButton: { paddingVertical: 13, alignItems: 'center' }, skipText: { color: '#c99468', fontSize: 12, fontWeight: '700', textDecorationLine: 'underline' },
  hero: { minHeight: 430, justifyContent: 'space-between', overflow: 'hidden', backgroundColor: '#1b1918', paddingHorizontal: 24, paddingTop: 18, paddingBottom: 24 }, heroImage: { opacity: 0.88 }, heroShade: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(13,12,12,0.54)' },
  topline: { flexDirection: 'row', alignItems: 'center', gap: 9 }, mark: { color: '#29232b', backgroundColor: '#d9c18c', width: 34, height: 34, textAlign: 'center', textAlignVertical: 'center', borderRadius: 17, fontWeight: '800' },
  brandSmall: { color: '#e5d7b6', fontSize: 10, fontWeight: '700', letterSpacing: 1.2, flex: 1 }, languages: { flexDirection: 'row', gap: 5 }, lang: { color: '#a9a2a3', paddingHorizontal: 5, paddingVertical: 6, fontSize: 10, fontWeight: '700' }, langOn: { color: '#29232b', backgroundColor: '#d9c18c', borderRadius: 5, overflow: 'hidden' },
  title: { color: '#fff0d6', fontSize: 42, fontWeight: '900', letterSpacing: -1.2, marginTop: 38, lineHeight: 44, maxWidth: 320 }, tagline: { color: '#e0d5c6', marginTop: 10, fontSize: 14 }, heroBottom: { marginTop: 25, flexDirection: 'row', justifyContent: 'space-between' }, open: { color: '#e7a36f', fontSize: 10, fontWeight: '800', letterSpacing: 1 }, time: { color: '#e0d5c6', fontSize: 11 },
  section: { color: '#f4eadb', fontSize: 22, fontWeight: '800', marginTop: 12, marginBottom: 8 }, explain: { color: '#bbb0a6', fontSize: 12, lineHeight: 18 }, plans: { flexDirection: 'row', gap: 12, marginTop: 15 }, plan: { flex: 1, borderRadius: 15, backgroundColor: '#282526', padding: 16, borderWidth: 1, borderColor: '#454042' }, planDark: { backgroundColor: '#77462e', borderColor: '#77462e' }, planSelected: { borderWidth: 2, borderColor: '#d1844f' }, planName: { color: '#c5b7a9', fontSize: 12, fontWeight: '700' }, price: { color: '#f6eadb', fontSize: 23, fontWeight: '800', marginTop: 7 }, currency: { fontSize: 13 }, planFoot: { color: '#baa998', fontSize: 9, marginTop: 7, letterSpacing: 0.5 }, light: { color: '#fff0df' }, renewal: { marginTop: 15, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, renewalTitle: { color: '#d5c4b5', fontSize: 12, fontWeight: '700', marginTop: 18, marginBottom: 8 },
  orderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14, marginHorizontal: 18 }, modeToggle: { flexDirection: 'row', backgroundColor: '#292627', padding: 3, borderRadius: 9, marginTop: 10 }, modeButton: { paddingHorizontal: 9, paddingVertical: 7, borderRadius: 7 }, modeActive: { backgroundColor: '#b86b3c' }, modeText: { color: '#c0b5ac', fontSize: 10, fontWeight: '700' }, modeTextActive: { color: '#fff1df' },
  menuStateBox: { alignItems: 'center', paddingVertical: 28 }, menuState: { color: '#bdb2a9', fontSize: 13, textAlign: 'center', paddingVertical: 20 }, menuRetry: { color: '#d69a6b', textDecorationLine: 'underline', fontSize: 13, fontWeight: '700', padding: 10 },
  categorySection: { marginHorizontal: 16, marginTop: 16 }, category: { color: '#d99a6c', fontSize: 13, fontWeight: '800', marginTop: 8, marginBottom: 12, letterSpacing: 1 }, productGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12 }, productCard: { width: '48%', overflow: 'hidden', borderRadius: 14, backgroundColor: '#1e1c1d', borderWidth: 1, borderColor: '#373234', marginBottom: 2 }, productPhoto: { width: '100%', height: 126, backgroundColor: '#2c2828' }, productCardBody: { minHeight: 84, paddingHorizontal: 11, paddingTop: 10, paddingBottom: 6, justifyContent: 'space-between' }, productName: { color: '#f3e7d8', fontSize: 13, lineHeight: 18, fontWeight: '700' }, productSub: { color: '#d89a6b', fontSize: 12, marginTop: 6, fontWeight: '700' }, nutritionLink: { alignSelf: 'flex-start', marginTop: 7, paddingVertical: 2 }, nutritionLinkText: { color: '#d5b08e', fontSize: 10, fontWeight: '700', textDecorationLine: 'underline' }, productActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 7, paddingHorizontal: 10, paddingBottom: 10 }, quantityButton: { width: 28, height: 28, borderRadius: 9, backgroundColor: '#413b3c', justifyContent: 'center', alignItems: 'center' }, quantityButtonText: { color: '#f3e7d8', fontWeight: '800', fontSize: 17 }, quantityText: { color: '#f3e7d8', minWidth: 16, textAlign: 'center', fontWeight: '700' }, addButton: { width: 33, height: 33, borderRadius: 11, backgroundColor: '#b86b3c', justifyContent: 'center', alignItems: 'center' }, addText: { color: '#fff1df', fontWeight: '800', fontSize: 17 },
  nutritionBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.78)', justifyContent: 'center', padding: 18 }, nutritionCard: { alignSelf: 'center', width: '100%', maxWidth: 520, backgroundColor: '#1d1b1c', borderWidth: 1, borderColor: '#4b4142', borderRadius: 18, padding: 20 }, nutritionTitle: { color: '#f5eadb', fontSize: 21, fontWeight: '800' }, nutritionSubtitle: { color: '#d99a6c', fontSize: 14, fontWeight: '700', marginTop: 6 }, nutritionBasis: { color: '#bdb0a6', fontSize: 11, marginTop: 7, marginBottom: 8 }, nutritionRow: { minHeight: 38, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#383335', gap: 10 }, nutritionLabel: { color: '#e5d8ca', fontSize: 12, flex: 1 }, nutritionValue: { color: '#c4b8ac', fontSize: 12, textAlign: 'right' },
  address: { marginTop: 28, marginHorizontal: 16, padding: 17, backgroundColor: '#1d1b1c', borderWidth: 1, borderColor: '#393234', borderRadius: 14 }, addressTitle: { color: '#f1e4d4', fontWeight: '800', fontSize: 12, letterSpacing: 0.8 }, addressText: { color: '#bdb0a6', fontSize: 11, marginTop: 7 }, adminLink: { alignSelf: 'flex-end', marginTop: 16, paddingVertical: 6, paddingHorizontal: 8 }, adminLinkText: { color: '#d89a6b', fontSize: 10, fontWeight: '700' },
  cartBar: { backgroundColor: '#29232b', paddingHorizontal: 22, paddingVertical: 11, minHeight: 64, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, cartBarFrame: { width: '96%', maxWidth: 1180, alignSelf: 'center', borderRadius: 14, marginBottom: 10 }, cartLabel: { color: '#eee1c8', fontSize: 12, fontWeight: '700' }, checkoutButton: { backgroundColor: '#d9c18c', borderRadius: 10, paddingHorizontal: 16, paddingVertical: 10 }, checkoutButtonText: { color: '#29232b', fontSize: 12, fontWeight: '800' }, checkoutOverlay: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, backgroundColor: 'rgba(25,20,25,0.65)', justifyContent: 'flex-end' }, checkoutCard: { maxHeight: '82%', backgroundColor: '#f8f4ed', borderTopLeftRadius: 24, borderTopRightRadius: 24 }, checkoutCardFrame: { width: '96%', maxWidth: 850, alignSelf: 'center', marginBottom: 12, borderRadius: 24 }, checkoutContent: { paddingHorizontal: 22, paddingBottom: 30 }, back: { color: '#806849', fontSize: 13, fontWeight: '700', marginTop: 18 }, checkoutTitle: { color: '#29232b', fontSize: 24, fontWeight: '800', marginTop: 16 }, checkoutMode: { color: '#81766e', fontSize: 12, marginTop: 7, marginBottom: 12 }, deliveryAddress: { minHeight: 48, borderWidth: 1, borderColor: '#e5ddd1', borderRadius: 10, backgroundColor: '#fffdf8', padding: 12, color: '#322d2c', fontSize: 14, marginBottom: 10 }, summaryRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: '#e9e2d8' }, summaryText: { color: '#514943', fontSize: 13 }, totalRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 18, backgroundColor: '#29232b', borderRadius: 12, padding: 16 }, totalText: { color: '#f4e7ca', fontSize: 15, fontWeight: '800' }, setupNote: { color: '#887d73', textAlign: 'center', fontSize: 11, marginTop: 15 }, orderConfirmation: { marginTop: 18, padding: 16, backgroundColor: '#e9e1d5', borderRadius: 12 }, orderSuccess: { color: '#322d2c', fontSize: 14, lineHeight: 21, fontWeight: '700' }, orderNumber: { color: '#806849', fontSize: 12, fontWeight: '800', marginTop: 9 },
});
