import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Image, ImageBackground, KeyboardAvoidingView, Modal, Platform, RefreshControl, ScrollView, StatusBar, StyleSheet, Text, TextInput, TouchableOpacity, useWindowDimensions, View, type ScrollViewInstance } from 'react-native';
import { PasswordInput } from './components/PasswordInput';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import * as Linking from 'expo-linking';
import { BlurView } from 'expo-blur';
import { completeCustomerProfile, createCustomerAccount, deleteCustomerAccount, fetchCustomerAccountProfile, finishCustomerAuthCallback, resendCustomerConfirmation, saveCustomerAccountProfile, sendCustomerPasswordReset, signInCustomerAccount, signOutCustomerAccount, updateCustomerEmail, updateCustomerPassword, uploadCustomerAvatar, type CustomerAccountProfile } from './lib/customerAccounts';
import { registerCustomerPushDevice, unregisterCustomerPushDevice } from './lib/pushNotifications';
import { customerSupabase } from './lib/supabase';
import { fetchShopAdminRole, finishShopAdminAuthCallback } from './lib/shopAdmin';
import { fetchMenuProducts, type MenuProduct } from './lib/products';
import { submitCustomerOrder } from './lib/orders';
import { fetchCustomerMembership, type CustomerMembership } from './lib/memberships';
import { fetchMembershipPlans, type MembershipPlan } from './lib/plans';
import { nutritionFields } from './lib/nutrition';
import { allergenCopy, allergenLabels } from './lib/allergens';
import { estimatedPickupTime, fetchShopService, serviceCopy, shopIsOpen, type ShopService } from './lib/shopService';
import ShopAdmin from './ShopAdmin';
import { getProductImage, heroImage, isIllustrativeProductImage } from './lib/productImages';
import { fetchCustomerCoinHistory, type MembershipCoinOrder } from './lib/membershipCoins';
import { fetchCustomerOrderHistory, type CustomerOrderHistoryItem } from './lib/customerOrderHistory';
import { usePullToRefresh } from './lib/usePullToRefresh';
import CustomerTabBar, { type CustomerTab } from './components/CustomerTabBar';
import CustomerReportModal from './components/CustomerReportModal';
import { useCustomerAvatarUrl } from './lib/customerAvatar';
import CustomerOnboarding, { markOnboardingSeen, onboardingLabel, readGuideLanguage, readOnboardingSeen, saveGuideLanguage } from './components/CustomerOnboarding';
import LaunchSplashGate from './components/LaunchSplash';

type Lang = 'tr' | 'ar' | 'en';

const PRIVACY_POLICY_URL = 'https://lezzet-i-ala-borek.expo.app/privacy-policy.html';
const TERMS_OF_SERVICE_URL = 'https://lezzet-i-ala-borek.expo.app/terms-of-service.html';

const deletionCopy = {
  en: { title: 'Delete account', warning: 'Permanently delete your account and personal profile. Active memberships and unfinished orders will be cancelled. Limited records may be kept where legally required.', cancel: 'Cancel', error: 'Your account could not be deleted. Please try again.', protected: 'This shop owner account is protected. Contact the shop for assistance.' },
  ar: { title: 'حذف الحساب', warning: 'سيُحذف حسابك وملفك الشخصي نهائيًا. ستُلغى العضويات النشطة والطلبات غير المكتملة. قد تُحفظ سجلات محدودة للمتطلبات القانونية.', cancel: 'إلغاء', error: 'تعذّر حذف الحساب. يرجى المحاولة مجددًا.', protected: 'حساب مالك المحل محمي. تواصل مع المحل للمساعدة.' },
  tr: { title: 'Hesabı sil', warning: 'Hesabınız ve kişisel profiliniz kalıcı olarak silinir. Etkin üyelikler ve tamamlanmamış siparişler iptal edilir. Yasal zorunluluklar için sınırlı kayıtlar saklanabilir.', cancel: 'Vazgeç', error: 'Hesabınız silinemedi. Lütfen tekrar deneyin.', protected: 'Bu mağaza sahibi hesabı korunmaktadır. Yardım için mağazayla iletişime geçin.' },
};

// A Site URL fallback can omit the flow parameter from a PKCE callback.
function getCallbackFlow(url: string): string | null {
  const callback = new URL(url);
  const flow = callback.searchParams.get('flow');
  if (flow) return flow;
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !callback.searchParams.has('code')) return null;
  const flowId = callback.searchParams.get('sb_flow_id');
  const suffix = flowId && /^[a-zA-Z0-9_-]+$/.test(flowId) ? `-flow-${flowId}-code-verifier` : '-code-verifier';
  try {
    const isRecovery = (key: string) => {
      const stored = window.localStorage.getItem(key + suffix);
      if (!stored) return false;
      const verifier = JSON.parse(stored);
      return typeof verifier === 'string' && verifier.endsWith('/recovery');
    };
    if (isRecovery('lezzet-shop-auth')) return 'staff-password-recovery';
    if (isRecovery('lezzet-customer-auth')) return 'password-recovery';
  } catch { /* Storage may be unavailable in private browsing. */ }
  return null;
}

const words = {
  tr: { subtitle: 'Lezzet-i Âlâ Börek', menu: 'Menü', membership: 'Üyelik', subscribe: 'Bize abone ol', noSubscribe: 'Üyelik olmadan alışverişe devam et', pickup: 'Gel-al', add: 'Ekle', items: 'ürün', bakery: 'Fırın ürünleri', dessert: 'Tatlılar', drinks: 'İçecekler', address: 'Girne Caddesi, Polis Sokak No: 2 · Lefkoşa', weekly: 'Haftalık', monthly: 'Aylık', included: 'Ürün bakiyesi', intro: 'Üyelik isteğe bağlıdır. Her gün en fazla 3 ürün ve 750 TL Coins kullanılabilir. Coins ile karşılanmayan tutar mağazada nakit ödenir; kullanılmayan günlük bakiye gün sonunda silinir.', weeklyCredit: 'Günde 750 TL · 7 günde 5.250 TL', monthlyCredit: 'Günde 750 TL · 30 günde 22.500 TL', checkout: 'Sipariş özeti', checkoutCta: 'Siparişi incele', total: 'Toplam', plan: 'Üyelik paketi', covered: 'Önce üyelikten düşülür', back: 'Kapat', paymentSetup: 'Sipariş ve üyelik ücretleri mağazada ödenir. Uygulama ödeme almaz; üyelik personel ödemeyi onaylayınca başlar.', menuLoading: 'Menü yükleniyor…', menuError: 'Menü şu anda yüklenemedi.', menuEmpty: 'Menüde şu anda ürün bulunmuyor.', retry: 'Tekrar dene', placeOrder: 'Siparişi gönder', sending: 'Gönderiliyor…', orderSuccess: 'Siparişiniz alındı. Mağaza ödemeyi onayladıktan sonra hazırlanacaktır.', orderError: 'Sipariş gönderilemedi. Bilgileriniz korundu; tekrar deneyebilirsiniz.', orderNumber: 'Sipariş numarası', activeMembership: 'Etkin üyeliğiniz', pendingMembership: 'Üyelik talebiniz ödeme onayı bekliyor.', memberExpires: 'Bitiş tarihi', membershipItemTotal: 'Etkin üyelik kapsamında', balanceRemaining: 'Kalan toplam hak', todayRemainingLabel: 'Bugünkü bakiye', todayProductsRemaining: 'Bugün kalan ürün hakkı', futureDeduction: 'Aşan kısmı gelecek günlerden düş', payExtraAtShop: 'Aşan kısmı mağazada öde', amountDueAtShop: 'Mağazada ödenecek', subscriptionOverLimit: 'Sepet toplamı bu paketin ürün bakiyesini aşıyor.', balanceOverLimit: 'Sepet toplamı kalan ürün bakiyenizi aşıyor.', membershipLookupError: 'Üyelik durumu şu anda alınamadı.' },
  ar: { subtitle: 'لذة ألا بورك', menu: 'القائمة', membership: 'الاشتراك', subscribe: 'اشترك معنا', noSubscribe: 'متابعة التسوق دون اشتراك', pickup: 'استلام من المحل', add: 'أضف', items: 'منتجات', bakery: 'المخبوزات', dessert: 'الحلويات', drinks: 'المشروبات', address: 'شارع Girne، زقاق Polis رقم 2 · لفكوشا', weekly: 'أسبوعي', monthly: 'شهري', included: 'رصيد للمنتجات', intro: 'الاشتراك اختياري. يمكنك استخدام Coins لشراء 3 منتجات يوميًا وبقيمة تصل إلى 750 TL. ما لا يغطيه رصيد اليوم يُدفع نقدًا في المحل، وينتهي الرصيد اليومي غير المستخدم بنهاية اليوم.', weeklyCredit: '750 TL يوميًا · 5,250 TL خلال 7 أيام', monthlyCredit: '750 TL يوميًا · 22,500 TL خلال 30 يومًا', checkout: 'ملخص الطلب', checkoutCta: 'مراجعة الطلب', total: 'الإجمالي', plan: 'باقة الاشتراك', covered: 'يُخصم من رصيد الاشتراك أولًا', back: 'إغلاق', paymentSetup: 'تُدفع قيمة الطلب والاشتراك في المحل فقط. التطبيق لا يستقبل مدفوعات، وتبدأ صلاحية الاشتراك بعد تأكيد الموظف للدفع.', menuLoading: 'جارٍ تحميل القائمة…', menuError: 'تعذّر تحميل القائمة الآن.', menuEmpty: 'لا توجد منتجات في القائمة حاليًا.', retry: 'أعد المحاولة', placeOrder: 'إرسال الطلب', sending: 'جارٍ الإرسال…', orderSuccess: 'تم استلام طلبك. سيُحضّر بعد أن يؤكد المحل الدفع.', orderError: 'تعذر إرسال الطلب. احتفظنا ببياناته؛ يمكنك المحاولة مجددًا.', orderNumber: 'رقم الطلب', activeMembership: 'اشتراكك الفعّال', pendingMembership: 'طلب اشتراكك بانتظار تأكيد الدفع في المحل.', memberExpires: 'ينتهي في', membershipItemTotal: 'تُخصم قيمة المنتجات من رصيد الاشتراك', balanceRemaining: 'رصيد الاشتراك المتبقي', todayRemainingLabel: 'رصيد المنتجات المتاح اليوم', todayProductsRemaining: 'عدد المنتجات المتبقية لليوم', futureDeduction: 'اخصم الزيادة من استحقاق الأيام القادمة', payExtraAtShop: 'سأدفع الزيادة في المحل', amountDueAtShop: 'المبلغ المستحق في المحل', subscriptionOverLimit: 'قيمة السلة تتجاوز رصيد المنتجات في هذه الباقة.', balanceOverLimit: 'قيمة السلة تتجاوز رصيد المنتجات المتبقي.', membershipLookupError: 'تعذّر تحميل حالة الاشتراك الآن.' },
  en: { subtitle: 'Fresh flavor, made for you', menu: 'Menu', membership: 'Membership', subscribe: 'Subscribe with us', noSubscribe: 'Continue shopping without a subscription', pickup: 'Pickup', add: 'Add', items: 'items', bakery: 'Bakery', dessert: 'Desserts', drinks: 'Drinks', address: 'Girne Caddesi, Polis Sokak No: 2 · Lefkoşa', weekly: 'Weekly', monthly: 'Monthly', included: 'Product credit', intro: 'Membership is optional. Members can use up to 3 products and 750 TL of Coins per day. Any amount not covered by the available daily balance is paid in cash at the shop; unused daily credit expires at day end.', weeklyCredit: '750 TL per day · 5,250 TL over 7 days', monthlyCredit: '750 TL per day · 22,500 TL over 30 days', checkout: 'Order summary', checkoutCta: 'Review order', total: 'Total', plan: 'Membership plan', covered: 'Deducted from membership credit first', back: 'Close', paymentSetup: 'Pay for orders and memberships at the shop. The app does not take payments; memberships start after staff confirms payment.', menuLoading: 'Loading the menu…', menuError: 'The menu could not be loaded right now.', menuEmpty: 'There are no products in the menu right now.', retry: 'Try again', placeOrder: 'Place order', sending: 'Sending…', orderSuccess: 'Your order was received. It will be prepared after the shop confirms payment.', orderError: 'The order could not be sent. Your details are kept; you can try again.', orderNumber: 'Order number', activeMembership: 'Your active membership', pendingMembership: 'Your membership request is awaiting payment confirmation at the shop.', memberExpires: 'Expires', membershipItemTotal: 'Deducted from membership credit', balanceRemaining: 'Membership credit remaining', todayRemainingLabel: 'Product credit available today', todayProductsRemaining: 'Products remaining today', futureDeduction: 'Deduct the extra from future days', payExtraAtShop: 'I’ll pay the extra at the shop', amountDueAtShop: 'Due at the shop', subscriptionOverLimit: 'The cart exceeds this plan’s product credit.', balanceOverLimit: 'The cart exceeds your remaining product credit.', membershipLookupError: 'Membership status could not be loaded right now.' },
};

const customerWords = {
  tr: { title: 'Hesabını oluştur', message: 'Siparişlerini ve üyeliğini güvenle saklamak için e-posta adresinle hesap oluştur veya giriş yap.', name: 'Adın', email: 'E-posta adresi', phone: 'Telefon numarası (isteğe bağlı)', password: 'Şifre', create: 'Hesap oluştur', signIn: 'Giriş yap', useAnother: 'Başka hesap kullan', createMode: 'Yeni hesap oluştur', signInMode: 'Mevcut hesabımla giriş yap', confirmation: 'E-posta doğrulama bağlantısını gönderdik. Bağlantıyı bu telefonda açınca hesabın hazır olacak.', consent: 'Bilgilerimin sipariş ve üyeliklerimi yönetmek için saklanmasını kabul ediyorum.', privacyLink: 'Gizlilik politikasını oku', privacyTitle: 'Gizlilik bilgisi', privacyBody: 'Adınızı ve iletişim bilginizi siparişleri yönetmek ve sizinle iletişim kurmak için kullanıp Supabase veri tabanında saklarız. İletişim bilgilerinizin kaldırılmasını restoranla iletişime geçerek isteyebilirsiniz; finansal kayıtlar anonimleştirilmiş olarak saklanabilir. Uygulama ödeme almaz; sipariş ve üyelik ücretleri mağazada ödenir.', fullPolicy: 'Tam gizlilik politikasını çevrimiçi oku', save: 'Kaydet', skip: 'Şimdi değil', error: 'Geçerli e-posta ve şifre gir, gerekli alanları doldur ve onay kutusunu işaretle.', backendMissing: 'Müşteri veri tabanı henüz bağlanmadı.', saveError: 'İşlem tamamlanamadı. Bilgilerini kontrol edip tekrar dene.', thanks: 'Hoş geldin', signedOut: 'Hesabından çıkış yapıldı. Başka bir hesapla giriş yapabilirsin.', accountAccess: 'Giriş yap / hesap oluştur' },
  ar: { title: 'أنشئ حسابك', message: 'احفظ طلباتك واشتراكك بأمان. أنشئ حسابًا ببريدك الإلكتروني أو سجّل الدخول.', name: 'الاسم', email: 'البريد الإلكتروني', phone: 'رقم الهاتف (اختياري)', password: 'كلمة المرور', create: 'إنشاء حساب', signIn: 'تسجيل الدخول', useAnother: 'استخدام حساب آخر', createMode: 'إنشاء حساب جديد', signInMode: 'لدي حساب بالفعل', confirmation: 'أرسلنا رابط التحقق إلى بريدك. افتح الرابط على هذا الهاتف لإكمال إنشاء الحساب.', consent: 'أوافق على حفظ بياناتي لإدارة طلباتي واشتراكي.', privacyLink: 'اقرأ سياسة الخصوصية', privacyTitle: 'معلومات الخصوصية', privacyBody: 'نستخدم اسمك وبيانات التواصل لإدارة الطلبات والتواصل معك، ونحفظها في قاعدة بيانات Supabase. يمكنك إزالة بيانات التواصل بحذف حسابك في أي وقت؛ وقد نحتفظ بسجلات مالية مجهّلة الهوية. التطبيق لا يستقبل مدفوعات؛ تُدفع قيمة الطلب والاشتراك في المحل.', fullPolicy: 'اقرأ سياسة الخصوصية كاملة عبر الإنترنت', save: 'حفظ ومتابعة', skip: 'ليس الآن', error: 'أدخل بريدًا صحيحًا وكلمة مرور، وأكمل الحقول المطلوبة ثم وافق على الشروط.', backendMissing: 'لم يتم ربط قاعدة بيانات العملاء بعد.', saveError: 'تعذر إكمال العملية. تحقق من البيانات وحاول مجددًا.', thanks: 'أهلًا بك', signedOut: 'تم تسجيل الخروج. يمكنك الدخول بحساب آخر.', accountAccess: 'تسجيل الدخول / إنشاء حساب' },
  en: { title: 'Create your account', message: 'Keep your orders and membership safe. Create an account with your email or sign in.', name: 'Your name', email: 'Email address', phone: 'Phone number (optional)', password: 'Password', create: 'Create account', signIn: 'Sign in', useAnother: 'Use another account', createMode: 'Create a new account', signInMode: 'I already have an account', confirmation: 'We sent a verification link to your email. Open it on this phone to finish creating your account.', consent: 'I agree to store my details to manage my orders and membership.', privacyLink: 'Read the privacy policy', privacyTitle: 'Privacy information', privacyBody: 'We use your name and contact details to manage orders and contact you, and store them in the Supabase database. You can contact the restaurant to request removal of your contact details; anonymized financial records may be retained. The app does not take payments; orders and memberships are paid for at the shop.', fullPolicy: 'Read the full privacy policy online', save: 'Continue', skip: 'Not now', error: 'Enter a valid email and password, complete required fields, and accept the consent.', backendMissing: 'The customer database is not connected yet.', saveError: 'Could not complete the action. Check your details and try again.', thanks: 'Welcome', signedOut: 'You signed out. You can now use another account.', accountAccess: 'Sign in / create account' },
};

const customerAuthCopy = {
  tr: { forgot: 'Şifremi unuttum', resendConfirmation: 'Doğrulama e-postasını yeniden gönder', confirmationResent: 'Yeni doğrulama bağlantısı gönderildiyse e-postanı kontrol et.', resetSent: 'Kayıtlıysa bu e-posta adresine parola sıfırlama bağlantısı gönderildi.', resetTitle: 'Yeni şifre belirle', resetHint: 'Yeni şifren en az 6 karakter olmalı.', updatePassword: 'Şifreyi güncelle', passwordUpdated: 'Şifren güncellendi. Artık giriş yapabilirsin.', emailRequired: 'Önce e-posta adresini gir.', cancel: 'Girişe dön' },
  ar: { forgot: 'نسيت كلمة المرور؟', resendConfirmation: 'إعادة إرسال رسالة التأكيد', confirmationResent: 'إذا كان الحساب بحاجة إلى تأكيد، فتحقق من بريدك بحثًا عن الرابط الجديد.', resetSent: 'إذا كان لهذا البريد حساب، فقد أرسلنا إليه رابط إعادة تعيين كلمة المرور.', resetTitle: 'تعيين كلمة مرور جديدة', resetHint: 'يجب أن تتكون كلمة المرور الجديدة من 6 أحرف على الأقل.', updatePassword: 'تحديث كلمة المرور', passwordUpdated: 'تم تحديث كلمة المرور. يمكنك تسجيل الدخول الآن.', emailRequired: 'أدخل بريدك الإلكتروني أولًا.', cancel: 'العودة لتسجيل الدخول' },
  en: { forgot: 'Forgot password?', resendConfirmation: 'Resend confirmation email', confirmationResent: 'If this account needs confirmation, check your email for a new link.', resetSent: 'If an account exists for this email, we sent a password reset link.', resetTitle: 'Set a new password', resetHint: 'Your new password must be at least 6 characters.', updatePassword: 'Update password', passwordUpdated: 'Password updated. You can now sign in.', emailRequired: 'Enter your email address first.', cancel: 'Back to sign in' },
} as const;

