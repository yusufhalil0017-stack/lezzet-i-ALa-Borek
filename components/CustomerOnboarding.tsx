import React, { useEffect, useState } from 'react';
import { Image, Modal, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as SecureStore from 'expo-secure-store';
import OnboardingDemo from './OnboardingDemo';
import WelcomeLanguage from './WelcomeLanguage';

type Language = 'tr' | 'ar' | 'en';
const STORAGE_KEY = 'customer-onboarding-v1';
const LANGUAGE_KEY = 'customer-language-v1';
const slides = {
  en: [
    ['Sign in or create an account', 'Tap Profile in the bottom bar, then Sign in. Choose Create a new account if you are new. Enter your details, accept the consent box and create the account. Returning customers can enter their email and password.'],
    ['Choose food from Menu', 'Tap Menu in the bottom bar. Browse the categories and prices, then tap + on a product. Tap + again to increase its quantity. The cart bar appears when you have added an item.'],
    ['Check your cart', 'Open Cart from the bottom bar or the cart bar. Use + and − to change quantities. Check the total, then tap Review order. Cancel cart clears the items after confirmation.'],
    ['Review, send and pay', 'Sign in if prompted. In Order summary, check the items and total, then tap Place order. Pick up and pay cash at the shop. Staff confirm payment before preparation.'],
    ['Request a membership', 'Open Member and tap Subscribe with us. Select a weekly or monthly plan, review the request and send it. Pay at the shop. The plan activates after staff confirm payment. Membership is optional.'],
    ['Choose cash or Coins', 'With an active membership, review your food order and choose Use membership Coins or Pay cash when offered. Check the Coins deduction and any amount due at the shop before sending. Daily limits apply.'],
    ['Follow your orders', 'Open Profile, then Order history to see your orders and their status. Open Member to check your active plan, remaining Coins and usage history. You can change the language from the buttons on the home screen.'],
  ],
  tr: [
    ['Giriş yap veya hesap oluştur', 'Alt çubuktan Profil’e, ardından Giriş yap’a dokun. Yeniysen Yeni hesap oluştur seçeneğini seç, bilgilerini gir ve onay kutusunu işaretle. Mevcut hesabınla e-posta ve şifreni kullanarak giriş yapabilirsin.'],
    ['Menüden ürün seç', 'Alt çubuktan Menü’yü aç. Kategorileri ve fiyatları incele, üründeki + düğmesine dokun. Miktarı artırmak için tekrar + kullan. Ürün ekleyince sepet çubuğu görünür.'],
    ['Sepetini kontrol et', 'Alt çubuktan veya sepet çubuğundan Sepet’i aç. Miktarı + ve − ile değiştir. Toplamı kontrol edip Siparişi incele’ye dokun. Sepeti iptal et onaydan sonra ürünleri temizler.'],
    ['İncele, gönder ve öde', 'İstenirse giriş yap. Sipariş özeti ekranında ürünleri ve toplamı kontrol edip Siparişi gönder’e dokun. Siparişi mağazadan al ve nakit öde. Personel ödemeyi onaylayınca hazırlık başlar.'],
    ['Üyelik talep et', 'Üyelik bölümünü açıp Bize abone ol’a dokun. Haftalık veya aylık paket seç, talebi incele ve gönder. Mağazada ödeme yap. Personel onaylayınca paket etkinleşir. Üyelik isteğe bağlıdır.'],
    ['Nakit veya Coins seç', 'Etkin üyeliğin varsa siparişi incelerken sunulduğunda Coins kullan veya nakit öde seçeneğini seç. Göndermeden önce düşülecek Coins ve mağazada ödenecek tutarı kontrol et. Günlük sınırlar geçerlidir.'],
    ['Siparişlerini takip et', 'Profil’den Sipariş geçmişi’ni açıp siparişlerinin durumunu gör. Üyelik bölümünde etkin paketi, kalan Coins bakiyeni ve kullanım geçmişini kontrol et. Ana sayfadaki düğmelerden dili değiştirebilirsin.'],
  ],
  ar: [
    ['سجّل الدخول أو أنشئ حسابًا', 'اضغط حسابي في الشريط السفلي ثم تسجيل الدخول. إذا كنت جديدًا اختر إنشاء حساب، وأدخل بياناتك وفعّل مربع الموافقة. إذا كان لديك حساب فأدخل بريدك وكلمة المرور.'],
    ['اختر طعامك من القائمة', 'افتح القائمة من الشريط السفلي. تصفّح الأقسام والأسعار واضغط + على المنتج. اضغط + مرة أخرى لزيادة الكمية. يظهر شريط السلة بعد إضافة منتج.'],
    ['راجع سلتك', 'افتح السلة من الشريط السفلي أو شريط السلة. استخدم + و− لتعديل الكمية. راجع الإجمالي ثم اضغط مراجعة الطلب. إلغاء السلة يزيل المنتجات بعد التأكيد.'],
    ['راجع الطلب وادفع', 'سجّل الدخول إذا طُلب منك ذلك. في ملخص الطلب تحقق من المنتجات والإجمالي ثم اضغط إرسال الطلب. استلم طلبك وادفع نقدًا في المحل. يؤكد الموظف الدفع قبل التحضير.'],
    ['اطلب اشتراكًا', 'افتح الاشتراك واضغط اشترك معنا. اختر الباقة الأسبوعية أو الشهرية، وراجع الطلب ثم أرسله. ادفع في المحل ويفعّل الموظف الاشتراك بعد تأكيد الدفع. الاشتراك اختياري.'],
    ['اختر النقد أو Coins', 'إذا كان اشتراكك فعّالًا، راجع طلب الطعام واختر استخدام Coins أو الدفع نقدًا عند ظهور الخيارين. تحقق من الرصيد المخصوم والمبلغ المستحق في المحل قبل الإرسال. تنطبق حدود يومية.'],
    ['تابع طلباتك', 'افتح حسابي ثم سجل الطلبات لمشاهدة حالة طلباتك. افتح الاشتراك لمعرفة الباقة والرصيد المتبقي وسجل الاستخدام. يمكنك تغيير اللغة من أزرار الصفحة الرئيسية.'],
  ],
} satisfies Record<Language, string[][]>;
const labels = {
  en: { skip: 'Skip', next: 'Next', start: 'Get started', back: 'Back', guide: 'App guide' },
  tr: { skip: 'Atla', next: 'İleri', start: 'Başla', back: 'Geri', guide: 'Uygulama rehberi' },
  ar: { skip: 'تخطي', next: 'التالي', start: 'ابدأ الآن', back: 'السابق', guide: 'دليل التطبيق' },
};

export async function readOnboardingSeen(): Promise<boolean> {
  try {
    if (Platform.OS === 'web') return typeof localStorage !== 'undefined' && localStorage.getItem(STORAGE_KEY) === '1';
    return (await SecureStore.getItemAsync(STORAGE_KEY)) === '1';
  } catch { return false; }
}

export async function markOnboardingSeen(): Promise<void> {
  try {
    if (Platform.OS === 'web') { if (typeof localStorage !== 'undefined') localStorage.setItem(STORAGE_KEY, '1'); }
    else await SecureStore.setItemAsync(STORAGE_KEY, '1');
  } catch { /* The guide remains dismissible even if device storage is unavailable. */ }
}

export function onboardingLabel(lang: Language) { return labels[lang].guide; }

export async function readGuideLanguage(): Promise<Language | null> {
  try {
    const value = Platform.OS === 'web'
      ? (typeof localStorage !== 'undefined' ? localStorage.getItem(LANGUAGE_KEY) : null)
      : await SecureStore.getItemAsync(LANGUAGE_KEY);
    return value === 'tr' || value === 'ar' || value === 'en' ? value : null;
  } catch { return null; }
}

export async function saveGuideLanguage(lang: Language): Promise<void> {
  try {
    if (Platform.OS === 'web') { if (typeof localStorage !== 'undefined') localStorage.setItem(LANGUAGE_KEY, lang); }
    else await SecureStore.setItemAsync(LANGUAGE_KEY, lang);
  } catch { /* Language can still be changed for the current session. */ }
}

export default function CustomerOnboarding({ visible, choosingLanguage, lang, onLanguage, onContinue, onClose }: {
  visible: boolean; choosingLanguage: boolean; lang: Language; onLanguage: (lang: Language) => void;
  onContinue: (lang: Language) => void; onClose: () => void;
}) {
  const [step, setStep] = useState(0);
  useEffect(() => { if (visible) setStep(0); }, [visible]);
  const rtl = lang === 'ar';
  const last = step === slides[lang].length - 1;
  const copy = slides[lang][step];
  return <Modal visible={visible} animationType="fade" onRequestClose={choosingLanguage ? () => {} : onClose}>
    {choosingLanguage ? <WelcomeLanguage onContinue={onContinue} /> : <SafeAreaView style={s.safe}>
      <View style={s.top}>
        <Image source={require('../assets/restaurant-logo.png')} style={s.logo} resizeMode="contain" />
        <View style={s.languages}>{(['tr', 'ar', 'en'] as Language[]).map(l =>
          <TouchableOpacity key={l} accessibilityRole="button" accessibilityState={{ selected: l === lang }} onPress={() => onLanguage(l)} style={[s.language, l === lang && s.languageOn]}>
            <Text style={[s.languageText, l === lang && s.languageTextOn]}>{l.toUpperCase()}</Text>
          </TouchableOpacity>)}</View>
      </View>
      <ScrollView contentContainerStyle={s.body}>
        <View style={s.illustration} accessible={false}>
          {visible && <OnboardingDemo step={step} lang={lang} />}
        </View>
        <Text accessibilityRole="header" style={[s.title, rtl && s.rtl]}>{copy[0]}</Text>
        <Text style={[s.description, rtl && s.rtl]}>{copy[1]}</Text>
      </ScrollView>
      <View style={s.bottom}>
        <View style={s.dots}>{slides[lang].map((_, i) => <View key={i} style={[s.dot, i === step && s.dotOn]} />)}</View>
        <View style={s.actions}>
          <TouchableOpacity accessibilityRole="button" style={s.secondary} onPress={step > 0 ? () => setStep(step - 1) : onClose}>
            <Text style={s.secondaryText}>{step > 0 ? labels[lang].back : labels[lang].skip}</Text>
          </TouchableOpacity>
          <TouchableOpacity accessibilityRole="button" style={s.primary} onPress={last ? onClose : () => setStep(step + 1)}>
            <Text style={s.primaryText}>{last ? labels[lang].start : labels[lang].next}</Text>
          </TouchableOpacity>
        </View>
        {!last && step > 0 && <TouchableOpacity accessibilityRole="button" onPress={onClose} style={s.skip}><Text style={s.secondaryText}>{labels[lang].skip}</Text></TouchableOpacity>}
      </View>
    </SafeAreaView>}
  </Modal>;
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#191718' },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 22, paddingVertical: 12 },
  logo: { width: 52, height: 52 },
  languages: { flexDirection: 'row', gap: 5 },
  language: { paddingHorizontal: 10, paddingVertical: 8, borderRadius: 9 },
  languageOn: { backgroundColor: '#ddc28a' },
  languageText: { color: '#c4b8aa', fontWeight: '700', fontSize: 12 },
  languageTextOn: { color: '#29232b' },
  body: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 26, paddingVertical: 16, alignSelf: 'center', width: '100%', maxWidth: 520 },
  illustration: { alignItems: 'center', justifyContent: 'center', marginBottom: 22 },
  title: { color: '#f5ead9', fontSize: 27, fontWeight: '800', lineHeight: 34 },
  description: { color: '#c9bbae', fontSize: 16, lineHeight: 25, marginTop: 12 },
  rtl: { textAlign: 'right', writingDirection: 'rtl' },
  bottom: { width: '100%', maxWidth: 520, alignSelf: 'center', paddingHorizontal: 26, paddingBottom: 14 },
  dots: { flexDirection: 'row', gap: 7, justifyContent: 'center', marginBottom: 20 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#514744' },
  dotOn: { width: 24, backgroundColor: '#ddc28a' },
  actions: { flexDirection: 'row', gap: 12 },
  secondary: { flex: 1, minHeight: 48, borderRadius: 13, borderWidth: 1, borderColor: '#62534d', alignItems: 'center', justifyContent: 'center' },
  primary: { flex: 2, minHeight: 48, borderRadius: 13, backgroundColor: '#ddc28a', alignItems: 'center', justifyContent: 'center' },
  secondaryText: { color: '#e6c79c', fontSize: 15, fontWeight: '700' },
  primaryText: { color: '#29232b', fontSize: 15, fontWeight: '800' },
  skip: { alignItems: 'center', paddingTop: 12 },
});