const profileWords = {
  tr: { title: 'Profilim', edit: 'Profil bilgileri', photo: 'Fotoğrafı değiştir', name: 'Ad soyad', email: 'E-posta', changeEmail: 'E-postayı değiştir', emailSent: 'Onay bağlantısını yeni e-posta adresinize gönderdik.', phone: 'Telefon', save: 'Profili kaydet', password: 'Şifreyi değiştir', newPassword: 'Yeni şifre', updatePassword: 'Şifreyi güncelle', switchAccount: 'Hesap değiştir', signOut: 'Çıkış yap', saved: 'Profil güncellendi.', passwordSaved: 'Şifre güncellendi.', error: 'Değişiklik kaydedilemedi. Tekrar deneyin.', photoError: 'Fotoğraf yüklenemedi. En fazla 5 MB boyutunda desteklenen bir fotoğraf seçin.', cancel: 'Kapat' },
  ar: { title: 'ملفي الشخصي', edit: 'بيانات الملف الشخصي', photo: 'تغيير الصورة', name: 'الاسم الكامل', email: 'البريد الإلكتروني', changeEmail: 'تغيير البريد الإلكتروني', emailSent: 'أرسلنا رابط التأكيد إلى عنوان البريد الجديد.', phone: 'رقم الهاتف', save: 'حفظ الملف الشخصي', password: 'تغيير كلمة المرور', newPassword: 'كلمة المرور الجديدة', updatePassword: 'تحديث كلمة المرور', switchAccount: 'تبديل الحساب', signOut: 'تسجيل الخروج', saved: 'تم تحديث الملف الشخصي.', passwordSaved: 'تم تحديث كلمة المرور.', error: 'تعذر حفظ التغييرات. حاول مجددًا.', photoError: 'تعذر رفع الصورة. اختر صورة مدعومة بحجم لا يتجاوز 5 MB.', cancel: 'إغلاق' },
  en: { title: 'My profile', edit: 'Profile details', photo: 'Change photo', name: 'Full name', email: 'Email address', changeEmail: 'Change email address', emailSent: 'We sent a confirmation link to the new email address.', phone: 'Phone number', save: 'Save profile', password: 'Change password', newPassword: 'New password', updatePassword: 'Update password', switchAccount: 'Switch account', signOut: 'Log out', saved: 'Profile updated.', passwordSaved: 'Password updated.', error: 'Could not save your changes. Try again.', photoError: 'Could not upload photo. Choose a supported image under 5 MB.', cancel: 'Close' },
} as const;

const nutritionCopy = {
  tr: { title: 'Besin değerleri', basisMissing: 'Porsiyon bilgisi belirtilmedi', basisLabel: 'Yaklaşık değerler, {basis} başına', estimateNote: 'Tahmini değerlerdir; tarif ve porsiyon ağırlığına göre değişebilir.', missing: 'Henüz girilmedi', close: 'Kapat' },
  ar: { title: 'المعلومات الغذائية', basisMissing: 'حجم الحصة غير محدد', basisLabel: 'قيم تقديرية لكل {basis}', estimateNote: 'هذه قيم تقريبية وقد تختلف حسب الوصفة والوزن الفعلي للحصة.', missing: 'لم تُضف بعد', close: 'إغلاق' },
  en: { title: 'Nutrition facts', basisMissing: 'Serving basis not specified', basisLabel: 'Estimated values per {basis}', estimateNote: 'Approximate values; actual nutrition varies by recipe and portion size.', missing: 'Not entered yet', close: 'Close' },
} as const;

const photoComingCopy = { tr: 'Fotoğraf yakında', ar: 'الصورة قريبًا', en: 'Photo coming soon' } as const;

const orderHistoryCopy = {
  tr: { title: 'Sipariş geçmişim', empty: 'Henüz sipariş yok.', loading: 'Siparişler yükleniyor…', error: 'Sipariş geçmişi yüklenemedi. Yenilemek için aşağı çekin.', invoice: 'Fatura', cash: 'Nakit', subscription: 'Üyelik Coins', payment: 'Ödeme', paid: 'Ödendi', pending: 'Ödeme bekliyor', status: 'Sipariş durumu', handledBy: 'Siparişi takip eden', coins: 'Harcanan Coins', subtotal: 'Ürün toplamı' },
  ar: { title: 'سجل طلباتي', empty: 'لا توجد طلبات بعد.', loading: 'جارٍ تحميل الطلبات…', error: 'تعذر تحميل سجل الطلبات. اسحب للأسفل للتحديث.', invoice: 'الفاتورة', cash: 'نقدًا', subscription: 'Coins الاشتراك', payment: 'الدفع', paid: 'مدفوع', pending: 'بانتظار الدفع', status: 'حالة الطلب', handledBy: 'الموظف الذي تابع الطلب', coins: 'Coins المخصومة', subtotal: 'إجمالي المنتجات' },
  en: { title: 'My order history', empty: 'No orders yet.', loading: 'Loading orders…', error: 'Order history could not be loaded. Pull down to refresh.', invoice: 'Invoice', cash: 'Cash', subscription: 'Membership Coins', payment: 'Payment', paid: 'Paid', pending: 'Payment pending', status: 'Order status', handledBy: 'Staff handling the order', coins: 'Coins spent', subtotal: 'Subtotal' },
} as const;

const generalCopy = {
  en: { general: 'General', help: 'Help center', partner: 'Become a partner', terms: 'Terms & policies', helpBody: 'Need help with an order or your account? Contact the restaurant on WhatsApp.', partnerBody: 'Interested in partnering with us? Send the restaurant a message on WhatsApp.', termsBody: 'Orders are collected and paid for at the shop. Memberships start after the shop confirms payment. Read our privacy policy for information about your data.', helpMessage: 'Hello, I need help with the app.', partnerMessage: 'Hello, I would like to discuss a partnership.' },
  ar: { general: 'عام', help: 'مركز المساعدة', partner: 'كن شريكًا', terms: 'الشروط والسياسات', helpBody: 'تحتاج مساعدة في طلب أو حسابك؟ تواصل مع المطعم عبر واتساب.', partnerBody: 'مهتم بالشراكة معنا؟ أرسل رسالة للمطعم عبر واتساب.', termsBody: 'تُستلم الطلبات وتُدفع قيمتها في المحل. تبدأ العضوية بعد تأكيد الدفع من المحل. اقرأ سياسة الخصوصية لمعرفة كيفية التعامل مع بياناتك.', helpMessage: 'مرحبًا، أحتاج مساعدة في التطبيق.', partnerMessage: 'مرحبًا، أود مناقشة فرصة شراكة.' },
  tr: { general: 'Genel', help: 'Yardım merkezi', partner: 'İş ortağı olun', terms: 'Şartlar ve politikalar', helpBody: 'Siparişiniz veya hesabınız için yardıma mı ihtiyacınız var? WhatsApp üzerinden bize ulaşın.', partnerBody: 'İş ortaklığıyla ilgileniyor musunuz? WhatsApp üzerinden bize yazın.', termsBody: 'Siparişler mağazadan alınır ve mağazada ödenir. Üyelikler ödeme onayından sonra başlar. Verileriniz için gizlilik politikasını okuyun.', helpMessage: 'Merhaba, uygulama hakkında yardıma ihtiyacım var.', partnerMessage: 'Merhaba, iş ortaklığı hakkında görüşmek istiyorum.' },
} as const;

const customerPageCopy = {
  tr: { home: 'Ana sayfa', menu: 'Menü', cart: 'Sepetim', history: 'Sipariş geçmişim', backToProfile: 'Hesaba dön', membership: 'Üyeliğim', profile: 'Hesabım', account: 'Hesap', settings: 'Ayarlar', actions: 'Hesap işlemleri', signIn: 'Giriş yap', signInHint: 'Siparişlerinizi görmek için giriş yapın.', cartEmpty: 'Sepetiniz boş.', clearCart: 'Sepeti iptal et', confirmClear: 'Sepeti boşaltmak istediğinize emin misiniz?', confirm: 'Evet, boşalt', keepCart: 'Alışverişe devam et', profileHint: 'Profilinizi, siparişlerinizi ve üyeliğinizi buradan yönetin.', menuShortcut: 'Ürünlere göz atın', memberShortcut: 'Paketinizi ve Coins bakiyenizi görün.' },
  ar: { home: 'الرئيسية', menu: 'القائمة', cart: 'سلتي', history: 'سجل طلباتي', backToProfile: 'العودة إلى الملف الشخصي', membership: 'اشتراكي', profile: 'حسابي', account: 'الحساب', settings: 'الإعدادات', actions: 'إجراءات الحساب', signIn: 'تسجيل الدخول', signInHint: 'سجّل الدخول لعرض طلباتك.', cartEmpty: 'سلتك فارغة.', clearCart: 'إلغاء السلة', confirmClear: 'هل تريد إزالة جميع المنتجات من السلة؟', confirm: 'نعم، أفرغها', keepCart: 'متابعة التسوق', profileHint: 'أدر ملفك وطلباتك واشتراكك من هنا.', menuShortcut: 'تصفّح المنتجات', memberShortcut: 'اطّلع على باقتك ورصيد Coins.' },
  en: { home: 'Home', menu: 'Menu', cart: 'My cart', history: 'Order history', backToProfile: 'Back to profile', membership: 'Membership', profile: 'My account', account: 'Account', settings: 'Settings', actions: 'Account actions', signIn: 'Sign in', signInHint: 'Sign in to view your orders.', cartEmpty: 'Your cart is empty.', clearCart: 'Cancel cart', confirmClear: 'Remove all items from your cart?', confirm: 'Yes, clear it', keepCart: 'Keep shopping', profileHint: 'Manage your profile, orders, and membership here.', menuShortcut: 'Browse products', memberShortcut: 'View your plan and Coins balance.' },
} as const;

const membershipActionCopy = {
  tr: { change: 'Paketi değiştir', cancel: 'Üyeliği iptal et', choose: 'Yeni paketi seçin', sendChange: 'Değişiklik isteği gönder', sendCancel: 'İptal isteği gönder', changeNote: 'Yeni paket, mağaza ödemeyi ve değişikliği onayladıktan sonra başlatılır. O zamana kadar mevcut üyeliğiniz devam eder.', cancelNote: 'İptal isteği mağazaya WhatsApp üzerinden iletilir. Mağaza onaylayana kadar üyeliğiniz ve Coins bakiyeniz aktif kalır.', keep: 'Vazgeç', samePlan: 'Zaten bu pakettesiniz.', contactError: 'WhatsApp açılamadı. Lütfen mağazayla telefonla iletişime geçin.' },
  ar: { change: 'تغيير الباقة', cancel: 'طلب إلغاء الاشتراك', choose: 'اختر الباقة الجديدة', sendChange: 'إرسال طلب التغيير', sendCancel: 'إرسال طلب الإلغاء', changeNote: 'تبدأ الباقة الجديدة بعد أن يؤكد المحل الدفع والتغيير. يبقى اشتراكك الحالي فعالًا إلى ذلك الوقت.', cancelNote: 'سنرسل طلب الإلغاء إلى المحل عبر WhatsApp. يبقى اشتراكك ورصيد Coins فعالين حتى يؤكد المحل الإلغاء.', keep: 'الاحتفاظ بالاشتراك', samePlan: 'أنت مشترك بهذه الباقة بالفعل.', contactError: 'تعذّر فتح WhatsApp. يرجى التواصل مع المحل هاتفيًا.' },
  en: { change: 'Change plan', cancel: 'Request cancellation', choose: 'Choose a new plan', sendChange: 'Send change request', sendCancel: 'Send cancellation request', changeNote: 'The new plan starts after the shop confirms payment and the change. Your current membership stays active until then.', cancelNote: 'Your cancellation request will be sent to the shop in WhatsApp. Your membership and Coins remain active until the shop confirms it.', keep: 'Keep membership', samePlan: 'You already have this plan.', contactError: 'Could not open WhatsApp. Please contact the shop by phone.' },
} as const;

const SHOP_WHATSAPP = '905391299954';

const coinCopy = {
  tr: { remaining: 'Kalan Coins', today: 'Bugün kullanılabilir', packageCoins: 'paket Coins', dailyHistory: 'Günlük Coins geçmişi', noHistory: 'Henüz abonelikten alışveriş yok.', historyError: 'Geçmiş yüklenemedi.', retry: 'Yenile', spent: 'Harcanan Coins', invoice: 'Fatura', dayTotal: 'Gün toplamı', items: 'Ürünler' },
  ar: { remaining: 'الـCoins المتبقية', today: 'المتاح اليوم', packageCoins: 'Coins في الباقة', dailyHistory: 'سجل Coins اليومي', noHistory: 'لا توجد مشتريات من الاشتراك بعد.', historyError: 'تعذر تحميل السجل.', retry: 'تحديث', spent: 'Coins المخصومة', invoice: 'الفاتورة', dayTotal: 'إجمالي اليوم', items: 'المنتجات' },
  en: { remaining: 'Coins remaining', today: 'Available today', packageCoins: 'package Coins', dailyHistory: 'Daily Coins history', noHistory: 'No subscription purchases yet.', historyError: 'History could not be loaded.', retry: 'Refresh', spent: 'Coins spent', invoice: 'Invoice', dayTotal: 'Day total', items: 'Items' },
} as const;

const membershipInfoCopy = {
  tr: { intro: 'Üyelik isteğe bağlıdır. Ürünleri üyelik bakiyesiyle aldığınızda ürün fiyatı kadar Coins düşer. Günlük en fazla 3 ürün; kullanılmayan günlük hak gün sonunda sona erer.', coins: 'Coins' },
  ar: { intro: 'الاشتراك اختياري. عند شراء المنتجات من الباقة يُخصم سعرها بالـCoins. الحد اليومي 3 منتجات؛ وينتهي رصيد اليوم غير المستخدم في نهايته.', coins: 'Coins' },
  en: { intro: 'Membership is optional. Products bought from the package deduct their price in Coins. Up to 3 products per day; unused daily credit expires at day end.', coins: 'Coins' },
} as const;

const orderMethodCopy = {
  tr: { title: 'Sipariş yöntemi', subscription: 'Coins kullan', cash: 'Nakit öde · Coins kullanma', chooseError: 'Lütfen ödeme yöntemini seçin.', cashDescription: 'Bu siparişte Coins kullanılmaz; tutarın tamamı mağazada ödenir.', coinsAvailable: 'Bugün kullanılabilir Coins', productsRemaining: 'ürün hakkı kaldı', coinsEmpty: 'Bugünkü Coins bakiyeniz veya ürün hakkınız bitti. Bu sipariş nakit ödenmelidir.', coinsToUse: 'Bu siparişte kullanılacak Coins', cashRemainder: 'Mağazada nakit ödenecek kalan', cashSelectedNote: 'Bu sipariş için Coins düşülmeyecek.', membershipExpired: 'Üyeliğiniz artık aktif değil. Siparişi mağazada ödeyerek verebilirsiniz.', activePlanExists: 'Zaten aktif bir üyeliğiniz var. Yeni plan satın almak yerine mevcut üyeliğinizle sipariş verin.' },
  ar: { title: 'اختر طريقة الدفع', subscription: 'استخدم Coins الاشتراك', cash: 'ادفع نقدًا · دون استخدام Coins', chooseError: 'اختر طريقة الدفع قبل إرسال الطلب.', cashDescription: 'لن يُخصم شيء من رصيد الاشتراك؛ تُدفع قيمة الطلب كاملة في المحل.', coinsAvailable: 'Coins المتاحة اليوم', productsRemaining: 'منتجات متبقية ضمن الحد اليومي', coinsEmpty: 'انتهى رصيد Coins اليوم أو وصلت إلى حد المنتجات اليومي. يجب دفع هذا الطلب نقدًا.', coinsToUse: 'Coins التي ستُخصم لهذا الطلب', cashRemainder: 'المبلغ المتبقي للدفع نقدًا في المحل', cashSelectedNote: 'لن يُخصم Coins لهذا الطلب.', membershipExpired: 'انتهى الاشتراك أو لم يعد فعالًا. اختر الطلب النقدي.', activePlanExists: 'لديك اشتراك فعّال بالفعل. استخدمه للطلب بدلًا من شراء اشتراك جديد.' },
  en: { title: 'Choose a payment method', subscription: 'Use membership Coins', cash: 'Pay cash · do not use Coins', chooseError: 'Choose a payment method before placing your order.', cashDescription: 'No membership credit will be used; pay the full order total at the shop.', coinsAvailable: 'Coins available today', productsRemaining: 'daily product slots left', coinsEmpty: 'Today’s Coins or product allowance is used up. This order must be paid in cash.', coinsToUse: 'Coins to deduct for this order', cashRemainder: 'Remaining amount to pay in cash at the shop', cashSelectedNote: 'No Coins will be deducted for this order.', membershipExpired: 'Your membership is no longer active. Choose the cash option.', activePlanExists: 'You already have an active membership. Place an order with it instead of buying another plan.' },
} as const;

export default function App() {
  return <SafeAreaProvider><LaunchSplashGate><AppContent /></LaunchSplashGate></SafeAreaProvider>;
}

function AppContent() {
  const { width: windowWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const mainScrollRef = useRef<ScrollViewInstance>(null);
  const [activeTab, setActiveTab] = useState<CustomerTab>('home');
  const [nutritionProduct, setNutritionProduct] = useState<MenuProduct | null>(null);
  const [menuSearch, setMenuSearch] = useState('');
  const [shopService, setShopService] = useState<ShopService | null>(null);
  const [clock, setClock] = useState(() => new Date());
  const [lang, setLang] = useState<Lang>('tr');
  const [onboardingVisible, setOnboardingVisible] = useState(false);
  const [welcomeLanguageVisible, setWelcomeLanguageVisible] = useState(false);
  useEffect(() => {
    let active = true;
    void Promise.all([readOnboardingSeen(), Linking.getInitialURL().catch(() => null), readGuideLanguage()]).then(([seen, url, savedLanguage]) => {
      // Authentication callbacks must remain available immediately.
      const authCallback = !!url && /auth\/callback|[?&#](?:code|access_token|error)=/i.test(url);
      if (active && savedLanguage) setLang(savedLanguage);
      if (active && !seen && !authCallback) setWelcomeLanguageVisible(true);
    });
    return () => { active = false; };
  }, []);
  const closeOnboarding = () => {
    setOnboardingVisible(false);
    void markOnboardingSeen();
  };
  const changeLanguage = (language: Lang) => {
    setLang(language);
    void saveGuideLanguage(language);
  };
  const startWelcomeGuide = (language: Lang) => {
    changeLanguage(language);
    setWelcomeLanguageVisible(false);
    setOnboardingVisible(true);
  };
  const [products, setProducts] = useState<MenuProduct[]>([]);
  const [membershipPlans, setMembershipPlans] = useState<MembershipPlan[]>([]);
  const [menuStatus, setMenuStatus] = useState<'loading' | 'ready' | 'error' | 'empty'>('loading');
  const [cart, setCart] = useState<Record<string, number>>({});
  const [cartClearConfirm, setCartClearConfirm] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<'weekly' | 'monthly' | null>(null);
  const [showPlans, setShowPlans] = useState(false);
  const [membershipAction, setMembershipAction] = useState<'change' | 'cancel' | null>(null);
  const [membershipActionError, setMembershipActionError] = useState('');
  const [checkout, setCheckout] = useState(false);
  const [customerPrompt, setCustomerPrompt] = useState(false);
  const [generalPage, setGeneralPage] = useState<'help' | 'partner' | 'terms' | null>(null);
  const [generalError, setGeneralError] = useState('');
  const [profileVisible, setProfileVisible] = useState(false);
  const [profilePasswordVisible, setProfilePasswordVisible] = useState(false);
  const [deleteVisible, setDeleteVisible] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [canDeleteAccount, setCanDeleteAccount] = useState(false);
  const [profileName, setProfileName] = useState('');
  const [profileEmail, setProfileEmail] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [profilePassword, setProfilePassword] = useState('');
  const [profileError, setProfileError] = useState('');
  const [profileMessage, setProfileMessage] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingProfilePassword, setSavingProfilePassword] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerPassword, setCustomerPassword] = useState('');
  const [customerAccountMode, setCustomerAccountMode] = useState<'signup' | 'signin'>('signup');
  const [customerProfileSetup, setCustomerProfileSetup] = useState(false);
  const [customerPasswordMode, setCustomerPasswordMode] = useState<'normal' | 'update'>('normal');
  const [accountMessage, setAccountMessage] = useState('');
  const [customerConsent, setCustomerConsent] = useState(false);
  const [customerError, setCustomerError] = useState('');
  const [resendConfirmationAvailable, setResendConfirmationAvailable] = useState(false);
  const [savingCustomer, setSavingCustomer] = useState(false);
  const [customerProfile, setCustomerProfile] = useState<CustomerAccountProfile | null>(null);
  const [reportVisible, setReportVisible] = useState(false);
  const displayAvatarUrl = useCustomerAvatarUrl(customerProfile?.avatarUrl, customerProfile);
  const [customerPushToken, setCustomerPushToken] = useState<string | null>(null);
  const [customerMembership, setCustomerMembership] = useState<CustomerMembership | null>(null);
  const [membershipLookupError, setMembershipLookupError] = useState(false);
  const [coinHistory, setCoinHistory] = useState<MembershipCoinOrder[]>([]);
  const [coinHistoryStatus, setCoinHistoryStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [customerOrders, setCustomerOrders] = useState<CustomerOrderHistoryItem[]>([]);
  const [customerOrdersStatus, setCustomerOrdersStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [pendingCheckout, setPendingCheckout] = useState(false);
  const [orderSending, setOrderSending] = useState(false);
  const [orderError, setOrderError] = useState('');
  const [orderId, setOrderId] = useState<string | null>(null);
  const [orderDueAtShop, setOrderDueAtShop] = useState(0);
  const [memberOrderMethod, setMemberOrderMethod] = useState<'subscription' | 'cash' | null>(null);
  const [shopAdminVisible, setShopAdminVisible] = useState(false);
  const [shopAdminPasswordSetup, setShopAdminPasswordSetup] = useState(false);
  const [isShopOwner, setIsShopOwner] = useState(false);
  const shopOwnerCheck = useRef(0);
  const shopSessionUser = useRef<string | null>(null);
  const isRtl = lang === 'ar';
  const t = words[lang];
  const c = customerWords[lang];
  const authText = customerAuthCopy[lang];
  const profileText = profileWords[lang];
  useEffect(() => {
    // Reset after the new tab has rendered so the previous scroll position
    // cannot carry over to a short or still-loading screen.
    mainScrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [activeTab]);
  useEffect(() => {
    if (profileMessage !== profileText.saved) return;
    const timer = setTimeout(() => setProfileMessage(''), 2000);
    return () => clearTimeout(timer);
  }, [profileMessage, profileText.saved]);
  const orderMethodText = orderMethodCopy[lang];
  const coinText = coinCopy[lang];
  const membershipInfo = membershipInfoCopy[lang];
  useEffect(() => {
    let active = true;
    setCanDeleteAccount(false);
    if (customerProfile && customerSupabase) {
      void (async () => {
        try {
          const { data, error } = await customerSupabase.rpc('can_delete_customer_account');
          if (active) setCanDeleteAccount(!error && data === true);
        } catch { if (active) setCanDeleteAccount(false); }
      })();
    }
    return () => { active = false; };
  }, [customerProfile?.id]);
  const loadProducts = useCallback(async (silent = false) => {
    if (!silent) setMenuStatus('loading');
    try {
      const rows = await fetchMenuProducts();
      setProducts(rows);
      setMenuStatus(rows.length ? 'ready' : 'empty');
    } catch {
      setMenuStatus((current) => silent && current === 'ready' ? 'ready' : 'error');
    }
  }, []);
  const loadCoinHistory = useCallback(async (customerId: string) => {
    setCoinHistoryStatus('loading');
    try {
      setCoinHistory(await fetchCustomerCoinHistory(customerId));
      setCoinHistoryStatus('ready');
    } catch {
      setCoinHistoryStatus('error');
    }
  }, []);
  const loadCustomerOrders = useCallback(async () => {
    setCustomerOrdersStatus('loading');
    try {
      setCustomerOrders(await fetchCustomerOrderHistory());
      setCustomerOrdersStatus('ready');
    } catch {
      setCustomerOrdersStatus('error');
    }
  }, []);
  const refreshApp = useCallback(async () => {
    setRefreshing(true);
    await Promise.allSettled([
      fetchMembershipPlans().then(setMembershipPlans).catch(() => {}),
      loadProducts(true),
      customerProfile ? fetchCustomerMembership(customerProfile.id).then((membership) => { setCustomerMembership(membership); setMembershipLookupError(false); }).catch(() => setMembershipLookupError(true)) : Promise.resolve(),
      customerProfile ? loadCoinHistory(customerProfile.id) : Promise.resolve(),
      customerProfile ? loadCustomerOrders() : Promise.resolve(),
    ]);
    setRefreshing(false);
  }, [customerProfile, loadCoinHistory, loadCustomerOrders, loadProducts]);
  useEffect(() => {
    if (!customerProfile) {
      setCustomerOrders([]);
      setCustomerOrdersStatus('idle');
      return;
    }
    void loadCustomerOrders();
  }, [customerProfile?.id, loadCustomerOrders]);
  const customerPull = usePullToRefresh({ enabled: Platform.OS === 'web', refreshing, onRefresh: refreshApp });
  const finishCustomerLogin = useCallback(async (profile: CustomerAccountProfile) => {
    setCustomerProfile(profile);
    setCustomerName(profile.name);
    setCustomerEmail(profile.email);
    setCustomerPhone(profile.phone);
    setProfileName(profile.name);
    setProfileEmail(profile.email);
    setProfilePhone(profile.phone);
    setCustomerPassword('');
    setCustomerPrompt(false);
    setAccountMessage('');
    void loadCoinHistory(profile.id);
    try {
      const membership = await fetchCustomerMembership(profile.id);
      setCustomerMembership(membership);
      setMembershipLookupError(false);
    } catch { setMembershipLookupError(true); }
    try { setCustomerPushToken(await registerCustomerPushDevice(lang)); } catch { /* push is optional; account access still works */ }
    if (pendingCheckout) {
      setMemberOrderMethod(null);
      setCheckout(true);
      setPendingCheckout(false);
    }
  }, [lang, loadCoinHistory, pendingCheckout]);

  useEffect(() => {
    const client = customerSupabase;
    if (!client) return;
    let active = true;
    const checkRole = (userId: string | null) => {
      const generation = ++shopOwnerCheck.current;
      if (shopSessionUser.current !== userId) {
        shopSessionUser.current = userId;
        setIsShopOwner(false);
        setShopAdminVisible(false);
      }
      if (!userId) return;
      // Supabase auth callbacks must return before making another client request.
      setTimeout(() => {
        if (!active || generation !== shopOwnerCheck.current) return;
        void fetchShopAdminRole().then(() => {
          if (active && generation === shopOwnerCheck.current) setIsShopOwner(true);
        }).catch(() => {
          if (active && generation === shopOwnerCheck.current) {
            setIsShopOwner(false);
            setShopAdminVisible(false);
          }
        });
      }, 0);
    };
    const { data } = client.auth.onAuthStateChange((_event, session) => checkRole(session?.user.id ?? null));
    const timer = setInterval(() => checkRole(shopSessionUser.current), 30000);
    return () => { active = false; clearInterval(timer); data.subscription.unsubscribe(); };
  }, []);

  const openShopManagement = async () => {
    const generation = shopOwnerCheck.current;
    try {
      await fetchShopAdminRole();
      if (generation === shopOwnerCheck.current && shopSessionUser.current) setShopAdminVisible(true);
    } catch {
      setIsShopOwner(false);
      setShopAdminVisible(false);
    }
  };

  useEffect(() => {
    const client = customerSupabase;
    if (!client) return;
    let alive = true;
    const restoreSession = async () => {
      const { data } = await client.auth.getSession();
      if (!alive || !data.session) return;
      try { await finishCustomerLogin(await fetchCustomerAccountProfile()); } catch { /* a missing profile can be completed during account setup */ }
    };
    void restoreSession();
    const { data: authListener } = client.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY' && alive) {
        setCustomerAccountMode('signin');
        setCustomerPasswordMode('update');
        setCustomerPrompt(true);
        setCustomerError('');
        setAccountMessage(authText.resetHint);
      }
      if (event === 'SIGNED_OUT' && alive) {
        setCustomerProfile(null);
        setCustomerMembership(null);
        setCoinHistory([]);
        setCoinHistoryStatus('idle');
      }
    });
    const handledAuthUrls = new Set<string>();
    const handleAuthUrl = async (url: string) => {
      if (!url.includes('auth/callback') && !url.includes('code=') && !url.includes('access_token=')) return;
      if (handledAuthUrls.has(url)) return;
      handledAuthUrls.add(url);
      let isStaffPasswordFlow = false;
      try {
        const flow = getCallbackFlow(url);
        isStaffPasswordFlow = flow === 'staff-invite' || flow === 'staff-password-recovery';
      } catch { /* malformed callback is reported below */ }
      if (isStaffPasswordFlow) {
        try {
          await finishShopAdminAuthCallback(url);
          await fetchShopAdminRole();
          if (alive) { setIsShopOwner(true); setShopAdminPasswordSetup(true); setShopAdminVisible(true); }
        } catch {
          if (alive) { setShopAdminPasswordSetup(false); setShopAdminVisible(false); }
        } finally {
          if (Platform.OS === 'web' && typeof window !== 'undefined') {
            window.history.replaceState({}, document.title, window.location.pathname);
          }
        }
        return;
      }
      let isPasswordRecovery = false;
      try { isPasswordRecovery = getCallbackFlow(url) === 'password-recovery'; } catch { /* malformed callback is reported below */ }
      try {
        const { profile } = await finishCustomerAuthCallback(url);
        if (alive) {
          await finishCustomerLogin(profile);
          // Auth codes and tokens are one-time credentials. Remove them from the
          // browser address bar after exchanging them so refreshes cannot replay them.
          if (Platform.OS === 'web' && typeof window !== 'undefined') {
            window.history.replaceState({}, document.title, window.location.pathname);
          }
          if (isPasswordRecovery) {
            setCustomerAccountMode('signin');
            setCustomerPasswordMode('update');
            setCustomerPrompt(true);
            setCustomerError('');
            setAccountMessage(authText.resetHint);
          }
        }
      } catch (error) {
        const message = error instanceof Error ? error.message.toLowerCase() : '';
        if (alive) { setCustomerPrompt(true); setCustomerError(message.includes('expired') || message.includes('invalid') || message.includes('verifier')
          ? lang === 'ar' ? 'انتهت صلاحية رابط التأكيد أو استُخدم من قبل. اطلب رسالة جديدة ثم افتح أحدث رابط.'
            : lang === 'tr' ? 'Doğrulama bağlantısının süresi dolmuş veya bağlantı kullanılmış. Yeni bir e-posta isteyip en son bağlantıyı açın.'
              : 'This confirmation link expired or was already used. Request a new email and open the newest link.'
          : c.saveError); }
      }
    };
    const urlListener = Linking.addEventListener('url', ({ url }) => { void handleAuthUrl(url); });
    void Linking.getInitialURL().then((url) => { if (url) return handleAuthUrl(url); });
    return () => { alive = false; authListener.subscription.unsubscribe(); urlListener.remove(); };
  }, [finishCustomerLogin, c.saveError, authText.resetHint, lang]);
  useEffect(() => {
    const client = customerSupabase;
    if (!client || !customerProfile) return;
    const channel = client.channel(`customer-live-${customerProfile.id}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'memberships', filter: `customer_id=eq.${customerProfile.id}` }, () => {
        void fetchCustomerMembership(customerProfile.id).then(setCustomerMembership).catch(() => setMembershipLookupError(true));
        void loadCoinHistory(customerProfile.id);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders', filter: `customer_id=eq.${customerProfile.id}` }, () => { void loadCustomerOrders(); });
    channel.subscribe();
    return () => { void client.removeChannel(channel); };
  }, [customerProfile?.id, loadCoinHistory, loadCustomerOrders]);
  useEffect(() => { void loadProducts(); }, [loadProducts]);
  useEffect(() => {
    const refresh = () => { void fetchShopService().then(setShopService); setClock(new Date()); };
    refresh();
    const timer = setInterval(() => { refresh(); void loadProducts(true); }, 60000);
    return () => clearInterval(timer);
  }, [loadProducts]);
  const shopOpen = shopIsOpen(shopService?.weekly_hours, clock);
  const serviceText = serviceCopy[lang];
  const pickupClock = shopService?.pickup_minutes != null ? estimatedPickupTime(shopService.pickup_minutes, clock, lang) : null;
  const normalizeSearch = (value: string) => value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\u064b-\u065f]/g, '').replace(/ı/g, 'i').trim();
  const menuQuery = normalizeSearch(menuSearch);
  const filteredProducts = products.filter(p => !menuQuery || [p.tr, p.ar, p.en].some(name => normalizeSearch(name).includes(menuQuery)));
  const unavailableInCart = Object.keys(cart).some(id => !products.some(p => p.id === id && p.is_available));
  useEffect(() => { void fetchMembershipPlans().then(setMembershipPlans).catch(() => setMembershipPlans([])); }, []);
  const count = useMemo(() => Object.values(cart).reduce((a, b) => a + b, 0), [cart]);
  const subtotal = useMemo(() => Object.entries(cart).reduce((sum, [id, quantity]) => sum + (products.find((p) => p.id === id)?.price ?? 0) * quantity, 0), [cart, products]);
  const planPrice = selectedPlan ? membershipPlans.find((plan) => plan.id === selectedPlan)?.price ?? 0 : 0;
  const activeMembership = customerMembership?.status === 'active';
  const useMembershipCredit = activeMembership && memberOrderMethod === 'subscription' && count > 0 && !selectedPlan;
  const canUseMembershipCreditToday = Boolean(activeMembership && customerMembership
    && customerMembership.todayRemaining > 0 && customerMembership.todayProductsRemaining > 0);
  const estimatedShopDue = useMemo(() => {
    if (!useMembershipCredit || !customerMembership) return selectedPlan ? planPrice + subtotal : subtotal;
    let remainingTry = customerMembership.todayRemaining;
    let remainingProducts = customerMembership.todayProductsRemaining;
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
  }, [cart, customerMembership, planPrice, products, selectedPlan, subtotal, useMembershipCredit]);
  const membershipCoinsToUse = useMembershipCredit ? Math.max(0, subtotal - estimatedShopDue) : 0;
  const total = useMembershipCredit ? estimatedShopDue : selectedPlan ? planPrice + subtotal : subtotal;
  const coinHistoryGroups = useMemo(() => {
    const groups = new Map<string, { day: string; entries: MembershipCoinOrder[]; invoice: number; coins: number }>();
    for (const entry of coinHistory) {
      const current = groups.get(entry.service_day) ?? { day: entry.service_day, entries: [], invoice: 0, coins: 0 };
      current.entries.push(entry);
      current.invoice += entry.invoice_try;
      current.coins += entry.coins_spent;
      groups.set(entry.service_day, current);
    }
    return [...groups.values()];
  }, [coinHistory]);
  const label = (p: MenuProduct) => p[lang];
  const add = (id: string) => {
    if (!products.some(p => p.id === id && p.is_available)) return;
    setCart((old) => ({ ...old, [id]: (old[id] || 0) + 1 }));
  };
  const dismissCustomerPrompt = () => {
    setCustomerPrompt(false);
    setPendingCheckout(false);
  };
  const openCheckout = () => {
    if (unavailableInCart) return;
    if (customerProfile) {
      setOrderId(null);
      setOrderDueAtShop(0);
      setOrderError('');
      const hasCoinsToday = customerMembership?.status === 'active'
        && customerMembership.todayRemaining > 0
        && customerMembership.todayProductsRemaining > 0;
      setMemberOrderMethod(activeMembership && hasCoinsToday ? null : 'cash');
      setCheckout(true);
    }
    else {
      setPendingCheckout(true);
      setCustomerPrompt(true);
    }
  };
  const requestCustomerPasswordReset = async () => {
    const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail.trim());
    if (!validEmail) { setCustomerError(authText.emailRequired); return; }
    setCustomerError(''); setAccountMessage(''); setSavingCustomer(true);
    try { await sendCustomerPasswordReset(customerEmail); setAccountMessage(authText.resetSent); }
    catch (error) {
      const message = error instanceof Error ? error.message : '';
      const lower = message.toLowerCase();
      setCustomerError(lower.includes('email rate limit') || lower.includes('over_email_send_rate_limit') || lower.includes('rate limit exceeded')
        ? lang === 'ar' ? 'أرسلنا رسائل كثيرة مؤخرًا. انتظر قليلًا قبل المحاولة مجددًا؛ ولإزالة هذا الحد نحتاج إكمال إعداد SMTP مخصص.'
          : lang === 'tr' ? 'Kısa sürede çok fazla e-posta istendi. Tekrar denemeden önce bekleyin; sınırı kaldırmak için özel SMTP kurulumu tamamlanmalı.'
            : 'Too many emails were requested recently. Wait before trying again; custom SMTP must be configured to raise this limit.'
        : lower.includes('public_auth_redirect_required')
        ? lang === 'ar' ? 'رابط التطبيق الحالي محلي (localhost). افتح رابط Web العام من Expo ثم اطلب رسالة جديدة.'
          : lang === 'tr' ? 'Uygulama bağlantısı yerel (localhost). Expo Web bağlantısını açıp yeni bir e-posta iste.'
            : 'The current app link is local (localhost). Open the public Expo Web URL, then request a new email.'
        : message ? `${c.saveError} (${message.slice(0, 160)})` : c.saveError);
    } finally { setSavingCustomer(false); }
  };
  const requestCustomerConfirmation = async () => {
    const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail.trim());
    if (!validEmail) { setCustomerError(authText.emailRequired); return; }
    setCustomerError(''); setAccountMessage(''); setSavingCustomer(true);
    try { await resendCustomerConfirmation(customerEmail); setAccountMessage(authText.confirmationResent); }
    catch (error) {
      const message = error instanceof Error ? error.message.toLowerCase() : '';
      setCustomerError(message.includes('rate limit') || message.includes('over_email_send_rate_limit')
        ? lang === 'ar' ? 'وصلنا إلى حد إرسال الرسائل مؤقتًا. انتظر قليلًا ثم حاول مجددًا.' : lang === 'tr' ? 'E-posta gönderme sınırına ulaşıldı. Bir süre bekleyip tekrar deneyin.' : 'The email sending limit was reached. Wait a little, then try again.'
        : c.saveError);
    } finally { setSavingCustomer(false); }
  };
  const saveCustomerDetails = async () => {
    if (customerProfileSetup) {
      if (!customerName.trim() || !customerConsent) { setCustomerError(c.error); return; }
      setCustomerError(''); setSavingCustomer(true);
      try {
        const profile = await completeCustomerProfile(customerName, customerPhone);
        setCustomerProfileSetup(false);
        await finishCustomerLogin(profile);
      } catch { setCustomerError(c.saveError); }
      finally { setSavingCustomer(false); }
      return;
    }
    if (customerPasswordMode === 'update') {
      if (customerPassword.length < 6) { setCustomerError(authText.resetHint); return; }
      setCustomerError(''); setAccountMessage(''); setSavingCustomer(true);
      try {
        const profile = await updateCustomerPassword(customerPassword);
        setCustomerPasswordMode('normal'); setCustomerPassword('');
        await finishCustomerLogin(profile);
      } catch (error) {
        const message = error instanceof Error ? error.message : '';
        setCustomerError(message ? `${c.saveError} (${message.slice(0, 160)})` : c.saveError);
      } finally { setSavingCustomer(false); }
      return;
    }
    const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail.trim());
    if (!validEmail || customerPassword.length < 6
      || (customerAccountMode === 'signup' && (!customerName.trim() || !customerConsent))) {
      setCustomerError(c.error);
      return;
    }
    setCustomerError('');
    setAccountMessage('');
    setSavingCustomer(true);
    try {
      if (customerAccountMode === 'signup') {
        const result = await createCustomerAccount({ fullName: customerName, email: customerEmail, phone: customerPhone, password: customerPassword });
        if (result.confirmationRequired || !result.profile) {
          setAccountMessage(c.confirmation);
          setResendConfirmationAvailable(true);
          return;
        }
        await finishCustomerLogin(result.profile);
      } else {
        const result = await signInCustomerAccount(customerEmail, customerPassword);
        await finishCustomerLogin(result.profile);
      }
    } catch (error) {
      const message = error && typeof error === 'object' && 'message' in error ? String(error.message).toLowerCase() : '';
      if (message.includes('customer_profile_setup_required') || message.includes('customer_name_required') || message.includes('contact_consent_required')) {
        setCustomerProfileSetup(true); setCustomerConsent(false); setCustomerError(''); setAccountMessage(''); setCustomerPassword(''); return;
      }
      setResendConfirmationAvailable(message.includes('email not confirmed'));
      setCustomerError(message.includes('public_auth_redirect_required')
        ? lang === 'ar' ? 'رابط التطبيق الحالي محلي (localhost)، لذلك لن يعمل رابط التأكيد على الهاتف. افتح رابط Web العام من Expo ثم أنشئ الحساب مجددًا.'
          : lang === 'tr' ? 'Uygulama bağlantısı yerel (localhost), bu yüzden doğrulama bağlantısı telefonda açılmaz. Expo Web’in herkese açık bağlantısını açıp hesabı yeniden oluştur.'
            : 'The current app link is local (localhost), so the verification link will not work on your phone. Open the public Expo Web URL, then create the account again.'
        : message.includes('email rate limit') || message.includes('over_email_send_rate_limit') || message.includes('rate limit exceeded')
          ? lang === 'ar' ? 'تجاوزنا حد إرسال رسائل التأكيد. انتظر قليلًا قبل المحاولة مجددًا؛ ولإزالة هذا الحد نحتاج إكمال إعداد SMTP مخصص.'
            : lang === 'tr' ? 'Doğrulama e-postası gönderme sınırına ulaşıldı. Tekrar denemeden önce bekleyin; sınırı kaldırmak için özel SMTP kurulumu tamamlanmalı.'
              : 'The confirmation email sending limit was reached. Wait before trying again; custom SMTP must be configured to raise this limit.'
        : message.includes('supabase_not_configured') ? c.backendMissing
        : message.includes('ensure_customer_account_profile') || message.includes('pgrst202')
          ? lang === 'ar' ? 'إعداد قاعدة البيانات غير مكتمل. شغّل ترحيلة 202612090002_customer_accounts_realtime_push.sql في Supabase SQL Editor ثم أعد المحاولة.'
            : lang === 'tr' ? 'Veritabanı kurulumu tamamlanmamış. Supabase SQL Editor’da 202612090002_customer_accounts_realtime_push.sql geçişini çalıştırıp tekrar deneyin.'
              : 'Database setup is incomplete. Run 202612090002_customer_accounts_realtime_push.sql in the Supabase SQL Editor, then try again.'
          : message.includes('user already registered')
            ? lang === 'ar' ? 'هذا البريد مسجّل مسبقًا. اختر «لدي حساب بالفعل» وسجّل الدخول.'
              : lang === 'tr' ? 'Bu e-posta zaten kayıtlı. “Zaten hesabım var” seçeneğiyle giriş yapın.'
                : 'This email is already registered. Choose “I already have an account” and sign in.'
            : message.includes('customer_email_not_verified')
              ? lang === 'ar' ? 'تحقق من بريدك الإلكتروني عبر رابط التأكيد أولًا.'
                : lang === 'tr' ? 'Önce e-postanıza gönderilen doğrulama bağlantısını açın.'
                  : 'Open the email verification link first, then try again.'
              : message.includes('customer_email_already_linked')
                ? lang === 'ar' ? 'هذا البريد مرتبط بملف عميل آخر. سجّل الدخول بالحساب المرتبط به.'
                  : lang === 'tr' ? 'Bu e-posta başka bir müşteri profiline bağlı. Bağlı hesapla giriş yapın.'
                    : 'This email is already linked to another customer profile. Sign in with the linked account.'
                : message.includes('email not confirmed')
                  ? lang === 'ar' ? 'حسابك موجود لكن البريد غير مؤكد. افتح رسالة التأكيد ثم سجّل الدخول.'
                    : lang === 'tr' ? 'Hesabınız var ancak e-posta doğrulanmamış. Doğrulama e-postasını açıp giriş yapın.'
                      : 'Your account exists, but the email is not confirmed. Open the verification email, then sign in.'
                  : message.includes('invalid login credentials')
                    ? lang === 'ar' ? 'البريد الإلكتروني أو كلمة المرور غير صحيحة. يرجى المحاولة مرة أخرى.'
                      : lang === 'tr' ? 'E-posta veya şifre yanlış. Lütfen tekrar deneyin.'
                        : 'Email or password is incorrect. Please try again.'
                    : message ? `${c.saveError} (${message.slice(0, 180)})` : c.saveError);
    } finally {
      setSavingCustomer(false);
    }
  };
  const openCustomerProfile = () => {
    if (!customerProfile) return;
    setProfileName(customerProfile.name);
    setProfileEmail(customerProfile.email);
    setProfilePhone(customerProfile.phone);
    setProfilePassword('');
    setProfileError('');
    setProfileMessage('');
    setProfileVisible(true);
  };
  const openCustomerSignIn = () => {
    setCustomerAccountMode('signin');
    setCustomerPasswordMode('normal');
    setCustomerError('');
    setCustomerPrompt(true);
  };
  const selectCustomerTab = (tab: CustomerTab) => {
    if (tab !== activeTab) {
      setProfileMessage('');
      setProfileError('');
    }
    setActiveTab(tab);
    setShowPlans(false);
    setMembershipAction(null);
    setMembershipActionError('');
  };
  const sendMembershipRequest = async (kind: 'change' | 'cancel') => {
    if (!customerMembership || !customerProfile) return;
    const action = membershipActionCopy[lang];
    const currentPlan = customerMembership.planId === 'weekly' ? t.weekly : t.monthly;
    const selectedPlanLabel = selectedPlan === 'weekly' ? t.weekly : t.monthly;
    const identity = `${customerProfile.name} · ${customerProfile.email}`;
    const message = kind === 'cancel'
      ? lang === 'ar' ? `مرحبًا، أنا ${identity}. أطلب إلغاء اشتراكي ${currentPlan}. أرجو تأكيد الإلغاء.` : lang === 'tr' ? `Merhaba, ben ${identity}. ${currentPlan} üyeliğimin iptal edilmesini istiyorum. Lütfen iptali onaylayın.` : `Hello, I’m ${identity}. I would like to cancel my ${currentPlan} membership. Please confirm the cancellation.`
      : lang === 'ar' ? `مرحبًا، أنا ${identity}. أطلب تغيير اشتراكي من ${currentPlan} إلى ${selectedPlanLabel}. أرجو إخباري بطريقة الدفع وتأكيد التغيير.` : lang === 'tr' ? `Merhaba, ben ${identity}. Üyeliğimi ${currentPlan} paketinden ${selectedPlanLabel} paketine değiştirmek istiyorum. Ödeme ve onay hakkında bilgi verir misiniz?` : `Hello, I’m ${identity}. I would like to change my membership from ${currentPlan} to ${selectedPlanLabel}. Please tell me how to pay and confirm the change.`;
    try {
      await Linking.openURL(`https://wa.me/${SHOP_WHATSAPP}?text=${encodeURIComponent(message)}`);
      setMembershipAction(null);
    } catch {
      setMembershipActionError(action.contactError);
    }
  };
  const saveProfile = async () => {
    if (!profileName.trim()) { setProfileError(profileText.error); return; }
    setSavingProfile(true); setProfileError(''); setProfileMessage('');
    try {
      const profile = await saveCustomerAccountProfile({ name: profileName, phone: profilePhone, avatarUrl: customerProfile?.avatarUrl ?? null });
      setCustomerProfile(profile); setCustomerName(profile.name); setCustomerPhone(profile.phone);
      setProfileName(profile.name); setProfilePhone(profile.phone); setProfileMessage(profileText.saved);
    } catch { setProfileError(profileText.error); }
    finally { setSavingProfile(false); }
  };
  const changeProfilePhoto = async () => {
    if (!customerProfile || savingProfile) return;
    setProfileError(''); setProfileMessage('');
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) { setProfileError(profileText.photoError); return; }
      // The native editor lets customers move and zoom the photo before confirming.
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], shape: 'oval', quality: 0.8,
      });
      if (result.canceled || !result.assets[0]) return;
      setSavingProfile(true);
      const avatarUrl = await uploadCustomerAvatar(result.assets[0].uri, result.assets[0].mimeType);
      // Changing a photo must not save unrelated, unfinished profile edits.
      const profile = await saveCustomerAccountProfile({ name: customerProfile.name, phone: customerProfile.phone, avatarUrl });
      setCustomerProfile(profile); setCustomerName(profile.name); setCustomerPhone(profile.phone);
      setProfileMessage(profileText.saved);
    } catch {
      setProfileError(profileText.photoError);
    } finally { setSavingProfile(false); }
  };
  const saveProfilePassword = async () => {
    if (profilePassword.length < 6) { setProfileError(profileText.error); return; }
    setSavingProfilePassword(true); setProfileError(''); setProfileMessage('');
    try {
      const profile = await updateCustomerPassword(profilePassword);
      setCustomerProfile(profile); setProfilePassword(''); setProfileMessage(profileText.passwordSaved);
    } catch { setProfileError(profileText.error); }
    finally { setSavingProfilePassword(false); }
  };
  const changeProfileEmail = async () => {
    const email = profileEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email === customerProfile?.email.toLowerCase()) {
      setProfileError(profileText.error); return;
    }
    setSavingProfile(true); setProfileError(''); setProfileMessage('');
    try { await updateCustomerEmail(email); setProfileMessage(profileText.emailSent); }
    catch { setProfileError(profileText.error); }
    finally { setSavingProfile(false); }
  };
  const confirmDeleteCustomer = async () => {
    if (deletingAccount) return;
    setDeletingAccount(true);
    setDeleteError('');
    try {
      await deleteCustomerAccount();
      setDeleteVisible(false);
      setCustomerProfile(null);
      setCustomerMembership(null);
      setCustomerOrders([]);
      setCoinHistory([]);
      setCoinHistoryStatus('idle');
      setCustomerPushToken(null);
      setCustomerName('');
      setCustomerEmail('');
      setCustomerPhone('');
      setCustomerPassword('');
      setCustomerConsent(false);
      setAccountMessage('');
      setCheckout(false);
      setOrderId(null);
      setActiveTab('home');
    } catch (error) {
      setDeleteError(error instanceof Error && error.message === 'SHOP_OWNER_ACCOUNT_PROTECTED' ? deletionCopy[lang].protected : deletionCopy[lang].error);
    } finally { setDeletingAccount(false); }
  };
  const signOutCustomer = async (switchAccount = true) => {
    try {
      try { await unregisterCustomerPushDevice(customerPushToken); } catch { /* signing out must work even if push cleanup fails */ }
      await signOutCustomerAccount();
      setProfileVisible(false);
      setCustomerPushToken(null);
      setCustomerName('');
      setCustomerEmail('');
      setCustomerPhone('');
      setCustomerPassword('');
      setCustomerConsent(false);
      setCustomerMembership(null);
      setCoinHistory([]);
      setCoinHistoryStatus('idle');
      setCustomerPrompt(switchAccount);
      if (switchAccount) {
        setCustomerAccountMode('signin');
        setAccountMessage(c.signedOut);
      } else {
        setAccountMessage('');
      }
      setCheckout(false);
      setOrderId(null);
    } catch { setProfileError(profileText.error); }
  };
  const decrease = (id: string) => setCart((old) => {
    const next = { ...old };
    if (next[id] <= 1) delete next[id];
    else next[id] -= 1;
    return next;
  });
  const placeOrder = async () => {
    if (!customerProfile) return;
    if (count === 0 && !selectedPlan) {
      setOrderError(t.orderError);
      return;
    }
    if (activeMembership && count > 0 && !selectedPlan && memberOrderMethod === null) {
      setOrderError(orderMethodText.chooseError);
      return;
    }
    setOrderError('');
    setOrderSending(true);
    const requestedPlan = selectedPlan;
    try {
      const result = await submitCustomerOrder({
        customerId: customerProfile.id,
        fulfillment: 'pickup',
        planId: selectedPlan,
        borrowFuture: false,
        useMembershipCredit,
        items: Object.entries(cart).map(([productId, quantity]) => ({ productId, quantity })),
      });
      setOrderId(result.orderId);
      setOrderDueAtShop(result.amountDueAtShop);
      setCart({});
      setSelectedPlan(null);
      setShowPlans(false);
      if (requestedPlan || useMembershipCredit) {
        void fetchCustomerMembership(customerProfile.id)
          .then(setCustomerMembership)
          .catch(() => setMembershipLookupError(true));
      }
      if (useMembershipCredit) void loadCoinHistory(customerProfile.id);
      void loadCustomerOrders();
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      console.error('Order submission failed', error);
      if (message === 'PRODUCT_UNAVAILABLE') {
        setOrderError(serviceCopy[lang].unavailable);
        void loadProducts(true);
        return;
      }
      setOrderError(message === 'SUBSCRIPTION_CREDIT_EXCEEDED' ? t.subscriptionOverLimit : message === 'MEMBERSHIP_BALANCE_EXCEEDED' ? t.balanceOverLimit : message === 'ACTIVE_MEMBERSHIP_REQUIRED' ? orderMethodText.membershipExpired : message === 'ACTIVE_MEMBERSHIP_EXISTS' ? orderMethodText.activePlanExists : t.orderError);
    } finally {
      setOrderSending(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" />
      <ScrollView
        ref={mainScrollRef}
        style={Platform.OS === 'web' ? ({ overscrollBehaviorY: 'contain' } as any) : undefined}
        contentContainerStyle={styles.page}
        onScroll={customerPull.onScroll}
        onTouchStart={customerPull.onTouchStart}
        onTouchMove={customerPull.onTouchMove}
        onTouchEnd={customerPull.onTouchEnd}
        onTouchCancel={customerPull.onTouchCancel}
        scrollEventThrottle={16}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refreshApp()} tintColor="#d8b28e" colors={["#d8b28e"]} />}
      >
        {Platform.OS === 'web' && (customerPull.pullDistance > 0 || refreshing) ? <View style={[styles.pullIndicator, { height: refreshing ? 42 : Math.max(28, customerPull.pullDistance * 0.6) }]}><Text style={styles.pullIndicatorText}>{refreshing ? (lang === 'ar' ? 'جارٍ التحديث…' : lang === 'tr' ? 'Yenileniyor…' : 'Refreshing…') : customerPull.pullDistance >= 72 ? (lang === 'ar' ? 'أفلِت للتحديث' : lang === 'tr' ? 'Yenilemek için bırak' : 'Release to refresh') : (lang === 'ar' ? 'اسحب للتحديث' : lang === 'tr' ? 'Yenilemek için aşağı çek' : 'Pull down to refresh')}</Text></View> : null}
        <View style={styles.pageContent}>
        {activeTab === 'home' && <>
        <ImageBackground source={heroImage} resizeMode="cover" imageStyle={styles.heroImage} style={[styles.hero, styles.centeredSection, { height: windowWidth < 600 ? Math.max(280, Math.min(360, windowWidth * 0.9)) : 380 }]}>
          <View pointerEvents="none" style={styles.heroShade} />
          <View style={[styles.topline, isRtl && styles.rowRtl]}><Image source={require('./assets/restaurant-logo.png')} style={styles.restaurantLogo} resizeMode="contain" accessibilityLabel="Lezzet-i Âlâ Börek" /><Text style={styles.brandSmall}>LEZZET-İ ÂLÂ BÖREK</Text>
            <View style={styles.languages}>{(['tr', 'ar', 'en'] as Lang[]).map((l) => <TouchableOpacity key={l} onPress={() => changeLanguage(l)}><Text style={[styles.lang, lang === l && styles.langOn]}>{l.toUpperCase()}</Text></TouchableOpacity>)}</View>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel={profileText.title} style={styles.profileAvatarButton} onPress={() => selectCustomerTab('profile')}>
              {displayAvatarUrl ? <Image source={{ uri: displayAvatarUrl }} style={styles.profileAvatar} /> : <View style={styles.personMark} accessible={false}><View style={styles.personHead} /><View style={styles.personBody} /></View>}
            </TouchableOpacity>
          </View>
          <Text style={styles.title}>Lezzet-i Âlâ{ '\n' }Börek</Text>
          <Text style={[styles.tagline, isRtl && styles.textRtl]}>{t.subtitle}</Text>
          <View style={[styles.heroBottom, isRtl && styles.rowRtl]}><Text style={[styles.open, shopOpen === false && { color: '#f1a08b' }]}>{shopOpen === null ? serviceText.unknown : `●  ${shopOpen ? serviceText.open : serviceText.closed}`}</Text></View>
        </ImageBackground>

        {customerProfile ? <View style={[styles.customerAccountBar, isRtl && styles.rowRtl]}><Text style={[styles.customerGreeting, isRtl && styles.textRtl]}>{c.thanks}, {customerProfile.name}</Text></View> : <View style={[styles.guestAccountBar, styles.centeredSection, isRtl && styles.rowRtl]}><TouchableOpacity onPress={openCustomerSignIn}><Text style={[styles.guestAccountLink, isRtl && styles.textRtl]}>{c.accountAccess}</Text></TouchableOpacity></View>}
        <View style={[styles.homeShortcuts, styles.centeredSection]}>
          <TouchableOpacity style={styles.homeShortcut} onPress={() => selectCustomerTab('menu')}><Text style={[styles.homeShortcutTitle, isRtl && styles.textRtl]}>{customerPageCopy[lang].menu}</Text><Text style={[styles.homeShortcutHint, isRtl && styles.textRtl]}>{customerPageCopy[lang].menuShortcut}</Text><Text style={styles.homeShortcutArrow}>›</Text></TouchableOpacity>
          <TouchableOpacity style={styles.homeShortcut} onPress={() => selectCustomerTab('membership')}><Text style={[styles.homeShortcutTitle, isRtl && styles.textRtl]}>{customerPageCopy[lang].membership}</Text><Text style={[styles.homeShortcutHint, isRtl && styles.textRtl]}>{customerPageCopy[lang].memberShortcut}</Text><Text style={styles.homeShortcutArrow}>›</Text></TouchableOpacity>
        </View>
        <View style={styles.address}>
          <Text style={styles.addressTitle}>LEZZET-İ ÂLÂ BÖREK</Text>
          <Text style={[styles.addressText, isRtl && styles.textRtl]}>{t.address}</Text>
          <Text style={[styles.addressText, isRtl && styles.textRtl]}>WhatsApp · 0539 129 99 54</Text>
          {isShopOwner && <TouchableOpacity accessibilityRole="button" style={styles.adminLink} onPress={() => void openShopManagement()}><Text style={styles.adminLinkText}>{lang === 'ar' ? 'إدارة المطعم' : lang === 'tr' ? 'Mağaza yönetimi' : 'Shop management'}</Text></TouchableOpacity>}
        </View>
        </>}

        {activeTab !== 'home' && <View style={[styles.customerPageHeader, isRtl && styles.rowRtl]}><Text style={[styles.customerPageTitle, isRtl && styles.textRtl]}>{activeTab === 'profile' && customerProfile?.name ? customerProfile.name : customerPageCopy[lang][activeTab]}</Text></View>}

        {activeTab === 'profile' && <View style={styles.profilePage}>
          {customerProfile ? <>
            <View style={[styles.profileSummaryCard, isRtl && styles.rowRtl]}>
              <TouchableOpacity disabled={savingProfile} accessibilityRole="button" accessibilityLabel={profileText.photo} style={styles.profilePageAvatarButton} onPress={() => void changeProfilePhoto()}>
                {displayAvatarUrl ? <Image source={{ uri: displayAvatarUrl }} style={styles.profilePageAvatar} /> : <View style={styles.profilePersonMark} accessible={false}><View style={styles.profilePersonHead} /><View style={styles.profilePersonBody} /></View>}
              </TouchableOpacity>
              <View style={styles.profileSummaryCopy}><Text style={[styles.profileSummaryName, isRtl && styles.textRtl]}>{customerProfile.name}</Text><Text style={[styles.profileSummaryEmail, isRtl && styles.textRtl]}>{customerProfile.email}</Text>
                <TouchableOpacity disabled={savingProfile} accessibilityRole="button" onPress={() => void changeProfilePhoto()}><Text style={styles.profilePhotoLink}>{savingProfile ? '…' : profileText.photo}</Text></TouchableOpacity>
              </View>
            </View>
            {profileError ? <Text accessibilityRole="alert" style={styles.customerError}>{profileError}</Text> : null}
            {profileMessage && !profileVisible && !profilePasswordVisible ? <Text accessibilityLiveRegion="polite" style={styles.profileSuccess}>{profileMessage}</Text> : null}
            <View style={styles.accountPageCard}>
              <Text style={[styles.accountPageSection, isRtl && styles.textRtl]}>{customerPageCopy[lang].account}</Text>
              <TouchableOpacity style={[styles.accountPageRow, isRtl && styles.rowRtl]} onPress={() => selectCustomerTab('history')}><Text style={[styles.accountPageRowText, isRtl && styles.textRtl]}>{customerPageCopy[lang].history}</Text><Text style={styles.accountPageChevron}>›</Text></TouchableOpacity>
              <TouchableOpacity style={[styles.accountPageRow, isRtl && styles.rowRtl]} onPress={() => selectCustomerTab('membership')}><Text style={[styles.accountPageRowText, isRtl && styles.textRtl]}>{customerPageCopy[lang].membership}</Text><Text style={styles.accountPageChevron}>›</Text></TouchableOpacity>
              <TouchableOpacity style={[styles.accountPageRow, isRtl && styles.rowRtl]} onPress={openCustomerProfile}><Text style={[styles.accountPageRowText, isRtl && styles.textRtl]}>{customerPageCopy[lang].settings}</Text><Text style={styles.accountPageChevron}>›</Text></TouchableOpacity>
              <TouchableOpacity accessibilityRole="button" style={[styles.accountPageRow, isRtl && styles.rowRtl]} onPress={() => setReportVisible(true)}><Text style={[styles.accountPageRowText, isRtl && styles.textRtl]}>{lang === 'ar' ? 'الإبلاغ عن مشكلة' : lang === 'tr' ? 'Sorun bildir' : 'Report a problem'}</Text><Text style={styles.accountPageChevron}>›</Text></TouchableOpacity>
            </View>
            <View style={styles.accountPageCard}>
              <Text style={[styles.accountPageSection, isRtl && styles.textRtl]}>{customerPageCopy[lang].actions}</Text>
              <TouchableOpacity style={[styles.accountPageRow, isRtl && styles.rowRtl]} onPress={() => void signOutCustomer(true)}><Text style={[styles.accountPageRowText, isRtl && styles.textRtl]}>{profileText.switchAccount}</Text><Text style={styles.accountPageChevron}>›</Text></TouchableOpacity>
              {canDeleteAccount && <TouchableOpacity accessibilityRole="button" style={[styles.accountPageRow, isRtl && styles.rowRtl]} onPress={() => { setDeleteError(''); setDeleteVisible(true); }}><Text style={[styles.accountPageRowText, { color: '#ff9387' }, isRtl && styles.textRtl]}>{deletionCopy[lang].title}</Text><Text style={styles.accountPageChevron}>›</Text></TouchableOpacity>}
            </View>
          </> : <View style={styles.accountPageCard}><Text style={[styles.explain, isRtl && styles.textRtl]}>{customerPageCopy[lang].profileHint}</Text><TouchableOpacity style={styles.customerSave} onPress={openCustomerSignIn}><Text style={styles.customerSaveText}>{customerPageCopy[lang].signIn}</Text></TouchableOpacity></View>}
          <View style={styles.accountPageCard}>
            <Text style={[styles.accountPageSection, isRtl && styles.textRtl]}>{generalCopy[lang].general}</Text>
            <TouchableOpacity accessibilityRole="button" style={[styles.accountPageRow, isRtl && styles.rowRtl]} onPress={() => setOnboardingVisible(true)}>
              <Text style={styles.generalIcon}>ⓘ</Text>
              <Text style={[styles.accountPageRowText, isRtl && styles.textRtl]}>{onboardingLabel(lang)}</Text><Text style={styles.accountPageChevron}>{isRtl ? '‹' : '›'}</Text>
            </TouchableOpacity>
            {(['terms'] as const).map(item => <TouchableOpacity key={item} accessibilityRole="button" style={[styles.accountPageRow, isRtl && styles.rowRtl]} onPress={() => { void Linking.openURL(TERMS_OF_SERVICE_URL + '?lang=' + lang); }}>
              <Text style={styles.generalIcon}>▤</Text>
              <Text style={[styles.accountPageRowText, isRtl && styles.textRtl]}>{generalCopy[lang][item]}</Text><Text style={styles.accountPageChevron}>{isRtl ? '‹' : '›'}</Text>
            </TouchableOpacity>)}
            <TouchableOpacity accessibilityRole="link" style={[styles.accountPageRow, isRtl && styles.rowRtl]} onPress={() => void Linking.openURL(PRIVACY_POLICY_URL + '?lang=' + lang)}>
              <Text style={styles.generalIcon}>◇</Text><Text style={[styles.accountPageRowText, isRtl && styles.textRtl]}>{c.privacyLink}</Text><Text style={styles.accountPageChevron}>{isRtl ? '‹' : '›'}</Text>
            </TouchableOpacity>
            {customerProfile && <TouchableOpacity accessibilityRole="button" style={styles.generalLogout} onPress={() => void signOutCustomer(false)}><Text style={styles.generalLogoutText}>{profileText.signOut}</Text></TouchableOpacity>}
          </View>
        </View>}

        {activeTab === 'membership' && <View style={[styles.membershipBox, styles.centeredSection]}>
          <Text style={[styles.section, isRtl && styles.textRtl]}>{t.membership}</Text>
          {customerMembership?.status === 'active' ? <>
            <Text style={[styles.explain, isRtl && styles.textRtl]}>{t.activeMembership}: {customerMembership.planId === 'weekly' ? t.weekly : t.monthly}</Text>
            <Text style={[styles.explain, isRtl && styles.textRtl]}>{coinText.today}: {customerMembership.todayRemaining.toLocaleString()} Coins · {t.todayProductsRemaining}: {customerMembership.todayProductsRemaining}</Text>
            <Text style={[styles.explain, isRtl && styles.textRtl]}>{coinText.remaining}: {customerMembership.remainingCredit.toLocaleString()} / {customerMembership.creditLimit.toLocaleString()} Coins</Text>
            {customerMembership.endsAt && <Text style={[styles.explain, isRtl && styles.textRtl]}>{t.memberExpires}: {new Date(customerMembership.endsAt).toLocaleDateString()}</Text>}
            {customerProfile && <View style={styles.coinHistoryBox}>
              <View style={[styles.coinHistoryHeader, isRtl && styles.rowRtl]}>
                <Text style={[styles.coinHistoryTitle, isRtl && styles.textRtl]}>{coinText.dailyHistory}</Text>
                <TouchableOpacity disabled={coinHistoryStatus === 'loading'} onPress={() => void loadCoinHistory(customerProfile.id)}><Text style={styles.coinHistoryAction}>{coinHistoryStatus === 'loading' ? '…' : coinText.retry}</Text></TouchableOpacity>
              </View>
              {coinHistoryStatus === 'loading' && <Text style={styles.coinHistoryMuted}>{t.menuLoading}</Text>}
              {coinHistoryStatus === 'error' && <Text style={[styles.coinHistoryMuted, isRtl && styles.textRtl]}>{coinText.historyError}</Text>}
              {coinHistoryStatus === 'ready' && coinHistoryGroups.length === 0 && <Text style={[styles.coinHistoryMuted, isRtl && styles.textRtl]}>{coinText.noHistory}</Text>}
              {coinHistoryGroups.map((group) => <View key={group.day} style={styles.coinHistoryDay}>
                <View style={[styles.coinHistoryHeader, isRtl && styles.rowRtl]}>
                  <Text style={[styles.coinHistoryDayTitle, isRtl && styles.textRtl]}>{new Date(`${group.day}T00:00:00`).toLocaleDateString(lang)}</Text>
                  <Text style={styles.coinHistoryMuted}>{coinText.dayTotal}: {group.coins.toLocaleString()} Coins · {group.invoice.toLocaleString()} TL</Text>
                </View>
                {group.entries.map((entry) => <View key={entry.id} style={styles.coinHistoryEntry}>
                  <Text style={[styles.coinHistoryMuted, isRtl && styles.textRtl]}>{coinText.items}: {entry.items.map((item) => `${item.quantity}× ${item.item_name}`).join('، ')}</Text>
                  <Text style={[styles.coinHistoryMuted, isRtl && styles.textRtl]}>{coinText.invoice}: {entry.invoice_try.toLocaleString()} TL · {coinText.spent}: {entry.coins_spent.toLocaleString()} Coins</Text>
                </View>)}
              </View>)}
            </View>}
            <View style={[styles.membershipActionButtons, isRtl && styles.rowRtl]}>
              <TouchableOpacity style={[styles.membershipActionButton, styles.membershipChangeButton]} onPress={() => { setMembershipAction('change'); setMembershipActionError(''); setSelectedPlan(null); }}>
                <Text style={styles.membershipActionButtonText}>{membershipActionCopy[lang].change}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.membershipActionButton, styles.membershipCancelButton]} onPress={() => { setMembershipAction('cancel'); setMembershipActionError(''); }}>
                <Text style={styles.membershipCancelButtonText}>{membershipActionCopy[lang].cancel}</Text>
              </TouchableOpacity>
            </View>
          </> : customerMembership?.status === 'pending' ? <Text style={[styles.explain, isRtl && styles.textRtl]}>{t.pendingMembership}</Text> : <>
            <Text style={[styles.explain, isRtl && styles.textRtl]}>{membershipInfo.intro}</Text>
            <TouchableOpacity style={[styles.subscribeButton, isRtl && styles.rowRtl]} onPress={() => setShowPlans(true)}><Text style={styles.subscribeButtonText}>{t.subscribe}</Text><Text style={styles.subscribeArrow}>{isRtl ? '‹' : '›'}</Text></TouchableOpacity>
          </>}
          {membershipAction === 'change' && customerMembership?.status === 'active' && <View style={styles.membershipActionPanel}>
            <Text style={[styles.membershipActionTitle, isRtl && styles.textRtl]}>{membershipActionCopy[lang].choose}</Text>
            <Text style={[styles.membershipActionNote, isRtl && styles.textRtl]}>{membershipActionCopy[lang].changeNote}</Text>
            <View style={[styles.plans, isRtl && styles.rowRtl]}>
              {membershipPlans.map((plan) => <TouchableOpacity key={plan.id} disabled={customerMembership.planId === plan.id} accessibilityRole="radio" accessibilityState={{ selected: selectedPlan === plan.id, disabled: customerMembership.planId === plan.id }} onPress={() => setSelectedPlan(plan.id)} style={[styles.plan, selectedPlan === plan.id && styles.planSelected, customerMembership.planId === plan.id && styles.planDisabled]}>
                <Text style={[styles.planName, selectedPlan === plan.id && styles.light, isRtl && styles.textRtl]}>{plan.id === 'weekly' ? t.weekly : t.monthly}{customerMembership.planId === plan.id ? ` · ${membershipActionCopy[lang].samePlan}` : ''}</Text>
                <Text style={[styles.price, isRtl && styles.textRtl]}>{plan.price.toLocaleString()} <Text style={styles.currency}>TL</Text></Text>
                <Text style={[styles.planFoot, selectedPlan === plan.id && styles.light, isRtl && styles.textRtl]}>{plan.totalAllowance.toLocaleString()} {membershipInfo.coins} · {plan.id === 'weekly' ? '7' : '30'} {lang === 'ar' ? 'يومًا' : lang === 'tr' ? 'gün' : 'days'}</Text>
              </TouchableOpacity>)}
            </View>
            <TouchableOpacity disabled={!selectedPlan || selectedPlan === customerMembership.planId} style={[styles.customerSave, (!selectedPlan || selectedPlan === customerMembership.planId) && styles.customerSaveDisabled]} onPress={() => void sendMembershipRequest('change')}><Text style={styles.customerSaveText}>{membershipActionCopy[lang].sendChange}</Text></TouchableOpacity>
            <TouchableOpacity style={styles.membershipKeepButton} onPress={() => { setMembershipAction(null); setSelectedPlan(null); }}><Text style={styles.membershipKeepText}>{membershipActionCopy[lang].keep}</Text></TouchableOpacity>
          </View>}
          {membershipAction === 'cancel' && customerMembership?.status === 'active' && <View style={styles.membershipActionPanel}>
            <Text style={[styles.membershipActionTitle, isRtl && styles.textRtl]}>{membershipActionCopy[lang].cancel}</Text>
            <Text style={[styles.membershipActionNote, isRtl && styles.textRtl]}>{membershipActionCopy[lang].cancelNote}</Text>
            <TouchableOpacity style={[styles.customerSave, styles.membershipCancelSubmit]} onPress={() => void sendMembershipRequest('cancel')}><Text style={styles.customerSaveText}>{membershipActionCopy[lang].sendCancel}</Text></TouchableOpacity>
            <TouchableOpacity style={styles.membershipKeepButton} onPress={() => setMembershipAction(null)}><Text style={styles.membershipKeepText}>{membershipActionCopy[lang].keep}</Text></TouchableOpacity>
          </View>}
          {membershipActionError ? <Text style={[styles.customerError, isRtl && styles.textRtl]}>{membershipActionError}</Text> : null}
          {membershipLookupError ? <Text style={[styles.customerError, isRtl && styles.textRtl]}>{t.membershipLookupError}</Text> : null}
          {showPlans && !customerMembership && <>
            <View style={[styles.plans, isRtl && styles.rowRtl]}>
              {membershipPlans.map((plan) => <TouchableOpacity key={plan.id} accessibilityRole="radio" accessibilityState={{ selected: selectedPlan === plan.id }} onPress={() => setSelectedPlan(plan.id)} style={[styles.plan, selectedPlan === plan.id && styles.planSelected]}>
                <Text style={[styles.planName, selectedPlan === plan.id && styles.light, isRtl && styles.textRtl]}>{plan.id === 'weekly' ? t.weekly : t.monthly}</Text>
                <Text style={[styles.price, isRtl && styles.textRtl]}>{plan.price.toLocaleString()} <Text style={styles.currency}>TL</Text></Text>
                <Text style={[styles.planFoot, selectedPlan === plan.id && styles.light, isRtl && styles.textRtl]}>{plan.totalAllowance.toLocaleString()} {membershipInfo.coins} · {plan.id === 'weekly' ? '7' : '30'} {lang === 'ar' ? 'يومًا' : lang === 'tr' ? 'gün' : 'days'}</Text>
              </TouchableOpacity>)}
            </View>
            {selectedPlan && <Text style={[styles.planFoot, isRtl && styles.textRtl]}>{t.paymentSetup}</Text>}
            {selectedPlan && <TouchableOpacity style={styles.subscribeButton} onPress={openCheckout}><Text style={styles.subscribeButtonText}>{t.checkoutCta}</Text></TouchableOpacity>}
            <TouchableOpacity style={styles.skipButton} onPress={() => { setSelectedPlan(null); setShowPlans(false); }}><Text style={[styles.skipText, isRtl && styles.textRtl]}>{t.noSubscribe}</Text></TouchableOpacity>
          </>}
        </View>}

        {activeTab === 'cart' && <View style={[styles.membershipBox, styles.centeredSection]}>
          {count === 0 ? <Text style={[styles.explain, isRtl && styles.textRtl]}>{customerPageCopy[lang].cartEmpty}</Text> : <>
            {Object.entries(cart).filter(([, quantity]) => quantity > 0).map(([id, quantity]) => {
              const product = products.find((item) => item.id === id);
              if (!product) return null;
              return <View key={id} style={[styles.cartItemRow, isRtl && styles.rowRtl]}>
                {getProductImage(product) ? <Image source={getProductImage(product)!} style={styles.cartItemImage} resizeMode="cover" /> : <View style={styles.cartItemImage} />}
                <View style={styles.cartItemInfo}><Text style={[styles.cartItemName, isRtl && styles.textRtl]}>{label(product)}</Text><Text style={styles.cartItemPrice}>{(product.price * quantity).toLocaleString(lang)} TL</Text></View>
                <View style={styles.cartItemQuantity}>
                  <TouchableOpacity accessibilityLabel="Decrease quantity" style={styles.quantityButton} onPress={() => decrease(id)}><Text style={styles.quantityButtonText}>−</Text></TouchableOpacity>
                  <Text style={styles.quantityText}>{quantity}</Text>
                  <TouchableOpacity accessibilityLabel="Increase quantity" style={styles.quantityButton} onPress={() => add(id)}><Text style={styles.quantityButtonText}>+</Text></TouchableOpacity>
                </View>
              </View>;
            })}
            <View style={[styles.totalRow, isRtl && styles.rowRtl]}><Text style={[styles.totalText, isRtl && styles.textRtl]}>{t.total}</Text><Text style={styles.totalText}>{subtotal.toLocaleString(lang)} TL</Text></View>
            {shopService?.pickup_minutes != null && <Text style={[styles.explain, isRtl && styles.textRtl]}>{serviceText.pickup} · {shopService.pickup_minutes} {serviceText.minutes}{pickupClock ? ` · ${lang === 'ar' ? 'إذا تم التأكيد الآن' : lang === 'tr' ? 'Şimdi onaylanırsa' : 'If confirmed now'} ${pickupClock}` : ''}</Text>}
            {unavailableInCart && <Text style={[styles.explain, { color: '#f1a08b' }]}>{serviceText.unavailable}</Text>}
            {cartClearConfirm ? <View style={styles.cartConfirmBox}><Text style={[styles.explain, isRtl && styles.textRtl]}>{customerPageCopy[lang].confirmClear}</Text><View style={[styles.cartConfirmActions, isRtl && styles.rowRtl]}><TouchableOpacity style={styles.cartKeepButton} onPress={() => setCartClearConfirm(false)}><Text style={styles.cartKeepText}>{customerPageCopy[lang].keepCart}</Text></TouchableOpacity><TouchableOpacity style={styles.cartClearConfirmButton} onPress={() => { setCart({}); setCartClearConfirm(false); }}><Text style={styles.cartClearText}>{customerPageCopy[lang].confirm}</Text></TouchableOpacity></View></View> : <View style={[styles.cartActions, isRtl && styles.rowRtl]}>
              <TouchableOpacity style={styles.cartClearButton} onPress={() => setCartClearConfirm(true)}><Text style={styles.cartClearText}>{customerPageCopy[lang].clearCart}</Text></TouchableOpacity>
              <TouchableOpacity accessibilityRole="button" disabled={unavailableInCart} style={[styles.cartReviewButton, unavailableInCart && { opacity: 0.5 }]} onPress={openCheckout}><Text style={styles.cartReviewText}>{t.checkoutCta}</Text></TouchableOpacity>
            </View>}
          </>}
        </View>}

        {activeTab === 'history' && customerProfile && <View style={[styles.membershipBox, styles.centeredSection]}>
          <TouchableOpacity onPress={() => selectCustomerTab('profile')}><Text style={styles.back}>‹  {customerPageCopy[lang].backToProfile}</Text></TouchableOpacity>
          <Text style={[styles.section, isRtl && styles.textRtl]}>{orderHistoryCopy[lang].title}</Text>
          {customerOrdersStatus === 'loading' && <Text style={[styles.explain, isRtl && styles.textRtl]}>{orderHistoryCopy[lang].loading}</Text>}
          {customerOrdersStatus === 'error' && <Text style={[styles.customerError, isRtl && styles.textRtl]}>{orderHistoryCopy[lang].error}</Text>}
          {customerOrdersStatus === 'ready' && customerOrders.length === 0 && <Text style={[styles.explain, isRtl && styles.textRtl]}>{orderHistoryCopy[lang].empty}</Text>}
          {customerOrders.map((order) => {
            const copy = orderHistoryCopy[lang];
            const paid = Boolean(order.shop_payment_confirmed_at) || (order.payment_method === 'subscription' && order.amount_due_try === 0);
            return <View key={order.id} style={styles.customerOrderCard}>
              <Text style={[styles.customerOrderTitle, isRtl && styles.textRtl]}>{copy.invoice} #{order.id.slice(0, 8).toUpperCase()} · {new Date(order.created_at).toLocaleString(lang)}</Text>
              <Text style={[styles.coinHistoryMuted, isRtl && styles.textRtl]}>{order.items.map((item) => `${item.quantity}× ${item.item_name} (${item.unit_price_try.toLocaleString(lang)} TL)`).join(' · ')}</Text>
              <Text style={[styles.coinHistoryMuted, isRtl && styles.textRtl]}>{copy.payment}: {order.payment_method === 'subscription' ? copy.subscription : copy.cash}{order.payment_method === 'subscription' ? ` · ${copy.coins}: ${order.membership_coins_spent.toLocaleString(lang)}` : ''}</Text>
              <Text style={[styles.coinHistoryMuted, isRtl && styles.textRtl]}>{copy.subtotal}: {order.subtotal_try.toLocaleString(lang)} TL</Text>
              <Text style={[styles.coinHistoryMuted, isRtl && styles.textRtl]}>{copy.payment}: {paid ? copy.paid : copy.pending} · {t.amountDueAtShop}: {order.amount_due_try.toLocaleString(lang)} TL</Text>
              {order.handled_by_email || order.payment_confirmed_by_email ? <Text style={[styles.coinHistoryMuted, isRtl && styles.textRtl]}>{copy.handledBy}: {order.handled_by_email || order.payment_confirmed_by_email}</Text> : null}
            </View>;
          })}
        </View>}

        {activeTab === 'history' && !customerProfile && <View style={[styles.membershipBox, styles.centeredSection]}><Text style={[styles.explain, isRtl && styles.textRtl]}>{customerPageCopy[lang].signInHint}</Text><TouchableOpacity style={styles.customerSave} onPress={openCustomerSignIn}><Text style={styles.customerSaveText}>{customerPageCopy[lang].signIn}</Text></TouchableOpacity></View>}

        {activeTab === 'menu' && <>
        <View style={[styles.orderRow, styles.centeredSection, isRtl && styles.rowRtl]}><Text style={[styles.section, isRtl && styles.textRtl]}>{t.menu}</Text></View>
        <TextInput accessibilityLabel={serviceText.search} style={[styles.customerInput, styles.centeredSection, isRtl && styles.textRtl]} placeholder={serviceText.search} placeholderTextColor="#bcb0a5" value={menuSearch} onChangeText={setMenuSearch} />
        <Text style={[styles.explain, styles.centeredSection, isRtl && styles.textRtl]}>{shopOpen === null ? serviceText.unknown : shopOpen ? serviceText.open : serviceText.closed}</Text>
        {menuQuery && filteredProducts.length === 0 ? <Text style={[styles.menuState, isRtl && styles.textRtl]}>{serviceText.noResults}</Text> : null}
        {menuStatus === 'loading' && <Text style={[styles.menuState, isRtl && styles.textRtl]}>{t.menuLoading}</Text>}
        {menuStatus === 'error' && <View style={styles.menuStateBox}><Text style={[styles.menuState, isRtl && styles.textRtl]}>{t.menuError}</Text><TouchableOpacity onPress={() => void loadProducts()}><Text style={styles.menuRetry}>{t.retry}</Text></TouchableOpacity></View>}
        {menuStatus === 'empty' && <Text style={[styles.menuState, isRtl && styles.textRtl]}>{t.menuEmpty}</Text>}
        {menuStatus === 'ready' && (['bakery', 'dessert', 'drinks'] as const).filter(category => filteredProducts.some(p => p.category === category)).map((category) => <View key={category} style={[styles.categorySection, styles.centeredSection]}>
          <Text style={[styles.category, isRtl && styles.textRtl]}>{t[category]}</Text>
          <View style={styles.productGrid}>{filteredProducts.filter((p) => p.category === category).map((p) => <View key={p.id} style={[styles.productCard, { width: windowWidth >= 980 ? (Math.min(windowWidth - 28, 1180) - 24) / 3 : (Math.min(windowWidth - 28, 1180) - 12) / 2 }]}>
            {getProductImage(p) ? <Image source={getProductImage(p)!} accessibilityLabel={label(p)} style={styles.productPhoto} resizeMode="cover" /> : <View style={styles.productPhotoPlaceholder}><Text style={styles.productPhotoPlaceholderMark}>▧</Text><Text style={styles.productPhotoPlaceholderText}>{photoComingCopy[lang]}</Text></View>}
            <View style={styles.productCardBody}>
              <Text numberOfLines={2} style={[styles.productName, isRtl && styles.textRtl]}>{label(p)}</Text><Text style={[styles.productSub, isRtl && styles.textRtl]}>{p.price} TL</Text>
              {!p.is_available && <Text style={{ color: '#f1a08b', fontSize: 11 }}>{serviceText.unavailable}</Text>}
              {isIllustrativeProductImage(p) && <Text style={{ color: '#b9ada3', fontSize: 10, marginTop: 3 }}>{lang === 'ar' ? 'صورة توضيحية' : lang === 'tr' ? 'Temsili fotoğraf' : 'Illustrative photo'}</Text>}
              <TouchableOpacity onPress={() => setNutritionProduct(p)} style={styles.nutritionLink}><Text style={styles.nutritionLinkText}>{lang === 'ar' ? 'المعلومات الغذائية' : lang === 'tr' ? 'Besin değerleri' : 'Nutrition facts'}</Text></TouchableOpacity>
              <TouchableOpacity accessibilityRole="button" onPress={() => setNutritionProduct(p)} style={styles.nutritionLink}><Text style={styles.nutritionLinkText}>{allergenCopy[lang].title}</Text></TouchableOpacity>
            </View>
            <View style={[styles.productActions, isRtl && styles.rowRtl]}>
              {cart[p.id] ? <><TouchableOpacity accessibilityLabel="Decrease quantity" style={styles.quantityButton} onPress={() => decrease(p.id)}><Text style={styles.quantityButtonText}>−</Text></TouchableOpacity><Text style={styles.quantityText}>{cart[p.id]}</Text></> : null}
              <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Add ${label(p)}`} disabled={!p.is_available} style={[styles.addButton, !p.is_available && { opacity: 0.4 }]} onPress={() => add(p.id)}><Text style={styles.addText}>+</Text></TouchableOpacity>
            </View>
          </View>)}</View>
        </View>)}
        </>}
        </View>
      </ScrollView>
      {count > 0 && activeTab === 'menu' && <TouchableOpacity style={[styles.cartBar, styles.cartBarFrame, styles.cartBarAboveTabs, isRtl && styles.rowRtl]} onPress={() => selectCustomerTab('cart')}><Text style={[styles.cartLabel, isRtl && styles.textRtl]}>{count} {t.items} · {t.pickup}</Text><View style={styles.checkoutButton}><Text style={styles.checkoutButtonText}>{customerPageCopy[lang].cart}</Text></View></TouchableOpacity>}
      {!checkout && <CustomerTabBar activeTab={activeTab === 'history' ? 'profile' : activeTab} lang={lang} avatarUrl={displayAvatarUrl} onSelect={selectCustomerTab} />}
      {checkout && <View style={styles.checkoutOverlay}><TouchableOpacity style={StyleSheet.absoluteFill} accessible={false} activeOpacity={1} onPress={() => setCheckout(false)} /><ScrollView style={[styles.checkoutCard, styles.checkoutCardFrame]} contentContainerStyle={styles.checkoutContent}><TouchableOpacity onPress={() => setCheckout(false)}><Text style={[styles.back, isRtl && styles.textRtl]}>{'‹  '}{t.back}</Text></TouchableOpacity><Text style={[styles.checkoutTitle, isRtl && styles.textRtl]}>{t.checkout}</Text><Text style={[styles.checkoutMode, isRtl && styles.textRtl]}>{t.pickup}</Text>
        {orderId ? <View style={styles.orderConfirmation}><Text style={[styles.orderSuccess, isRtl && styles.textRtl]}>{t.orderSuccess}</Text><Text style={styles.orderNumber}>{t.orderNumber}: {orderId.slice(0, 8).toUpperCase()}</Text><View style={styles.orderDueRow}><Text style={[styles.orderDueLabel, isRtl && styles.textRtl]}>{t.amountDueAtShop}</Text><Text style={styles.orderDueAmount}>{orderDueAtShop.toLocaleString(lang)} TL</Text></View></View> : <>
        {activeMembership && count > 0 && !selectedPlan && <View style={paymentStyles.paymentOptions}><Text style={[styles.renewalTitle, isRtl && styles.textRtl]}>{orderMethodText.title}</Text>
          {customerMembership && <Text style={[paymentStyles.paymentBalanceNotice, isRtl && styles.textRtl]}>{canUseMembershipCreditToday ? `${orderMethodText.coinsAvailable}: ${customerMembership.todayRemaining.toLocaleString(lang)} TL · ${customerMembership.todayProductsRemaining} ${orderMethodText.productsRemaining}` : orderMethodText.coinsEmpty}</Text>}
          <TouchableOpacity disabled={!canUseMembershipCreditToday} accessibilityRole="radio" accessibilityState={{ selected: memberOrderMethod === 'subscription', disabled: !canUseMembershipCreditToday }} style={[paymentStyles.paymentOption, memberOrderMethod === 'subscription' && paymentStyles.paymentOptionSelected, !canUseMembershipCreditToday && styles.disabled]} onPress={() => { setMemberOrderMethod('subscription'); setOrderError(''); }}><Text style={[paymentStyles.paymentOptionTitle, isRtl && styles.textRtl]}>{orderMethodText.subscription}</Text><Text style={[paymentStyles.paymentOptionDescription, isRtl && styles.textRtl]}>{canUseMembershipCreditToday ? `${orderMethodText.coinsAvailable}: ${customerMembership?.todayRemaining.toLocaleString(lang)} TL` : orderMethodText.coinsEmpty}</Text></TouchableOpacity>
          <TouchableOpacity accessibilityRole="radio" accessibilityState={{ selected: memberOrderMethod === 'cash' }} style={[paymentStyles.paymentOption, memberOrderMethod === 'cash' && paymentStyles.paymentOptionSelected]} onPress={() => { setMemberOrderMethod('cash'); setOrderError(''); }}><Text style={[paymentStyles.paymentOptionTitle, isRtl && styles.textRtl]}>{orderMethodText.cash}</Text><Text style={[paymentStyles.paymentOptionDescription, isRtl && styles.textRtl]}>{orderMethodText.cashDescription}</Text></TouchableOpacity>
        </View>}
        {selectedPlan ? <Text style={[styles.renewalTitle, isRtl && styles.textRtl]}>{t.plan}: {selectedPlan === 'weekly' ? t.weekly : t.monthly} · {planPrice} TL</Text> : null}
        {Object.entries(cart).filter(([, quantity]) => quantity > 0).map(([id, quantity]) => { const p = products.find((item) => item.id === id); if (!p) return null; return <View style={[styles.summaryRow, isRtl && styles.rowRtl]} key={p.id}><Text style={[styles.summaryText, isRtl && styles.textRtl]}>{quantity} × {label(p)}</Text><Text style={[styles.summaryText, isRtl && styles.textRtl]}>{quantity * p.price} TL</Text></View>; })}
        {selectedPlan && <View style={[styles.summaryRow, isRtl && styles.rowRtl]}><Text style={[styles.summaryText, isRtl && styles.textRtl]}>{t.plan}: {selectedPlan === 'weekly' ? t.weekly : t.monthly}</Text><Text style={[styles.summaryText, isRtl && styles.textRtl]}>{planPrice} TL</Text></View>}
        {useMembershipCredit && <View style={styles.membershipPaymentSummary}><Text style={[paymentStyles.paymentBalanceNotice, isRtl && styles.textRtl]}>{orderMethodText.coinsToUse}: {membershipCoinsToUse.toLocaleString(lang)} TL</Text><Text style={[paymentStyles.paymentBalanceNotice, isRtl && styles.textRtl]}>{orderMethodText.cashRemainder}: {estimatedShopDue.toLocaleString(lang)} TL</Text></View>}
        {activeMembership && count > 0 && !selectedPlan && memberOrderMethod === 'cash' && <Text style={[paymentStyles.paymentBalanceNotice, isRtl && styles.textRtl]}>{orderMethodText.cashSelectedNote}</Text>}
        <View style={[styles.totalRow, isRtl && styles.rowRtl]}><Text style={[styles.totalText, isRtl && styles.textRtl]}>{useMembershipCredit ? t.amountDueAtShop : t.total}</Text><Text style={[styles.totalText, isRtl && styles.textRtl]}>{total.toLocaleString()} TL</Text></View><Text style={[styles.setupNote, isRtl && styles.textRtl]}>{t.paymentSetup}</Text>
        {orderError ? <Text style={[styles.customerError, isRtl && styles.textRtl]}>{orderError}</Text> : null}
        <TouchableOpacity disabled={orderSending} style={[styles.customerSave, orderSending && styles.customerSaveDisabled]} onPress={placeOrder}><Text style={styles.customerSaveText}>{orderSending ? t.sending : t.placeOrder}</Text></TouchableOpacity>
        </>}</ScrollView></View>}
      <Modal visible={customerPrompt} transparent animationType="fade" onRequestClose={dismissCustomerPrompt}>
        <KeyboardAvoidingView
          style={[styles.customerBackdrop, { paddingTop: Math.max(insets.top + 12, 24), paddingBottom: Math.max(insets.bottom + 12, 24) }]}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={insets.top}
        >
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={t.back}
            accessible={false}
            activeOpacity={1}
            style={StyleSheet.absoluteFill}
            onPress={dismissCustomerPrompt}
          />
          <ScrollView style={styles.customerModalScroll} contentContainerStyle={styles.customerCard} keyboardShouldPersistTaps="handled" keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}>
            {customerProfileSetup ? <>
              <Text style={[styles.customerTitle, isRtl && styles.textRtl]}>{lang === 'ar' ? 'أكمل ملفك الشخصي' : lang === 'tr' ? 'Profilini tamamla' : 'Complete your profile'}</Text>
              <View style={styles.customerField}><Text style={[styles.customerFieldLabel, isRtl && styles.textRtl]}>{c.name}</Text><TextInput style={[styles.customerInput, styles.customerAuthInput]} value={customerName} onChangeText={setCustomerName} accessibilityLabel={c.name} placeholder={c.name} /></View>
              <View style={styles.customerField}><Text style={[styles.customerFieldLabel, isRtl && styles.textRtl]}>{c.phone}</Text><TextInput style={[styles.customerInput, styles.customerAuthInput]} value={customerPhone} onChangeText={setCustomerPhone} accessibilityLabel={c.phone} placeholder={c.phone} keyboardType="phone-pad" /></View>
              <TouchableOpacity accessibilityRole="link" onPress={() => void Linking.openURL(PRIVACY_POLICY_URL + '?lang=' + lang)}><Text style={styles.privacyLink}>{c.privacyLink}</Text></TouchableOpacity>
              <TouchableOpacity style={[styles.consentRow, isRtl && styles.rowRtl]} onPress={() => setCustomerConsent(!customerConsent)}><View style={styles.checkbox}>{customerConsent ? <Text style={styles.checkmark}>✓</Text> : null}</View><Text style={[styles.consentText, isRtl && styles.textRtl]}>{c.consent}</Text></TouchableOpacity>
              {customerError ? <Text style={styles.customerError}>{customerError}</Text> : null}
              <TouchableOpacity disabled={savingCustomer} style={styles.customerSave} onPress={saveCustomerDetails}><Text style={styles.customerSaveText}>{savingCustomer ? '…' : c.save}</Text></TouchableOpacity>
              <TouchableOpacity style={styles.customerSkip} onPress={() => { setCustomerProfileSetup(false); dismissCustomerPrompt(); }}><Text style={styles.customerSkipText}>{c.skip}</Text></TouchableOpacity>
            </> : customerPasswordMode === 'update' ? <>
              <Text style={[styles.customerTitle, isRtl && styles.textRtl]}>{authText.resetTitle}</Text>
              <Text style={[styles.customerMessage, isRtl && styles.textRtl]}>{authText.resetHint}</Text>
              <View style={styles.customerField}>
                <Text style={[styles.customerFieldLabel, isRtl && styles.textRtl]}>{authText.resetTitle}</Text>
                <PasswordInput lang={lang} value={customerPassword} onChangeText={setCustomerPassword} placeholder={authText.resetTitle} placeholderTextColor="#bcb0a5" accessibilityLabel={authText.resetTitle} textContentType="newPassword" autoComplete="new-password" returnKeyType="done" />
              </View>
              {customerError ? <Text style={[styles.customerError, isRtl && styles.textRtl]}>{customerError}</Text> : null}
              <TouchableOpacity disabled={savingCustomer} style={[styles.customerSave, savingCustomer && styles.customerSaveDisabled]} onPress={saveCustomerDetails}><Text style={styles.customerSaveText}>{savingCustomer ? '…' : authText.updatePassword}</Text></TouchableOpacity>
              <TouchableOpacity style={styles.customerSkip} onPress={() => { setCustomerPasswordMode('normal'); setCustomerPassword(''); setCustomerError(''); setAccountMessage(''); }}><Text style={[styles.customerSkipText, isRtl && styles.textRtl]}>{authText.cancel}</Text></TouchableOpacity>
            </> : <>
              <Text style={[styles.customerTitle, isRtl && styles.textRtl]}>{customerAccountMode === 'signup' ? c.title : c.signInMode}</Text>
              <Text style={[styles.customerMessage, isRtl && styles.textRtl]}>{c.message}</Text>
              <View style={[styles.accountModeRow, isRtl && styles.rowRtl]}>
                <TouchableOpacity style={[styles.accountModeButton, customerAccountMode === 'signup' && styles.accountModeSelected]} onPress={() => { setCustomerAccountMode('signup'); setCustomerPasswordMode('normal'); setCustomerError(''); setAccountMessage(''); setResendConfirmationAvailable(false); }}><Text style={[styles.accountModeText, customerAccountMode === 'signup' && styles.accountModeTextSelected]}>{c.createMode}</Text></TouchableOpacity>
                <TouchableOpacity style={[styles.accountModeButton, customerAccountMode === 'signin' && styles.accountModeSelected]} onPress={() => { setCustomerAccountMode('signin'); setCustomerPasswordMode('normal'); setCustomerError(''); setAccountMessage(''); setResendConfirmationAvailable(false); }}><Text style={[styles.accountModeText, customerAccountMode === 'signin' && styles.accountModeTextSelected]}>{c.signInMode}</Text></TouchableOpacity>
              </View>
              {customerAccountMode === 'signup' && <View style={styles.customerField}>
                <Text style={[styles.customerFieldLabel, isRtl && styles.textRtl]}>{c.name}</Text>
                <TextInput style={[styles.customerInput, styles.customerAuthInput, isRtl && styles.textRtl]} value={customerName} onChangeText={setCustomerName} placeholder={c.name} placeholderTextColor="#bcb0a5" accessibilityLabel={c.name} autoCapitalize="words" autoComplete="name" textContentType="name" returnKeyType="next" />
              </View>}
              <View style={styles.customerField}>
                <Text style={[styles.customerFieldLabel, isRtl && styles.textRtl]}>{c.email}</Text>
                <TextInput style={[styles.customerInput, styles.customerAuthInput]} value={customerEmail} onChangeText={setCustomerEmail} placeholder={c.email} placeholderTextColor="#bcb0a5" accessibilityLabel={c.email} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" textContentType="emailAddress" returnKeyType="next" />
              </View>
              <View style={styles.customerField}>
                <Text style={[styles.customerFieldLabel, isRtl && styles.textRtl]}>{c.password}</Text>
                <PasswordInput key={customerAccountMode} lang={lang} value={customerPassword} onChangeText={setCustomerPassword} placeholder={c.password} placeholderTextColor="#bcb0a5" accessibilityLabel={c.password} autoComplete={customerAccountMode === 'signup' ? 'new-password' : 'current-password'} textContentType={customerAccountMode === 'signup' ? 'newPassword' : 'password'} returnKeyType={customerAccountMode === 'signup' ? 'next' : 'done'} />
              </View>
              {customerAccountMode === 'signin' && <TouchableOpacity onPress={() => void requestCustomerPasswordReset()}><Text style={[styles.privacyLink, isRtl && styles.textRtl]}>{authText.forgot}</Text></TouchableOpacity>}
              {customerAccountMode === 'signup' && <View style={styles.customerField}>
                <Text style={[styles.customerFieldLabel, isRtl && styles.textRtl]}>{c.phone}</Text>
                <TextInput style={[styles.customerInput, styles.customerAuthInput, isRtl && styles.textRtl]} value={customerPhone} onChangeText={setCustomerPhone} placeholder={c.phone} placeholderTextColor="#bcb0a5" accessibilityLabel={c.phone} keyboardType="phone-pad" autoComplete="tel" textContentType="telephoneNumber" returnKeyType="done" />
              </View>}
              <TouchableOpacity accessibilityRole="link" onPress={() => void Linking.openURL(PRIVACY_POLICY_URL + '?lang=' + lang)}><Text style={[styles.privacyLink, isRtl && styles.textRtl]}>{c.privacyLink}</Text></TouchableOpacity>
              {customerAccountMode === 'signup' && <TouchableOpacity accessibilityRole="link" onPress={() => void Linking.openURL(TERMS_OF_SERVICE_URL + '?lang=' + lang)}><Text style={[styles.privacyLink, isRtl && styles.textRtl]}>{generalCopy[lang].terms}</Text></TouchableOpacity>}
              {customerAccountMode === 'signup' && <TouchableOpacity style={[styles.consentRow, isRtl && styles.rowRtl]} onPress={() => setCustomerConsent(!customerConsent)}>
                  <View style={styles.checkbox}>{customerConsent ? <Text style={styles.checkmark}>✓</Text> : null}</View>
                  <Text style={[styles.consentText, isRtl && styles.textRtl]}>{c.consent}</Text>
                </TouchableOpacity>}
              {accountMessage ? <Text style={[styles.customerHint, isRtl && styles.textRtl]}>{accountMessage}</Text> : null}
              {customerError ? <Text style={[styles.customerError, isRtl && styles.textRtl]}>{customerError}</Text> : null}
              {resendConfirmationAvailable && <TouchableOpacity disabled={savingCustomer} onPress={() => void requestCustomerConfirmation()}><Text style={[styles.privacyLink, isRtl && styles.textRtl]}>{authText.resendConfirmation}</Text></TouchableOpacity>}
              <TouchableOpacity disabled={savingCustomer} style={[styles.customerSave, savingCustomer && styles.customerSaveDisabled]} onPress={saveCustomerDetails}><Text style={styles.customerSaveText}>{savingCustomer ? '…' : customerAccountMode === 'signup' ? c.create : c.signIn}</Text></TouchableOpacity>
              <TouchableOpacity style={styles.customerSkip} onPress={dismissCustomerPrompt}><Text style={[styles.customerSkipText, isRtl && styles.textRtl]}>{c.skip}</Text></TouchableOpacity>
            </>}
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>
      <CustomerOnboarding visible={onboardingVisible || welcomeLanguageVisible} choosingLanguage={welcomeLanguageVisible}
        lang={lang} onLanguage={changeLanguage} onContinue={startWelcomeGuide} onClose={closeOnboarding} />
      <CustomerReportModal visible={reportVisible} onClose={() => setReportVisible(false)} lang={lang} />
      <Modal visible={generalPage !== null} transparent animationType="fade" onRequestClose={() => setGeneralPage(null)}>
        <View style={styles.customerBackdrop}>
          <TouchableOpacity style={StyleSheet.absoluteFill} accessible={false} activeOpacity={1} onPress={() => setGeneralPage(null)} />
          <View style={[styles.customerCard, styles.generalModal]}>
            {generalPage && <>
              <Text style={[styles.customerTitle, isRtl && styles.textRtl]}>{generalCopy[lang][generalPage]}</Text>
              <Text style={[styles.customerMessage, isRtl && styles.textRtl]}>{generalCopy[lang][generalPage + 'Body' as 'helpBody' | 'partnerBody' | 'termsBody']}</Text>
              {generalPage === 'terms' ? <TouchableOpacity style={styles.customerSave} onPress={() => void Linking.openURL(TERMS_OF_SERVICE_URL + '?lang=' + lang)}><Text style={styles.customerSaveText}>{generalCopy[lang].terms}</Text></TouchableOpacity> :
                <TouchableOpacity style={styles.customerSave} onPress={() => void Linking.openURL('https://wa.me/' + SHOP_WHATSAPP + '?text=' + encodeURIComponent(generalCopy[lang][generalPage === 'help' ? 'helpMessage' : 'partnerMessage'])).catch(() => setGeneralError(profileText.error))}><Text style={styles.customerSaveText}>WhatsApp</Text></TouchableOpacity>}
              {generalError ? <Text style={styles.customerError}>{generalError}</Text> : null}
              <TouchableOpacity style={styles.customerSkip} onPress={() => setGeneralPage(null)}><Text style={styles.customerSkipText}>{profileText.cancel}</Text></TouchableOpacity>
            </>}
          </View>
        </View>
      </Modal>
      <Modal visible={deleteVisible} transparent animationType="fade" onRequestClose={() => { if (!deletingAccount) setDeleteVisible(false); }}>
        <View style={[styles.customerBackdrop, styles.profileBackdrop]}>
          <TouchableOpacity style={StyleSheet.absoluteFill} accessible={false} activeOpacity={1} onPress={() => { if (!deletingAccount) setDeleteVisible(false); }} />
          <View style={styles.profilePasswordCard}>
            <Text style={[styles.profileTitle, isRtl && styles.textRtl]}>{deletionCopy[lang].title}</Text>
            <Text style={[styles.explain, isRtl && styles.textRtl]}>{deletionCopy[lang].warning}</Text>
            {deleteError ? <Text accessibilityRole="alert" style={styles.customerError}>{deleteError}</Text> : null}
            <TouchableOpacity accessibilityRole="button" disabled={deletingAccount} style={[styles.customerSave, { backgroundColor: '#a83229' }, deletingAccount && styles.customerSaveDisabled]} onPress={() => void confirmDeleteCustomer()}><Text style={styles.customerSaveText}>{deletingAccount ? '…' : deletionCopy[lang].title}</Text></TouchableOpacity>
            <TouchableOpacity disabled={deletingAccount} style={styles.customerSkip} onPress={() => setDeleteVisible(false)}><Text style={styles.customerSkipText}>{deletionCopy[lang].cancel}</Text></TouchableOpacity>
          </View>
        </View>
      </Modal>
      <Modal visible={profileVisible} transparent animationType="fade" onRequestClose={() => setProfileVisible(false)}>
        <View style={[styles.customerBackdrop, styles.profileBackdrop]}>
          <BlurView pointerEvents="none" tint="dark" intensity={68} style={StyleSheet.absoluteFill} />
          <View pointerEvents="none" style={styles.profileBackdropShade} />
          <TouchableOpacity style={StyleSheet.absoluteFill} accessible={false} activeOpacity={1} onPress={() => { if (!savingProfile) setProfileVisible(false); }} />
          <ScrollView style={styles.customerModalScroll} contentContainerStyle={styles.profileCard} automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled">
            <View style={styles.profileHeadingRow}>
            <TouchableOpacity disabled={savingProfile} accessibilityRole="button" accessibilityLabel={profileText.photo} style={[styles.profilePhotoButton, { backgroundColor: '#d9c18c' }]} onPress={() => void changeProfilePhoto()}>
              {displayAvatarUrl ? <Image source={{ uri: displayAvatarUrl }} style={styles.profilePhoto} /> : <View style={styles.profilePersonMark} accessible={false}><View style={styles.profilePersonHead} /><View style={styles.profilePersonBody} /></View>}
              </TouchableOpacity>
              <View style={styles.profileHeadingCopy}>
                <Text style={[styles.profileTitle, isRtl && styles.textRtl]}>{customerProfile?.name || profileText.title}</Text>
                <TouchableOpacity disabled={savingProfile} onPress={() => void changeProfilePhoto()}><Text style={styles.profilePhotoLink}>{savingProfile ? '…' : profileText.photo}</Text></TouchableOpacity>
              </View>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel={profileText.cancel} style={styles.profileCloseIcon} onPress={() => setProfileVisible(false)}><Text style={styles.profileCloseIconText}>×</Text></TouchableOpacity>
            </View>
            <Text style={[styles.profileSectionTitle, isRtl && styles.textRtl]}>{profileText.edit}</Text>
            <Text style={[styles.profileLabel, isRtl && styles.textRtl]}>{profileText.name}</Text>
            <TextInput style={[styles.customerInput, isRtl && styles.textRtl]} value={profileName} onChangeText={setProfileName} placeholderTextColor="#bcb0a5" placeholder={profileText.name} autoCapitalize="words" />
            <Text style={[styles.profileLabel, isRtl && styles.textRtl]}>{profileText.email}</Text>
            <TextInput style={[styles.customerInput, isRtl && styles.textRtl]} value={profileEmail} onChangeText={setProfileEmail} placeholderTextColor="#bcb0a5" placeholder={profileText.email} keyboardType="email-address" autoCapitalize="none" />
            <TouchableOpacity disabled={savingProfile} style={styles.profileEmailAction} onPress={() => void changeProfileEmail()}><Text style={styles.profilePhotoLink}>{savingProfile ? '…' : profileText.changeEmail}</Text></TouchableOpacity>
            <Text style={[styles.profileLabel, isRtl && styles.textRtl]}>{profileText.phone}</Text>
            <TextInput style={[styles.customerInput, isRtl && styles.textRtl]} value={profilePhone} onChangeText={setProfilePhone} placeholderTextColor="#bcb0a5" placeholder={profileText.phone} keyboardType="phone-pad" />
            {profileMessage ? <Text style={[styles.profileSuccess, isRtl && styles.textRtl]}>{profileMessage}</Text> : null}
            {profileError ? <Text style={[styles.customerError, isRtl && styles.textRtl]}>{profileError}</Text> : null}
            <TouchableOpacity disabled={savingProfile} style={[styles.customerSave, savingProfile && styles.customerSaveDisabled]} onPress={() => void saveProfile()}><Text style={styles.customerSaveText}>{savingProfile ? '…' : profileText.save}</Text></TouchableOpacity>
            <TouchableOpacity accessibilityRole="button" style={[styles.profilePasswordAction, isRtl && styles.rowRtl]} onPress={() => { setProfilePassword(''); setProfileError(''); setProfileMessage(''); setProfileVisible(false); setProfilePasswordVisible(true); }}>
              <View style={styles.lockMark} accessible={false}><View style={styles.lockShackle} /><View style={styles.lockBody}><View style={styles.lockKeyhole} /></View></View>
              <Text style={[styles.profilePasswordActionText, isRtl && styles.textRtl]}>{profileText.password}</Text>
              <Text style={styles.profilePasswordChevron}>{isRtl ? '‹' : '›'}</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </Modal>
      <Modal visible={profilePasswordVisible} transparent animationType="slide" onRequestClose={() => { setProfilePasswordVisible(false); setProfileError(''); setProfileMessage(''); setProfileVisible(true); }}>
        <View style={[styles.customerBackdrop, styles.profileBackdrop]}>
          <BlurView pointerEvents="none" tint="dark" intensity={68} style={StyleSheet.absoluteFill} />
          <View pointerEvents="none" style={styles.profileBackdropShade} />
          <TouchableOpacity style={StyleSheet.absoluteFill} accessible={false} activeOpacity={1} onPress={() => { if (!savingProfilePassword) { setProfilePassword(""); setProfilePasswordVisible(false); setProfileError(""); setProfileMessage(""); setProfileVisible(true); } }} />
          <View style={styles.profilePasswordCard}>
            <View style={[styles.profilePasswordHeading, isRtl && styles.rowRtl]}>
              <Text style={[styles.profileTitle, isRtl && styles.textRtl]}>{profileText.password}</Text>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel={profileText.cancel} style={styles.profileCloseIcon} onPress={() => { setProfilePasswordVisible(false); setProfileError(''); setProfileMessage(''); setProfileVisible(true); }}><Text style={styles.profileCloseIconText}>×</Text></TouchableOpacity>
            </View>
            <Text style={[styles.profileLabel, isRtl && styles.textRtl]}>{profileText.newPassword}</Text>
            <PasswordInput lang={lang} value={profilePassword} onChangeText={(value) => { setProfilePassword(value); setProfileError(''); setProfileMessage(''); }} placeholderTextColor="#bcb0a5" placeholder={profileText.newPassword} accessibilityLabel={profileText.newPassword} textContentType="newPassword" autoComplete="new-password" />
            {profileMessage ? <Text style={[styles.profileSuccess, isRtl && styles.textRtl]}>{profileMessage}</Text> : null}
            {profileError ? <Text style={[styles.customerError, isRtl && styles.textRtl]}>{profileError}</Text> : null}
            <TouchableOpacity disabled={savingProfilePassword || profilePassword.length < 6} style={[styles.customerSave, (savingProfilePassword || profilePassword.length < 6) && styles.customerSaveDisabled]} onPress={() => void saveProfilePassword()}><Text style={styles.customerSaveText}>{savingProfilePassword ? '…' : profileText.updatePassword}</Text></TouchableOpacity>
            <TouchableOpacity style={styles.customerSkip} onPress={() => { setProfilePasswordVisible(false); setProfilePassword(''); setProfileError(''); setProfileMessage(''); setProfileVisible(true); }}><Text style={[styles.customerSkipText, isRtl && styles.textRtl]}>{profileText.cancel}</Text></TouchableOpacity>
          </View>
        </View>
      </Modal>
      <Modal visible={nutritionProduct !== null} transparent animationType="fade" onRequestClose={() => setNutritionProduct(null)}>
        <View style={[styles.nutritionBackdrop, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 12 }]}>
          <TouchableOpacity style={StyleSheet.absoluteFill} accessible={false} activeOpacity={1} onPress={() => setNutritionProduct(null)} />
          <ScrollView style={styles.customerModalScroll} contentContainerStyle={styles.nutritionCard}>
            <Text style={[styles.nutritionTitle, isRtl && styles.textRtl]}>{nutritionProduct ? label(nutritionProduct) : ''}</Text>
            <Text style={[styles.nutritionSubtitle, isRtl && styles.textRtl]}>{allergenCopy[lang].title}</Text>
            <Text style={[styles.nutritionEstimateNote, isRtl && styles.textRtl]}>{nutritionProduct?.allergens == null ? allergenCopy[lang].unknown : nutritionProduct.allergens.length ? nutritionProduct.allergens.map(key => allergenLabels[key][lang]).join(' · ') : allergenCopy[lang].none}</Text>
            <Text style={[styles.nutritionEstimateNote, isRtl && styles.textRtl]}>{allergenCopy[lang].note}</Text>
            <Text style={[styles.nutritionSubtitle, isRtl && styles.textRtl]}>{nutritionCopy[lang].title}</Text>
            <Text style={[styles.nutritionBasis, isRtl && styles.textRtl]}>{nutritionProduct?.nutrition_basis ? nutritionCopy[lang].basisLabel.replace('{basis}', nutritionProduct.nutrition_basis) : nutritionCopy[lang].basisMissing}</Text>
            <Text style={[styles.nutritionEstimateNote, isRtl && styles.textRtl]}>{nutritionCopy[lang].estimateNote}</Text>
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
      <ShopAdmin visible={isShopOwner && shopAdminVisible} onClose={() => setShopAdminVisible(false)} lang={lang} passwordSetup={shopAdminPasswordSetup} onPasswordSetupComplete={() => setShopAdminPasswordSetup(false)} />
    </SafeAreaView>
  );
}

const paymentStyles = StyleSheet.create({
  paymentOptions: { marginTop: 5, gap: 8 },
  paymentBalanceNotice: { color: '#e0bb90', fontSize: 11, lineHeight: 16, marginTop: 3 },
  paymentOption: { minHeight: 54, paddingHorizontal: 13, paddingVertical: 10, borderWidth: 1, borderColor: '#51474a', borderRadius: 12, backgroundColor: '#252223' },
  paymentOptionSelected: { borderWidth: 2, borderColor: '#e0bb90', backgroundColor: '#30282b' },
  paymentOptionTitle: { color: '#f4eadb', fontSize: 13, fontWeight: '800' },
  paymentOptionDescription: { color: '#bbb0a6', fontSize: 10, lineHeight: 14, marginTop: 3 },
});

const styles = StyleSheet.create({
  restaurantLogo: { width: 36, height: 36, borderRadius: 9, backgroundColor: '#14151d' },
  profilePersonMark: { width: 34, height: 36, alignItems: 'center', justifyContent: 'center' },
  profilePersonHead: { width: 15, height: 15, borderRadius: 8, borderWidth: 2, borderColor: '#29232b' },
  profilePersonBody: { width: 29, height: 15, borderTopLeftRadius: 15, borderTopRightRadius: 15, borderWidth: 2, borderColor: '#29232b', marginTop: 3 },
  guestAccountBar: { minHeight: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', paddingHorizontal: 16 }, guestAccountLink: { color: '#d8b28e', fontSize: 12, fontWeight: '800', paddingVertical: 12 }, disabled: { opacity: 0.48 }, membershipPaymentSummary: { marginTop: 9, padding: 12, gap: 5, backgroundColor: '#30282b', borderRadius: 10 },
  customerAccountBar: { width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, gap: 8 }, accountActions: { flexDirection: 'row', alignItems: 'center', gap: 12 }, customerDelete: { color: '#b64a3b', fontSize: 11, fontWeight: '700', paddingVertical: 10 }, customerSignOut: { color: '#d8b28e', fontSize: 11, fontWeight: '700', paddingVertical: 10 }, deleteAccountCard: { alignSelf: 'center', width: '100%', maxWidth: 440, backgroundColor: '#1d1b1c', borderRadius: 22, padding: 22 }, deleteConfirmButton: { minHeight: 48, borderRadius: 11, backgroundColor: '#a93226', justifyContent: 'center', alignItems: 'center', marginTop: 10 }, accountModeRow: { flexDirection: 'row', gap: 7, marginTop: 6 }, accountModeButton: { flex: 1, minHeight: 40, borderWidth: 1, borderColor: '#51474a', borderRadius: 9, paddingHorizontal: 8, justifyContent: 'center', alignItems: 'center' }, accountModeSelected: { backgroundColor: '#29232b', borderColor: '#29232b' }, accountModeText: { color: '#ded1c3', fontSize: 10, fontWeight: '700', textAlign: 'center' }, accountModeTextSelected: { color: '#f4e7ca' },
  safe: { flex: 1, backgroundColor: '#111011' }, page: { paddingHorizontal: 14, paddingBottom: 126, backgroundColor: '#111011', alignItems: 'center' }, pageContent: { width: '100%', maxWidth: 1180, alignSelf: 'center' }, centeredSection: { width: '100%', maxWidth: 1180, alignSelf: 'center', marginHorizontal: 0 }, rowRtl: { flexDirection: 'row-reverse' }, textRtl: { textAlign: 'right', writingDirection: 'rtl' },
  customerGreeting: { color: '#d8b28e', fontSize: 13, fontWeight: '700', marginTop: 16, marginHorizontal: 16 }, customerBackdrop: { flex: 1, backgroundColor: 'rgba(25,20,25,0.62)', justifyContent: 'center', paddingHorizontal: 18, paddingVertical: 12 }, customerModalScroll: { width: '100%', maxWidth: 480, maxHeight: '100%', alignSelf: 'center', flexGrow: 0 }, customerCard: { width: '100%', backgroundColor: '#1d1b1c', borderRadius: 22, padding: 20 }, customerTitle: { color: '#f4eadb', fontSize: 23, fontWeight: '800', textAlign: 'center' }, customerMessage: { color: '#bbb0a6', fontSize: 13, lineHeight: 20, textAlign: 'center', marginTop: 9, marginBottom: 16 }, privacyBody: { textAlign: 'left', marginTop: 18 }, customerField: { marginTop: 9 }, customerFieldLabel: { color: '#ded1c3', fontSize: 12, fontWeight: '700' }, customerInput: { minHeight: 46, backgroundColor: '#252223', borderWidth: 1, borderColor: '#51474a', borderRadius: 10, paddingHorizontal: 12, marginTop: 9, color: '#f4eadb', fontSize: 14 }, customerAuthInput: { marginTop: 5 }, customerHint: { color: '#bcb0a5', fontSize: 11, marginTop: 8 }, privacyLink: { color: '#e0bb90', textDecorationLine: 'underline', fontSize: 11, fontWeight: '700', marginTop: 12 }, consentRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginTop: 11 }, checkbox: { width: 21, height: 21, borderRadius: 5, borderWidth: 1, borderColor: '#9e8968', backgroundColor: '#252223', alignItems: 'center', justifyContent: 'center' }, checkmark: { color: '#f4eadb', fontWeight: '900' }, consentText: { flex: 1, color: '#ded1c3', fontSize: 11, lineHeight: 17 }, customerError: { color: '#ffa598', fontSize: 11, marginTop: 10, lineHeight: 16 }, customerSave: { minHeight: 46, backgroundColor: '#55434e', borderRadius: 11, justifyContent: 'center', alignItems: 'center', marginTop: 17 }, customerSaveDisabled: { opacity: 0.6 }, customerSaveText: { color: '#f4e7ca', fontSize: 13, fontWeight: '800' }, customerSkip: { paddingVertical: 13, alignItems: 'center' }, customerSkipText: { color: '#e0bb90', fontSize: 12, fontWeight: '700' },
  membershipBox: { marginHorizontal: 16, padding: 18, marginTop: 16, marginBottom: 10, borderRadius: 18, backgroundColor: '#1d1b1c', borderWidth: 1, borderColor: '#393234' }, membershipActionButtons: { flexDirection: 'row', gap: 10, marginTop: 14 }, membershipActionButton: { flex: 1, minHeight: 46, borderRadius: 11, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 }, membershipChangeButton: { backgroundColor: '#b86b3c' }, membershipCancelButton: { backgroundColor: '#332729', borderWidth: 1, borderColor: '#75483d' }, membershipActionButtonText: { color: '#fff2df', fontSize: 12, fontWeight: '800', textAlign: 'center' }, membershipCancelButtonText: { color: '#efb0a5', fontSize: 12, fontWeight: '800', textAlign: 'center' }, membershipActionPanel: { marginTop: 14, padding: 13, borderRadius: 13, backgroundColor: '#272425', borderWidth: 1, borderColor: '#423b3d' }, membershipActionTitle: { color: '#f1e4d4', fontSize: 14, fontWeight: '800', marginBottom: 6 }, membershipActionNote: { color: '#c9bbb0', fontSize: 12, lineHeight: 18 }, membershipKeepButton: { minHeight: 42, justifyContent: 'center', alignItems: 'center', marginTop: 6 }, membershipKeepText: { color: '#d8b28e', fontSize: 12, fontWeight: '700' }, membershipCancelSubmit: { backgroundColor: '#9e382e' }, planDisabled: { opacity: 0.62 }, coinHistoryBox: { marginTop: 12, padding: 12, borderRadius: 12, backgroundColor: '#272425', borderWidth: 1, borderColor: '#423b3d' }, coinHistoryHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }, coinHistoryTitle: { color: '#f1e4d4', fontSize: 13, fontWeight: '800', flex: 1 }, coinHistoryAction: { color: '#d89a6b', fontSize: 11, fontWeight: '800', padding: 6 }, coinHistoryDay: { borderTopWidth: 1, borderTopColor: '#423b3d', marginTop: 8, paddingTop: 8 }, coinHistoryDayTitle: { color: '#d8b28e', fontSize: 12, fontWeight: '800' }, coinHistoryMuted: { color: '#bdb0a6', fontSize: 11, lineHeight: 16 }, coinHistoryEntry: { borderTopWidth: 1, borderTopColor: '#383335', marginTop: 7, paddingTop: 7, gap: 3 }, customerOrderCard: { marginTop: 11, padding: 12, borderRadius: 12, backgroundColor: '#272425', borderWidth: 1, borderColor: '#423b3d', gap: 4 }, customerOrderTitle: { color: '#f1e4d4', fontSize: 12, fontWeight: '800', lineHeight: 18 }, subscribeButton: { marginTop: 13, minHeight: 44, paddingHorizontal: 15, borderRadius: 11, backgroundColor: '#b86b3c', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, subscribeButtonText: { color: '#fff2df', fontSize: 13, fontWeight: '800' }, subscribeArrow: { color: '#f4d0a6', fontSize: 23, fontWeight: '700' }, skipButton: { paddingVertical: 13, alignItems: 'center' }, skipText: { color: '#c99468', fontSize: 12, fontWeight: '700', textDecorationLine: 'underline' },
  cartItemRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: '#393234' }, cartItemImage: { width: 58, height: 58, borderRadius: 10, backgroundColor: '#332f30' }, cartItemInfo: { flex: 1, gap: 5 }, cartItemName: { color: '#f1e4d4', fontSize: 13, fontWeight: '800' }, cartItemPrice: { color: '#d8b28e', fontSize: 12, fontWeight: '700' }, cartItemQuantity: { flexDirection: 'row', alignItems: 'center', gap: 7 }, cartActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 16, alignItems: 'stretch' }, cartClearButton: { flexGrow: 1, flexBasis: 125, minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: '#75534c', backgroundColor: '#2c2324', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 }, cartReviewButton: { flexGrow: 1, flexBasis: 125, minHeight: 48, borderRadius: 12, backgroundColor: '#dfbd81', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 }, cartReviewText: { color: '#29232b', fontSize: 14, fontWeight: '800', textAlign: 'center' }, cartClearConfirmButton: { flex: 1, minHeight: 44, borderRadius: 10, backgroundColor: '#9e382e', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 }, cartClearText: { color: '#efb0a5', fontSize: 12, fontWeight: '800', textAlign: 'center' }, cartConfirmBox: { marginTop: 14, padding: 12, borderRadius: 12, backgroundColor: '#272425' }, cartConfirmActions: { flexDirection: 'row', gap: 8, marginTop: 8 }, cartKeepButton: { flex: 1, minHeight: 44, borderRadius: 10, backgroundColor: '#3b3435', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 }, cartKeepText: { color: '#f1e4d4', fontSize: 12, fontWeight: '700', textAlign: 'center' },
  hero: { minHeight: 280, justifyContent: 'space-between', overflow: 'hidden', borderRadius: 22, backgroundColor: '#1b1918', paddingHorizontal: 22, paddingTop: 16, paddingBottom: 19 }, heroImage: { opacity: 0.9, borderRadius: 22, transform: [{ scale: 1.08 }] }, heroShade: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(13,12,12,0.42)' },
  topline: { flexDirection: 'row', alignItems: 'center', gap: 9 }, mark: { color: '#29232b', backgroundColor: '#d9c18c', width: 34, height: 34, textAlign: 'center', textAlignVertical: 'center', borderRadius: 17, fontWeight: '800' },
  brandSmall: { color: '#e5d7b6', fontSize: 10, fontWeight: '700', letterSpacing: 1.2, flex: 1 }, languages: { flexDirection: 'row', gap: 5 }, lang: { color: '#a9a2a3', paddingHorizontal: 5, paddingVertical: 6, fontSize: 10, fontWeight: '700' }, langOn: { color: '#29232b', backgroundColor: '#d9c18c', borderRadius: 5, overflow: 'hidden' }, profileAvatarButton: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#d9c18c', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderWidth: 1, borderColor: '#f0d99c' }, profileAvatar: { width: '100%', height: '100%', borderRadius: 18 }, profileAvatarText: { color: '#29232b', fontSize: 16, fontWeight: '800' },
  title: { color: '#fff0d6', fontSize: 38, fontWeight: '900', letterSpacing: -1.1, marginTop: 12, lineHeight: 40, maxWidth: 320 }, tagline: { color: '#f0e5d8', marginTop: 8, fontSize: 14 }, heroBottom: { marginTop: 16, flexDirection: 'row', justifyContent: 'space-between' }, open: { color: '#e7a36f', fontSize: 10, fontWeight: '800', letterSpacing: 1 }, time: { color: '#e0d5c6', fontSize: 11 },
  homeShortcuts: { gap: 10, marginTop: 14 }, homeShortcut: { minHeight: 76, position: 'relative', justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 12, paddingRight: 45, borderRadius: 16, borderWidth: 1, borderColor: '#393234', backgroundColor: '#1d1b1c' }, homeShortcutTitle: { color: '#f1e4d4', fontSize: 15, fontWeight: '800' }, homeShortcutHint: { color: '#bdb0a6', fontSize: 11, marginTop: 5 }, homeShortcutArrow: { position: 'absolute', right: 16, top: 20, color: '#d8b28e', fontSize: 27, fontWeight: '600' },
  customerPageHeader: { minHeight: 68, marginHorizontal: 16, marginTop: 10, marginBottom: 8, paddingHorizontal: 18, borderRadius: 16, backgroundColor: '#1d1b1c', borderWidth: 1, borderColor: '#393234', justifyContent: 'center' }, customerPageTitle: { color: '#f1e4d4', fontSize: 22, fontWeight: '800' },
  generalIcon: { color: '#d8b28e', fontSize: 20, fontWeight: '700', width: 24, textAlign: 'center' }, generalLogout: { minHeight: 44, borderRadius: 12, borderWidth: 1, borderColor: '#625458', justifyContent: 'center', alignItems: 'center', marginVertical: 12 }, generalLogoutText: { color: '#f1e4d4', fontWeight: '800', fontSize: 13 }, generalModal: { alignSelf: 'center', maxWidth: 440 },
  profilePage: { width: '100%', maxWidth: 720, alignSelf: 'center', paddingHorizontal: 16, gap: 12 }, profileSummaryCard: { minHeight: 92, flexDirection: 'row', alignItems: 'center', gap: 13, padding: 15, borderRadius: 16, borderWidth: 1, borderColor: '#393234', backgroundColor: '#1d1b1c' }, profilePageAvatarButton: { width: 58, height: 58, borderRadius: 29, backgroundColor: '#d9c18c', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }, profilePageAvatar: { width: '100%', height: '100%', borderRadius: 29 }, profilePageAvatarInitial: { color: '#29232b', fontSize: 25, fontWeight: '800' }, profileSummaryCopy: { flex: 1, gap: 5 }, profileSummaryName: { color: '#f1e4d4', fontSize: 17, fontWeight: '800' }, profileSummaryEmail: { color: '#bdb0a6', fontSize: 12 }, accountPageCard: { paddingHorizontal: 15, paddingTop: 13, paddingBottom: 4, borderRadius: 16, borderWidth: 1, borderColor: '#393234', backgroundColor: '#1d1b1c' }, accountPageSection: { color: '#d8b28e', fontSize: 12, fontWeight: '800', marginBottom: 4 }, accountPageRow: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, borderTopWidth: 1, borderTopColor: '#393234' }, accountPageRowText: { flex: 1, color: '#f1e4d4', fontSize: 13, fontWeight: '700' }, accountPageChevron: { color: '#bdb0a6', fontSize: 22, lineHeight: 24 }, accountPageDeleteRow: { marginTop: 3 }, accountPageDeleteText: { color: '#e28c7f' },
  section: { color: '#f4eadb', fontSize: 22, fontWeight: '800', marginTop: 12, marginBottom: 8 }, explain: { color: '#bbb0a6', fontSize: 12, lineHeight: 18 }, plans: { flexDirection: 'row', gap: 12, marginTop: 15 }, plan: { flex: 1, borderRadius: 15, backgroundColor: '#282526', padding: 16, borderWidth: 1, borderColor: '#454042' }, planDark: { backgroundColor: '#77462e', borderColor: '#77462e' }, planSelected: { backgroundColor: '#77462e', borderWidth: 2, borderColor: '#e5a56e' }, planName: { color: '#c5b7a9', fontSize: 12, fontWeight: '700' }, price: { color: '#f6eadb', fontSize: 23, fontWeight: '800', marginTop: 7 }, currency: { fontSize: 13 }, planFoot: { color: '#baa998', fontSize: 9, marginTop: 7, letterSpacing: 0.5 }, light: { color: '#fff0df' }, renewal: { marginTop: 15, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, renewalTitle: { color: '#d5c4b5', fontSize: 12, fontWeight: '700', marginTop: 18, marginBottom: 8 },
  orderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14, marginHorizontal: 18 }, modeToggle: { flexDirection: 'row', backgroundColor: '#292627', padding: 3, borderRadius: 9, marginTop: 10 }, modeButton: { paddingHorizontal: 9, paddingVertical: 7, borderRadius: 7 }, modeActive: { backgroundColor: '#b86b3c' }, modeText: { color: '#c0b5ac', fontSize: 10, fontWeight: '700' }, modeTextActive: { color: '#fff1df' },
  menuStateBox: { alignItems: 'center', paddingVertical: 28 }, menuState: { color: '#bdb2a9', fontSize: 13, textAlign: 'center', paddingVertical: 20 }, menuRetry: { color: '#d69a6b', textDecorationLine: 'underline', fontSize: 13, fontWeight: '700', padding: 10 },
  categorySection: { marginHorizontal: 16, marginTop: 16 }, category: { color: '#d99a6c', fontSize: 13, fontWeight: '800', marginTop: 8, marginBottom: 12, letterSpacing: 1 }, productGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12 }, productCard: { width: '48%', overflow: 'hidden', borderRadius: 14, backgroundColor: '#1e1c1d', borderWidth: 1, borderColor: '#373234', marginBottom: 2 }, productPhoto: { width: '100%', height: 126, backgroundColor: '#2c2828' }, productPhotoPlaceholder: { width: '100%', height: 104, backgroundColor: '#2c2828', alignItems: 'center', justifyContent: 'center', gap: 5 }, productPhotoPlaceholderMark: { color: '#a99b8c', fontSize: 25 }, productPhotoPlaceholderText: { color: '#bdb0a6', fontSize: 11 }, productCardBody: { minHeight: 84, paddingHorizontal: 11, paddingTop: 10, paddingBottom: 6, justifyContent: 'space-between' }, productName: { color: '#f3e7d8', fontSize: 13, lineHeight: 18, fontWeight: '700' }, productSub: { color: '#d89a6b', fontSize: 12, marginTop: 6, fontWeight: '700' }, nutritionLink: { alignSelf: 'flex-start', marginTop: 7, paddingVertical: 2 }, nutritionLinkText: { color: '#d5b08e', fontSize: 10, fontWeight: '700', textDecorationLine: 'underline' }, productActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 7, paddingHorizontal: 10, paddingBottom: 10 }, quantityButton: { width: 28, height: 28, borderRadius: 9, backgroundColor: '#413b3c', justifyContent: 'center', alignItems: 'center' }, quantityButtonText: { color: '#f3e7d8', fontWeight: '800', fontSize: 17 }, quantityText: { color: '#f3e7d8', minWidth: 16, textAlign: 'center', fontWeight: '700' }, addButton: { width: 33, height: 33, borderRadius: 11, backgroundColor: '#b86b3c', justifyContent: 'center', alignItems: 'center' }, addText: { color: '#fff1df', fontWeight: '800', fontSize: 17 },
  nutritionBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.78)', justifyContent: 'center', padding: 18 }, nutritionCard: { alignSelf: 'center', width: '100%', maxWidth: 520, backgroundColor: '#1d1b1c', borderWidth: 1, borderColor: '#4b4142', borderRadius: 18, padding: 20 }, nutritionTitle: { color: '#f5eadb', fontSize: 21, fontWeight: '800' }, nutritionSubtitle: { color: '#d99a6c', fontSize: 14, fontWeight: '700', marginTop: 6 }, nutritionBasis: { color: '#bdb0a6', fontSize: 11, marginTop: 7, marginBottom: 4 }, nutritionEstimateNote: { color: '#988b80', fontSize: 10, lineHeight: 15, marginBottom: 8 }, nutritionRow: { minHeight: 38, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#383335', gap: 10 }, nutritionLabel: { color: '#e5d8ca', fontSize: 12, flex: 1 }, nutritionValue: { color: '#c4b8ac', fontSize: 12, textAlign: 'right' },
  address: { marginTop: 16, marginHorizontal: 16, marginBottom: 10, padding: 17, backgroundColor: '#1d1b1c', borderWidth: 1, borderColor: '#393234', borderRadius: 16 }, addressTitle: { color: '#f1e4d4', fontWeight: '800', fontSize: 12, letterSpacing: 0.8 }, addressText: { color: '#bdb0a6', fontSize: 12, lineHeight: 17, marginTop: 7 }, adminLink: { alignSelf: 'flex-end', minHeight: 36, marginTop: 8, paddingVertical: 8, paddingHorizontal: 2, justifyContent: 'center' }, adminLinkText: { color: '#d8b28e', fontSize: 11, fontWeight: '700', textDecorationLine: 'underline' },
  cartBar: { backgroundColor: '#29232b', paddingHorizontal: 22, paddingVertical: 11, minHeight: 64, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, cartBarFrame: { width: '96%', maxWidth: 1180, alignSelf: 'center', borderRadius: 14, marginBottom: 10 }, cartBarAboveTabs: { marginBottom: 78 }, cartLabel: { color: '#eee1c8', fontSize: 12, fontWeight: '700' }, checkoutButton: { backgroundColor: '#d9c18c', borderRadius: 10, paddingHorizontal: 16, paddingVertical: 10 }, checkoutButtonText: { color: '#29232b', fontSize: 12, fontWeight: '800' }, checkoutOverlay: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, backgroundColor: 'rgba(25,20,25,0.65)', justifyContent: 'flex-end' }, checkoutCard: { maxHeight: '82%', backgroundColor: '#1d1b1c', borderTopLeftRadius: 24, borderTopRightRadius: 24 }, checkoutCardFrame: { width: '96%', maxWidth: 850, alignSelf: 'center', marginBottom: 12, borderRadius: 24 }, checkoutContent: { paddingHorizontal: 22, paddingBottom: 30 }, back: { color: '#e0bb90', fontSize: 13, fontWeight: '700', marginTop: 18 }, checkoutTitle: { color: '#f4eadb', fontSize: 24, fontWeight: '800', marginTop: 16 }, checkoutMode: { color: '#bbb0a6', fontSize: 12, marginTop: 7, marginBottom: 12 }, deliveryAddress: { minHeight: 48, borderWidth: 1, borderColor: '#51474a', borderRadius: 10, backgroundColor: '#252223', padding: 12, color: '#f4eadb', fontSize: 14, marginBottom: 10 }, summaryRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: '#e9e2d8' }, summaryText: { color: '#ded1c3', fontSize: 13 }, totalRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 18, backgroundColor: '#29232b', borderRadius: 12, padding: 16 }, totalText: { color: '#f4e7ca', fontSize: 15, fontWeight: '800' }, setupNote: { color: '#887d73', textAlign: 'center', fontSize: 11, marginTop: 15 }, orderConfirmation: { marginTop: 18, padding: 16, backgroundColor: '#29252b', borderColor: '#66543c', borderWidth: 1, borderRadius: 14 }, orderSuccess: { color: '#f4eadb', fontSize: 15, lineHeight: 22, fontWeight: '700' }, orderNumber: { color: '#dfbd81', fontSize: 13, fontWeight: '700', marginTop: 12 }, orderDueRow: { marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#51443b' }, orderDueLabel: { color: '#e2d4bf', fontSize: 13 }, orderDueAmount: { color: '#f2ce86', fontSize: 21, fontWeight: '800', marginTop: 4 },
  profileCard: { alignSelf: 'center', width: '100%', maxWidth: 480, backgroundColor: '#1d1b1c', borderRadius: 22, padding: 22 }, profileHeadingRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 14 }, profilePhotoButton: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center', backgroundColor: '#e9e1d5', overflow: 'hidden' }, profilePhoto: { width: '100%', height: '100%', borderRadius: 36 }, profilePhotoInitial: { color: '#29232b', fontSize: 30, fontWeight: '800' }, profileHeadingCopy: { flex: 1, gap: 7 }, profileTitle: { color: '#f4eadb', fontSize: 23, fontWeight: '800' }, profilePhotoLink: { color: '#e0bb90', textDecorationLine: 'underline', fontSize: 12, fontWeight: '700' }, profileSectionTitle: { color: '#f4eadb', fontSize: 15, fontWeight: '800', marginTop: 15 }, profileLabel: { color: '#bbb0a6', fontSize: 11, fontWeight: '700', marginTop: 9 }, profileEmailAction: { alignSelf: 'flex-start', paddingTop: 8 }, profileSuccess: { color: '#a9d8ae', fontSize: 12, fontWeight: '700', marginTop: 8 }, profilePasswordAction: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, marginTop: 14, borderRadius: 12, borderWidth: 1, borderColor: '#51474a', backgroundColor: '#252223' }, lockMark: { width: 26, height: 30, alignItems: 'center', justifyContent: 'center' }, lockShackle: { width: 13, height: 12, borderWidth: 2, borderColor: '#e0bb90', borderTopLeftRadius: 7, borderTopRightRadius: 7, borderBottomWidth: 0, marginBottom: -1 }, lockBody: { width: 21, height: 15, borderWidth: 2, borderColor: '#e0bb90', borderRadius: 4, alignItems: 'center', justifyContent: 'center' }, lockKeyhole: { width: 3, height: 5, borderRadius: 2, backgroundColor: '#e0bb90' }, personMark: { width: 22, height: 23, alignItems: 'center', justifyContent: 'center' }, personHead: { width: 9, height: 9, borderRadius: 5, borderWidth: 1.7, borderColor: '#29232b' }, personBody: { width: 18, height: 9, borderTopLeftRadius: 9, borderTopRightRadius: 9, borderWidth: 1.7, borderColor: '#29232b', marginTop: 2 }, profilePasswordActionText: { flex: 1, color: '#f4eadb', fontSize: 13, fontWeight: '700' }, profilePasswordChevron: { color: '#e0bb90', fontSize: 25, lineHeight: 28 }, profilePasswordCard: { alignSelf: 'center', width: '100%', maxWidth: 480, backgroundColor: '#1d1b1c', borderRadius: 22, padding: 22 }, profilePasswordHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 8 }, profileCloseIcon: { width: 44, height: 44, borderRadius: 12, borderWidth: 1, borderColor: '#655441', backgroundColor: '#30292b', alignItems: 'center', justifyContent: 'center' }, profileCloseIconText: { color: '#f4d49b', fontSize: 29, lineHeight: 32, fontWeight: '500' }, profileAccountActions: { gap: 9, marginTop: 15 }, profileAccountButton: { minHeight: 48, borderRadius: 11, paddingHorizontal: 14, justifyContent: 'center', alignItems: 'center', borderWidth: 1 }, profileSwitchButton: { backgroundColor: '#29232b', borderColor: '#29232b' }, profileSwitchText: { color: '#f4e7ca', fontSize: 14, fontWeight: '800', textAlign: 'center' }, profileLogoutButton: { backgroundColor: '#252223', borderColor: '#51474a' }, profileLogoutText: { color: '#f4eadb', fontSize: 14, fontWeight: '800', textAlign: 'center' }, profileDeleteButton: { backgroundColor: '#fff8f6', borderColor: '#e5b7ae' }, profileDeleteText: { color: '#a93226', fontSize: 14, fontWeight: '800', textAlign: 'center' }, profileCloseButton: { backgroundColor: '#eee8df', borderColor: '#e3dace' }, profileCloseText: { color: '#ded1c3', fontSize: 14, fontWeight: '800', textAlign: 'center' },
  profileBackdrop: { backgroundColor: 'rgba(20,16,19,0.24)' }, profileBackdropShade: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(20,16,19,0.18)' },
  pullIndicator: { width: '100%', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }, pullIndicatorText: { color: '#d8b28e', fontSize: 12, fontWeight: '700' },
});
