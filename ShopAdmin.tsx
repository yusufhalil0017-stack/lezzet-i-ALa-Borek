import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Image, Modal, Platform, RefreshControl, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import type { User } from '@supabase/supabase-js';
import { supabase } from './lib/supabase';
import { registerStaffPushDevice, unregisterStaffPushDevice } from './lib/pushNotifications';
import { emptyNutritionFacts, nutritionFields } from './lib/nutrition';
import { getProductImage } from './lib/productImages';
import { usePullToRefresh } from './lib/usePullToRefresh';
import {
  createShopProduct, fetchShopAdminRole, fetchShopMemberships, fetchShopOrders, fetchShopPlans, fetchShopProducts, fetchShopStaff, manageShopStaff,
  getShopAdminAuthRedirectUrl, signInShopAdmin, signOutShopAdmin, updateShopMembership, updateShopOrder,
  updateShopPlan, updateShopProduct, uploadShopProductImage, fetchShopSalesSummary, fetchShopMembershipSummary,
  type ShopSalesSummary, type ShopMembershipSummary, type ShopMembership, type ShopOrder,
  type ShopPlan, type ShopProduct, type ShopAdminRole, type ShopStaffMember,
} from './lib/shopAdmin';

type Lang = 'tr' | 'ar' | 'en';
type Tab = 'home' | 'orders' | 'revenue' | 'products' | 'memberships' | 'customerHistory' | 'plans' | 'staff';

const copy = {
  tr: {
    title: 'Mağaza yönetimi', signIn: 'Personel girişi', email: 'E-posta', password: 'Şifre', enter: 'Giriş yap',
    close: 'Kapat', signOut: 'Çıkış yap', refresh: 'Yenile', loading: 'Yükleniyor…', orders: 'Siparişler', products: 'Ürünler',
    memberships: 'Üyelikler', plans: 'Paketler', noOrders: 'Henüz sipariş yok.', noProducts: 'Ürün yok.', noMemberships: 'Üyelik yok.',
    error: 'İşlem tamamlanamadı. Bağlantıyı kontrol edip tekrar deneyin.', denied: 'Bu hesapta mağaza yönetim yetkisi yok.',
    paymentReceived: 'Mağaza ödemesini alındı olarak işaretle', paid: 'Ödeme alındı', due: 'Mağazada tahsil edilecek',
    paymentMethod: 'Ödeme yöntemi', subscriptionPayment: 'Üyelik bakiyesi', cashPayment: 'Nakit · Üyelik dışı', subscriptionCovered: 'Üyelik bakiyesiyle karşılandı',
    save: 'Değişiklikleri kaydet', saved: 'Kaydedildi', price: 'Fiyat (TL)', daily: 'Günlük ürün hakkı (TL)',
    active: 'Yayında', inactive: 'Gizli', category: 'Kategori', bakery: 'Fırın', dessert: 'Tatlı', drinks: 'İçecek',
    cancelMembership: 'Üyeliği iptal et', pending: 'Ödeme bekliyor', status: 'Durum', pickup: 'Gel-al', delivery: 'Teslimat',
    address: 'Adres', items: 'Ürünler', customer: 'Müşteri', orderNo: 'Sipariş', expires: 'Bitiş', weekly: 'Haftalık', monthly: 'Aylık',
    authRequired: 'Yeni personeli eklemek için İşletme sahibi veya Yönetici hesabıyla giriş yapın.',
    forgotPassword: 'Şifrenizi mi unuttunuz?', resetTitle: 'Personel şifresini sıfırla', sendReset: 'Sıfırlama e-postası gönder', newPassword: 'Yeni şifre',
    resetSent: 'Bu e-posta bir hesaba aitse şifre sıfırlama bağlantısı gönderildi.', passwordChanged: 'Şifre güncellendi. Yeni şifrenizle giriş yapın.',
    backToSignIn: 'Girişe dön', invalidCredentials: 'E-posta veya şifre yanlış. Henüz şifre belirlemediyseniz şifremi unuttum seçeneğini kullanın.',
    emailNotConfirmed: 'Bu e-posta henüz doğrulanmadı. Önce Supabase davet e-postasının en yenisini açın.', resetError: 'Sıfırlama e-postası gönderilemedi. E-postayı kontrol edip tekrar deneyin.',
    salesSummary: 'Gelir özeti', todayRevenue: 'Bugün', yesterdayRevenue: 'Dün', weekRevenue: 'Bu hafta', monthRevenue: 'Bu ay', salesNote: 'Yalnızca mağazada alındığı onaylanan ödemeler · Mağaza saati (İstanbul)',
    home: 'Personel paneli', back: 'Geri', chooseSection: 'Yönetmek istediğiniz bölümü seçin', revenue: 'Gelir ve kasa', ordersDetail: 'Gelen siparişleri inceleyin, ödeme ve hazırlık durumunu yönetin', revenueDetail: 'Bugün, dün, bu hafta ve bu ay tahsil edilen tutarlar', productsDetail: 'Ürün adlarını, fiyatları ve görünürlüğü düzenleyin', membershipsDetail: 'Her üyeyi, bakiyesini ve faturalarını inceleyin', customerHistory: 'Müşteri sipariş geçmişi', customerHistoryDetail: 'Üye olmayan müşterilerin faturalarını ve ödeme yöntemlerini inceleyin', plansDetail: 'Haftalık ve aylık paket fiyatlarını düzenleyin', newOrders: 'Yeni sipariş',
    staff: 'Personel erişimi', staffDetail: 'Personel hesapları ekleyin ve mağaza erişimini yönetin', ownerStaffHelp: 'Sahip, yönetici ve personel ekleyebilir; yönetici/personel erişimini kaldırabilir veya personeli yönetici yapabilir.', managerStaffHelp: 'Yönetici yalnızca personel ekleyebilir ve personel erişimini kaldırabilir.', staffEmail: 'Personelin e-posta adresi', searchStaff: 'Personel ara', addStaff: 'Personel davet et', addManager: 'Yönetici davet et', roleOwner: 'İşletme sahibi', roleManager: 'Yönetici', roleStaff: 'Personel', promoteStaff: 'Yönetici yap', demoteManager: 'Personel yap', roleUpdated: 'Personel rolü güncellendi.', noStaffMatch: 'Eşleşen personel bulunamadı.', removeStaff: 'Erişimi kaldır', removeStaffConfirm: 'Bu kişinin mağaza yönetimi erişimi hemen kaldırılacak. Auth/müşteri hesabı silinmez.', staffInvited: 'Davet gönderildi. Personelden e-postasını kontrol etmesini isteyin.', staffAdded: 'Personel erişimi eklendi.', staffRemoved: 'Mağaza erişimi kaldırıldı.', noStaff: 'Personel hesabı yok.', staffExists: 'Bu hesap zaten personel erişimine sahip.', ownerProtected: 'İşletme sahibinin erişimi buradan kaldırılamaz.',
    membershipSummary: 'Üyelik özeti', totalMemberships: 'Toplam kayıt', activeMembershipCount: 'Aktif', pendingMembershipCount: 'Ödeme bekliyor', otherMembershipCount: 'Tamamlanmış veya iptal edilmiş', startedAt: 'Başlangıç', requestedAt: 'Talep tarihi',
  },
  ar: {
    title: 'إدارة المحل', signIn: 'دخول الموظف', email: 'البريد الإلكتروني', password: 'كلمة المرور', enter: 'تسجيل الدخول',
    close: 'إغلاق', signOut: 'تسجيل الخروج', refresh: 'تحديث', loading: 'جارٍ التحميل…', orders: 'الطلبات', products: 'المنتجات',
    memberships: 'الاشتراكات', plans: 'الباقات', noOrders: 'لا توجد طلبات بعد.', noProducts: 'لا توجد منتجات.', noMemberships: 'لا توجد اشتراكات.',
    error: 'تعذر إكمال العملية. تحقق من الاتصال وحاول مجددًا.', denied: 'هذا الحساب غير مخوّل لإدارة المحل.',
    paymentReceived: 'تأكيد استلام الدفع في المحل', paid: 'تم استلام الدفع', due: 'المبلغ المطلوب في المحل',
    paymentMethod: 'طريقة الطلب', subscriptionPayment: 'رصيد الاشتراك', cashPayment: 'نقدًا · خارج الاشتراك', subscriptionCovered: 'مغطى برصيد الاشتراك',
    save: 'حفظ التغييرات', saved: 'تم الحفظ', price: 'السعر (TL)', daily: 'رصيد المنتجات اليومي (TL)',
    active: 'ظاهر للعملاء', inactive: 'مخفي', category: 'القسم', bakery: 'مخبوزات', dessert: 'حلويات', drinks: 'مشروبات',
    cancelMembership: 'إلغاء الاشتراك', pending: 'بانتظار الدفع', status: 'الحالة', pickup: 'استلام', delivery: 'توصيل',
    address: 'العنوان', items: 'المنتجات', customer: 'العميل', orderNo: 'الطلب', expires: 'ينتهي', weekly: 'أسبوعي', monthly: 'شهري',
    authRequired: 'لإضافة الموظفين، سجّل الدخول بحساب المالك أو المدير ثم افتح إدارة الموظفين.',
    forgotPassword: 'نسيت كلمة المرور؟', resetTitle: 'إعادة تعيين كلمة مرور الموظف', sendReset: 'إرسال رابط التعيين', newPassword: 'كلمة المرور الجديدة',
    resetSent: 'إذا كان لهذا البريد حساب، فقد أُرسل إليه رابط إعادة تعيين كلمة المرور.', passwordChanged: 'تم تحديث كلمة المرور. سجّل الدخول بها الآن.',
    backToSignIn: 'العودة لتسجيل الدخول', invalidCredentials: 'البريد أو كلمة المرور غير صحيحين. إذا لم تعيّن كلمة مرور، استخدم «نسيت كلمة المرور؟».',
    emailNotConfirmed: 'لم يتم تأكيد هذا البريد بعد. افتح أحدث رسالة دعوة من Supabase أولًا.', resetError: 'تعذر إرسال رابط التعيين. تحقق من البريد وحاول مجددًا.',
    salesSummary: 'ملخص الإيرادات', todayRevenue: 'إيراد اليوم', yesterdayRevenue: 'إيراد أمس', weekRevenue: 'إيراد هذا الأسبوع', monthRevenue: 'إيراد هذا الشهر', salesNote: 'يشمل فقط المبالغ التي أكد الموظف استلامها في المحل · توقيت المحل (إسطنبول)',
    home: 'لوحة الموظف الرئيسية', back: 'رجوع', chooseSection: 'اختر القسم الذي تريد إدارته', revenue: 'الإيرادات والصندوق', ordersDetail: 'راجع الطلبات الواردة وأكد الدفع وتابع التحضير', revenueDetail: 'المبالغ المقبوضة اليوم وأمس وهذا الأسبوع وهذا الشهر', productsDetail: 'عدّل أسماء المنتجات وأسعارها وظهورها للعملاء', membershipsDetail: 'راجع المشتركين والرصيد والفواتير حسب كل عميل', customerHistory: 'سجل طلبات العملاء', customerHistoryDetail: 'افتح ملف كل عميل عادي وراجع فواتيره وطرق الدفع', plansDetail: 'عدّل أسعار الباقات الأسبوعية والشهرية', newOrders: 'طلبات جديدة',
    staff: 'إدارة الموظفين', staffDetail: 'أضف حسابات الموظفين وأدر صلاحيات دخولهم للمحل', ownerStaffHelp: 'المالك يستطيع إضافة مدير أو موظف وإزالة صلاحية أي منهما، كما يستطيع ترقية الموظف إلى مدير أو إعادته إلى موظف.', managerStaffHelp: 'المدير يستطيع إضافة الموظفين وإزالة صلاحية الموظف فقط. لا يستطيع تغيير صلاحيات المالك أو المدير.', staffEmail: 'البريد الإلكتروني للموظف', searchStaff: 'ابحث عن موظف بالاسم أو البريد', addStaff: 'دعوة موظف', addManager: 'دعوة مدير', roleOwner: 'المالك', roleManager: 'مدير', roleStaff: 'موظف', promoteStaff: 'ترقية إلى مدير', demoteManager: 'تغيير إلى موظف', roleUpdated: 'تم تحديث صلاحية الموظف.', noStaffMatch: 'لا يوجد موظفون مطابقون للبحث.', removeStaff: 'إزالة الصلاحية', removeStaffConfirm: 'ستُزال صلاحية إدارة المحل فورًا. لن يُحذف حساب Auth أو حساب العميل.', staffInvited: 'أُرسلت الدعوة. اطلب من الموظف التحقق من بريده.', staffAdded: 'تمت إضافة صلاحية الموظف.', staffRemoved: 'أُزيلت صلاحية المحل.', noStaff: 'لا يوجد موظفون مسجلون.', staffExists: 'هذا الحساب لديه صلاحية موظف بالفعل.', ownerProtected: 'لا يمكن إزالة صلاحية المالك من هذه الصفحة.',
    membershipSummary: 'ملخص الاشتراكات', totalMemberships: 'إجمالي السجلات', activeMembershipCount: 'فعّالة', pendingMembershipCount: 'بانتظار الدفع', otherMembershipCount: 'منتهية أو ملغاة', startedAt: 'تاريخ البدء', requestedAt: 'تاريخ الطلب',
  },
  en: {
    title: 'Shop management', signIn: 'Staff sign in', email: 'Email', password: 'Password', enter: 'Sign in',
    close: 'Close', signOut: 'Sign out', refresh: 'Refresh', loading: 'Loading…', orders: 'Orders', products: 'Products',
    memberships: 'Memberships', plans: 'Plans', noOrders: 'No orders yet.', noProducts: 'No products.', noMemberships: 'No memberships.',
    error: 'Could not complete the action. Check the connection and try again.', denied: 'This account is not authorized to manage the shop.',
    paymentReceived: 'Confirm payment received at shop', paid: 'Payment received', due: 'Due at shop',
    paymentMethod: 'Payment method', subscriptionPayment: 'Membership credit', cashPayment: 'Cash · outside membership', subscriptionCovered: 'Covered by membership credit',
    save: 'Save changes', saved: 'Saved', price: 'Price (TL)', daily: 'Daily product allowance (TL)',
    active: 'Visible', inactive: 'Hidden', category: 'Category', bakery: 'Bakery', dessert: 'Desserts', drinks: 'Drinks',
    cancelMembership: 'Cancel membership', pending: 'Awaiting payment', status: 'Status', pickup: 'Pickup', delivery: 'Delivery',
    address: 'Address', items: 'Items', customer: 'Customer', orderNo: 'Order', expires: 'Expires', weekly: 'Weekly', monthly: 'Monthly',
    authRequired: 'Sign in as the owner or a manager, then open Staff access to add employees.',
    forgotPassword: 'Forgot password?', resetTitle: 'Reset staff password', sendReset: 'Send reset email', newPassword: 'New password',
    resetSent: 'If this email has an account, a password reset link has been sent.', passwordChanged: 'Password updated. Sign in with your new password.',
    backToSignIn: 'Back to sign in', invalidCredentials: 'Email or password is incorrect. If you have not set a password, use Forgot password.',
    emailNotConfirmed: 'This email is not confirmed yet. Open the latest Supabase invitation email first.', resetError: 'Could not send the reset email. Check the email and try again.',
    salesSummary: 'Sales summary', todayRevenue: 'Today', yesterdayRevenue: 'Yesterday', weekRevenue: 'This week', monthRevenue: 'This month', salesNote: 'Only payments confirmed as received at the shop · Shop time (Istanbul)',
    home: 'Staff dashboard', back: 'Back', chooseSection: 'Choose a section to manage', revenue: 'Revenue and till', ordersDetail: 'Review incoming orders, confirm shop payment, and update preparation status', revenueDetail: 'Collected amounts today, yesterday, this week, and this month', productsDetail: 'Edit product names, prices, and customer visibility', membershipsDetail: 'Review each subscriber, their balance, and invoices', customerHistory: 'Customer Order History', customerHistoryDetail: 'Open each non-member customer file and review invoices and payment methods', plansDetail: 'Edit weekly and monthly plan prices', newOrders: 'New orders',
    staff: 'Staff access', staffDetail: 'Invite staff accounts and manage their shop access', ownerStaffHelp: 'The owner can add and remove managers or staff, and promote staff or change managers back to staff.', managerStaffHelp: 'Managers can add and remove staff only. They cannot change owner or manager access.', staffEmail: 'Staff email address', searchStaff: 'Search staff by name or email', addStaff: 'Invite staff', addManager: 'Invite manager', roleOwner: 'Owner', roleManager: 'Manager', roleStaff: 'Staff', promoteStaff: 'Make manager', demoteManager: 'Change to staff', roleUpdated: 'Staff role updated.', noStaffMatch: 'No staff match your search.', removeStaff: 'Remove access', removeStaffConfirm: 'This immediately removes shop access. The Auth/customer account will not be deleted.', staffInvited: 'Invitation sent. Ask the employee to check their email.', staffAdded: 'Staff access added.', staffRemoved: 'Shop access removed.', noStaff: 'No staff accounts.', staffExists: 'This account already has staff access.', ownerProtected: 'Owner access cannot be removed here.',
    membershipSummary: 'Membership summary', totalMemberships: 'Total records', activeMembershipCount: 'Active', pendingMembershipCount: 'Awaiting payment', otherMembershipCount: 'Expired or cancelled', startedAt: 'Started', requestedAt: 'Requested',
  },
} as const;

const categories: ShopProduct['category'][] = ['bakery', 'dessert', 'drinks'];
const orderStatuses = ['new', 'confirmed', 'preparing', 'ready', 'out_for_delivery', 'completed', 'cancelled'];
const nutritionAdminCopy = {
  tr: { edit: 'Besin değerlerini düzenle', hide: 'Besin değerlerini gizle', basis: 'Porsiyon temeli (ör. 100 g veya 1 adet)', note: 'Bu başlangıç değerleri tahminidir. Kesin değerler için tarif veya ürün etiketini kontrol edin.' },
  ar: { edit: 'إدخال المعلومات الغذائية', hide: 'إخفاء المعلومات الغذائية', basis: 'أساس الحصة (مثل 100 غ أو قطعة واحدة)', note: 'هذه قيم تقديرية أولية. راجع الوصفة أو الملصق الغذائي لمعرفة القيم الدقيقة.' },
  en: { edit: 'Edit nutrition facts', hide: 'Hide nutrition facts', basis: 'Serving basis (for example, per 100 g or 1 piece)', note: 'These are initial estimates. Check recipes or product labels for exact values.' },
} as const;

const productEditorCopy = {
  tr: { search: 'Ürün ara', all: 'Tümü', edit: 'Ürünü düzenle', add: 'Ürün ekle', create: 'Yeni ürün ekle', close: 'Kapat', tapHint: 'Düzenlemek için dokunun', noResults: 'Eşleşen ürün yok.', photo: 'Ürün fotoğrafı seç', remove: 'Menüden kaldır', restore: 'Menüye geri ekle', photoError: 'Fotoğraf seçilemedi.', cancelRemove: 'Vazgeç', selectToRemove: 'Kaldırmak istediğiniz ürünü seçin', confirmTitle: 'Ürün menüden kaldırılsın mı?', confirmBody: 'Ürün satış listesinden gizlenecek; eski sipariş ve faturalar korunacak.', confirmRemove: 'Evet, kaldır' },
  ar: { search: 'ابحث عن منتج', all: 'الكل', edit: 'تعديل المنتج', add: 'إضافة منتج', create: 'إضافة منتج جديد', close: 'إغلاق', tapHint: 'اضغط للتعديل', noResults: 'لا توجد منتجات مطابقة.', photo: 'اختر صورة المنتج', remove: 'إزالة من القائمة', restore: 'إعادة إلى القائمة', photoError: 'تعذر اختيار الصورة.', cancelRemove: 'إلغاء', selectToRemove: 'اختر المنتج الذي تريد إزالته', confirmTitle: 'هل تريد إزالة هذا المنتج؟', confirmBody: 'سيُخفى المنتج من قائمة البيع مع الاحتفاظ بالطلبات والفواتير السابقة.', confirmRemove: 'نعم، أزل المنتج' },
  en: { search: 'Search products', all: 'All', edit: 'Edit product', add: 'Add product', create: 'Create product', close: 'Close', tapHint: 'Tap to edit', noResults: 'No matching products.', photo: 'Choose product photo', remove: 'Remove from menu', restore: 'Restore to menu', photoError: 'Could not choose the photo.', cancelRemove: 'Cancel', selectToRemove: 'Choose the product you want to remove', confirmTitle: 'Remove this product?', confirmBody: 'The product will be hidden from the sale menu. Past orders and invoices will be kept.', confirmRemove: 'Yes, remove product' },
} as const;

const coinAdminCopy = {
  tr: { balance: 'Coins bakiyesi', packageCoins: 'Paketteki Coins', history: 'Günlük Coins geçmişi', hideHistory: 'Geçmişi gizle', noHistory: 'Henüz abonelik alışverişi yok.', historyError: 'Geçmiş yüklenemedi.', invoice: 'Fatura', spent: 'Harcanan Coins', items: 'Ürünler', order: 'Sipariş', customerFile: 'Müşteri dosyası', orderCount: 'Fatura sayısı', paymentStatus: 'Ödeme durumu', paid: 'Ödendi', unpaid: 'Ödeme bekliyor', processedBy: 'İşlemi takip eden personel', subtotal: 'Ürün toplamı', noCustomerOrders: 'Bu müşteri için sipariş kaydı yok.' },
  ar: { balance: 'رصيد Coins', packageCoins: 'Coins في الباقة', history: 'سجل Coins اليومي', hideHistory: 'إخفاء السجل', noHistory: 'لا توجد مشتريات من الاشتراك بعد.', historyError: 'تعذر تحميل السجل.', invoice: 'الفاتورة', spent: 'Coins المخصومة', items: 'المنتجات', order: 'الطلب', customerFile: 'ملف العميل', orderCount: 'عدد الفواتير', paymentStatus: 'حالة الدفع', paid: 'مدفوع', unpaid: 'بانتظار الدفع', processedBy: 'الموظف الذي تابع الطلب', subtotal: 'إجمالي المنتجات', noCustomerOrders: 'لا توجد طلبات مسجلة لهذا العميل.' },
  en: { balance: 'Coins balance', packageCoins: 'Coins in package', history: 'Daily Coins history', hideHistory: 'Hide history', noHistory: 'No subscription purchases yet.', historyError: 'History could not be loaded.', invoice: 'Invoice', spent: 'Coins spent', items: 'Items', order: 'Order', customerFile: 'Customer file', orderCount: 'Invoices', paymentStatus: 'Payment status', paid: 'Paid', unpaid: 'Awaiting payment', processedBy: 'Staff handling the order', subtotal: 'Subtotal', noCustomerOrders: 'No orders recorded for this customer.' },
} as const;

const membershipUiCopy = {
  tr: { all: 'Tümü', weekly: 'Haftalık', monthly: 'Aylık', search: 'Üye ara', invoices: 'Müşteri faturaları', openInvoices: 'Faturaları ve ayrıntıları aç', back: 'Üyelere dön', cancel: 'Üyeliği iptal et', chooseCancel: 'İptal edilecek üyeyi seçin', confirmTitle: 'Üyelik iptal edilsin mi?', confirmBody: 'Bu işlem seçilen müşterinin aktif üyeliğini iptal eder.', confirm: 'Evet, iptal et', cancelBack: 'Vazgeç', noMatch: 'Eşleşen üye yok.' },
  ar: { all: 'الكل', weekly: 'أسبوعية', monthly: 'شهرية', search: 'ابحث عن مشترك', invoices: 'فواتير العميل', openInvoices: 'عرض الفواتير والتفاصيل', back: 'العودة إلى المشتركين', cancel: 'إلغاء الاشتراك', chooseCancel: 'اختر العميل الذي تريد إلغاء اشتراكه', confirmTitle: 'هل تريد إلغاء هذا الاشتراك؟', confirmBody: 'سيُلغى اشتراك العميل المحدد.', confirm: 'نعم، ألغِ الاشتراك', cancelBack: 'رجوع', noMatch: 'لا يوجد مشترك مطابق.' },
  en: { all: 'All', weekly: 'Weekly', monthly: 'Monthly', search: 'Search members', invoices: 'Customer invoices', openInvoices: 'View invoices and details', back: 'Back to members', cancel: 'Cancel membership', chooseCancel: 'Choose the customer whose membership to cancel', confirmTitle: 'Cancel this membership?', confirmBody: 'This will cancel the selected customer’s membership.', confirm: 'Yes, cancel membership', cancelBack: 'Go back', noMatch: 'No matching members.' },
} as const;

export default function ShopAdmin({ visible, onClose, lang, passwordSetup = false, onPasswordSetupComplete }: { visible: boolean; onClose: () => void; lang: Lang; passwordSetup?: boolean; onPasswordSetupComplete?: () => void }) {
  const { width: windowWidth } = useWindowDimensions();
  const t = copy[lang];
  const nutritionText = nutritionAdminCopy[lang];
  const productText = productEditorCopy[lang];
  const membershipText = membershipUiCopy[lang];
  const coinText = coinAdminCopy[lang];
  const paymentText = { cash: t.cashPayment, subscription: t.subscriptionPayment, covered: t.subscriptionCovered };
  const isRtl = lang === 'ar';
  const [user, setUser] = useState<User | null>(null);
  const [staffRole, setStaffRole] = useState<ShopAdminRole | null>(null);
  const [staffMembers, setStaffMembers] = useState<ShopStaffMember[]>([]);
  const [staffEmail, setStaffEmail] = useState('');
  const [staffSearch, setStaffSearch] = useState('');
  const [newStaffRole, setNewStaffRole] = useState<'staff' | 'manager'>('staff');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [recoveryMode, setRecoveryMode] = useState(false);
  const [tab, setTab] = useState<Tab>('home');
  const [orders, setOrders] = useState<ShopOrder[]>([]);
  const [salesSummary, setSalesSummary] = useState<ShopSalesSummary | null>(null);
  const [membershipSummary, setMembershipSummary] = useState<ShopMembershipSummary | null>(null);
  const [products, setProducts] = useState<ShopProduct[]>([]);
  const [editingProduct, setEditingProduct] = useState<ShopProduct | null>(null);
  const [isNewProduct, setIsNewProduct] = useState(false);
  const [productImagePreview, setProductImagePreview] = useState<{ uri: string; mimeType?: string | null } | null>(null);
  const [isRemovingProduct, setIsRemovingProduct] = useState(false);
  const [productToRemove, setProductToRemove] = useState<ShopProduct | null>(null);
  const [nutritionEditorOpen, setNutritionEditorOpen] = useState(false);
  const [productEditError, setProductEditError] = useState('');
  const [productSearch, setProductSearch] = useState('');
  const [productCategoryFilter, setProductCategoryFilter] = useState<'all' | ShopProduct['category']>('all');
  const [plans, setPlans] = useState<ShopPlan[]>([]);
  const [memberships, setMemberships] = useState<ShopMembership[]>([]);
  const [selectedInvoiceCustomerId, setSelectedInvoiceCustomerId] = useState<string | null>(null);
  const [membershipSearch, setMembershipSearch] = useState('');
  const [membershipPlanFilter, setMembershipPlanFilter] = useState<'all' | 'weekly' | 'monthly'>('all');
  const [cancelMembershipMode, setCancelMembershipMode] = useState(false);
  const [membershipToCancel, setMembershipToCancel] = useState<ShopMembership | null>(null);
  const [customerHistorySearch, setCustomerHistorySearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');
  const [staffPushToken, setStaffPushToken] = useState<string | null>(null);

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

  useEffect(() => {
    if (visible && passwordSetup) {
      setRecoveryMode(true);
      setError('');
      setSaved('');
    }
  }, [visible, passwordSetup]);

  const loadData = useCallback(async (silent = false) => {
    if (!user) return;
    if (!silent) { setLoading(true); setError(''); setSaved(''); }
    try {
      const [nextOrders, nextProducts, nextPlans, nextMemberships, nextSalesSummary, nextMembershipSummary] = await Promise.all([
        fetchShopOrders(), fetchShopProducts(), fetchShopPlans(), fetchShopMemberships(), fetchShopSalesSummary(), fetchShopMembershipSummary(),
      ]);
      setOrders(nextOrders); setProducts(nextProducts); setPlans(nextPlans); setMemberships(nextMemberships); setSalesSummary(nextSalesSummary); setMembershipSummary(nextMembershipSummary);
      if (silent) setError('');
    } catch (e) {
      setError(e instanceof Error && (e.message.includes('SHOP_ADMIN_REQUIRED') || e.message.includes('42501')) ? t.denied : t.error);
    } finally { if (!silent) setLoading(false); }
  }, [t.denied, t.error, user]);

  const refreshData = useCallback(async () => {
    setRefreshing(true);
    await loadData(true);
    setRefreshing(false);
  }, [loadData]);
  const staffPull = usePullToRefresh({ enabled: Platform.OS === 'web', refreshing, onRefresh: refreshData });

  useEffect(() => { if (visible && user) void loadData(); }, [visible, user, loadData]);

  const clearShopData = useCallback(() => {
    setOrders([]); setProducts([]); setPlans([]); setMemberships([]); setStaffMembers([]);
    setSelectedInvoiceCustomerId(null); setMembershipToCancel(null); setCancelMembershipMode(false);
    setSalesSummary(null); setMembershipSummary(null); setStaffRole(null); setTab('home');
  }, []);

  useEffect(() => {
    if (!visible || !user) return;
    let active = true;
    const checkRole = async () => {
      try {
        const role = await fetchShopAdminRole();
        if (active) setStaffRole(role);
      } catch (failure) {
        if (!active) return;
        const message = failure instanceof Error ? failure.message : '';
        const code = (failure as { code?: string } | null)?.code;
        if (!message.includes('SHOP_ADMIN_REQUIRED') && code !== '42501') {
          setError(t.error);
          return;
        }
        clearShopData();
        setError(t.denied);
        if (supabase) await supabase.auth.signOut({ scope: 'local' });
        if (active) setUser(null);
      }
    };
    void checkRole();
    const timer = setInterval(() => { void checkRole(); }, 10000);
    return () => { active = false; clearInterval(timer); };
  }, [visible, user, clearShopData, t.denied]);

  useEffect(() => {
    const client = supabase;
    if (!visible || !user || !client) return;
    let active = true;
    const channel = client.channel(`staff-live-${user.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => { if (active) void loadData(true); })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'memberships' }, () => { if (active) void loadData(true); })
      .subscribe();
    const poll = setInterval(() => { if (active) void loadData(true); }, 20000);
    void registerStaffPushDevice(lang).then((token) => { if (active) setStaffPushToken(token); }).catch(() => {});
    return () => {
      active = false;
      clearInterval(poll);
      void client.removeChannel(channel);
    };
  }, [visible, user, loadData, lang]);

  const signIn = async () => {
    setBusy(true); setError('');
    try { const signedInUser = await signInShopAdmin(email, password); setStaffRole(await fetchShopAdminRole()); setUser(signedInUser); setPassword(''); setTab('home'); }
    catch (e) {
      const message = e instanceof Error ? e.message.toLowerCase() : '';
      setError(message.includes('shop_admin_required') ? t.denied : message.includes('invalid login credentials') ? t.invalidCredentials
        : message.includes('email not confirmed') ? t.emailNotConfirmed : t.error);
    }
    finally { setBusy(false); }
  };

  const sendPasswordReset = async () => {
    if (!supabase) { setError(t.error); return; }
    setBusy(true); setError(''); setSaved('');
    try {
      const redirectTo = getShopAdminAuthRedirectUrl('staff-password-recovery');
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo });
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
      onPasswordSetupComplete?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : t.error);
    } finally { setBusy(false); }
  };

  const signOut = async () => {
    setBusy(true); setError('');
    try { try { await unregisterStaffPushDevice(staffPushToken); } catch { /* sign-out must remain available if push cleanup fails */ } await signOutShopAdmin(); }
    catch { setError(t.error); }
    finally { setStaffPushToken(null); setUser(null); clearShopData(); setBusy(false); }
  };

  const loadStaffMembers = async () => {
    setError('');
    try { setStaffMembers(await fetchShopStaff()); }
    catch (e) { setError(e instanceof Error && e.message.includes('SHOP_STAFF_MANAGEMENT_REQUIRED') ? t.denied : t.error); }
  };

  useEffect(() => { if (visible && user && tab === 'staff') void loadStaffMembers(); }, [visible, user, tab]);

  const addStaffMember = async () => {
    setBusy(true); setError(''); setSaved('');
    try {
      const result = await manageShopStaff({ action: 'add', email: staffEmail.trim(), role: newStaffRole });
      setStaffEmail(''); setSaved(result.invited ? t.staffInvited : t.staffAdded);
      await loadStaffMembers();
    } catch (e) {
      const code = e instanceof Error ? e.message : '';
      setError(code.includes('STAFF_ALREADY_EXISTS') ? t.staffExists : code.includes('OWNER_CANNOT_BE_REMOVED') ? t.ownerProtected : code.includes('SHOP_STAFF_MANAGEMENT_REQUIRED') ? t.denied : t.error);
    } finally { setBusy(false); }
  };

  const removeStaffMember = async (member: ShopStaffMember) => {
    if (member.role === 'owner') { setError(t.ownerProtected); return; }
    setBusy(true); setError(''); setSaved('');
    try {
      await manageShopStaff({ action: 'remove', user_id: member.user_id });
      setStaffMembers((current) => current.filter((item) => item.user_id !== member.user_id));
      setSaved(t.staffRemoved);
    } catch { setError(t.error); }
    finally { setBusy(false); }
  };

  const updateStaffMemberRole = async (member: ShopStaffMember) => {
    if (staffRole !== 'owner' || member.role === 'owner') return;
    const role: 'staff' | 'manager' = member.role === 'staff' ? 'manager' : 'staff';
    setBusy(true); setError(''); setSaved('');
    try {
      await manageShopStaff({ action: 'set-role', user_id: member.user_id, role });
      setStaffMembers((current) => current.map((item) => item.user_id === member.user_id ? { ...item, role } : item));
      setSaved(t.roleUpdated);
    } catch { setError(t.error); }
    finally { setBusy(false); }
  };

  const confirmStaffRoleChange = (member: ShopStaffMember) => {
    if (staffRole !== 'owner' || member.role === 'owner') return;
    const action = member.role === 'staff' ? t.promoteStaff : t.demoteManager;
    const message = `${action}?\n\n${member.email}`;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      if (window.confirm(message)) void updateStaffMemberRole(member);
      return;
    }
    Alert.alert(action, member.email, [
      { text: t.close, style: 'cancel' },
      { text: action, onPress: () => void updateStaffMemberRole(member) },
    ]);
  };

  const confirmRemoveStaff = (member: ShopStaffMember) => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      if (window.confirm(`${t.removeStaff}?\n\n${member.email}\n\n${t.removeStaffConfirm}`)) void removeStaffMember(member);
      return;
    }
    Alert.alert(t.removeStaff, `${member.email}\n\n${t.removeStaffConfirm}`, [
      { text: t.close, style: 'cancel' },
      { text: t.removeStaff, style: 'destructive', onPress: () => void removeStaffMember(member) },
    ]);
  };

  const mutate = async (action: () => Promise<unknown>) => {
    setBusy(true); setError(''); setSaved('');
    try { await action(); setSaved(t.saved); await loadData(); return true; }
    catch { setError(t.error); return false; }
    finally { setBusy(false); }
  };

  const openProductEditor = (product: ShopProduct) => {
    setProductEditError('');
    setNutritionEditorOpen(false);
    setIsNewProduct(false);
    setProductImagePreview(null);
    setEditingProduct({ ...product, nutrition_facts: { ...product.nutrition_facts } });
  };

  const openNewProductEditor = () => {
    setProductEditError('');
    setNutritionEditorOpen(false);
    setIsNewProduct(true);
    setProductImagePreview(null);
    setEditingProduct({ id: '', name_tr: '', name_ar: '', name_en: '', category: 'bakery', price_try: 0, is_active: true, nutrition_facts: emptyNutritionFacts, nutrition_basis: null, image_url: null });
  };

  const chooseProductImage = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) { setProductEditError(productText.photoError); return; }
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [4, 3], quality: 0.85 });
      if (!result.canceled && result.assets[0]) setProductImagePreview({ uri: result.assets[0].uri, mimeType: result.assets[0].mimeType });
    } catch { setProductEditError(productText.photoError); }
  };

  const makeProductId = (name: string) => name.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);

  const saveProductEdit = async () => {
    if (!editingProduct) return;
    setBusy(true);
    setProductEditError('');
    try {
      const imageUrl = productImagePreview ? await uploadShopProductImage(productImagePreview.uri, productImagePreview.mimeType) : editingProduct.image_url;
      const productToSave = { ...editingProduct, id: isNewProduct ? makeProductId(editingProduct.name_en || editingProduct.name_tr) : editingProduct.id, image_url: imageUrl };
      if (!productToSave.id) { setProductEditError(t.error); return; }
      if (isNewProduct) await createShopProduct(productToSave);
      else await updateShopProduct(productToSave);
      setProducts((current) => isNewProduct ? [...current, productToSave] : current.map((product) => product.id === productToSave.id ? productToSave : product));
      setSaved(t.saved);
      setEditingProduct(null);
      setProductImagePreview(null);
      await loadData(true);
    } catch {
      setProductEditError(t.error);
    } finally {
      setBusy(false);
    }
  };

  const setProductMenuVisibility = async (product: ShopProduct, isActive: boolean) => {
    setBusy(true);
    setProductEditError('');
    try {
      const savedProduct = products.find((item) => item.id === product.id) ?? product;
      const changed = { ...savedProduct, is_active: isActive };
      await updateShopProduct(changed);
      setProducts((current) => current.map((product) => product.id === changed.id ? changed : product));
      setEditingProduct(null);
      setProductToRemove(null);
      setIsRemovingProduct(false);
      await loadData(true);
    } catch { setProductEditError(t.error); }
    finally { setBusy(false); }
  };

  const sectionTitles: Record<Tab, string> = {
    home: t.home, orders: t.orders, revenue: t.revenue, products: t.products, memberships: t.memberships, customerHistory: t.customerHistory, plans: t.plans, staff: t.staff,
  };
  const memberCustomerGroups = useMemo(() => {
    const groups = new Map<string, { customer_id: string; customer: ShopMembership['customer']; memberships: ShopMembership[]; orders: ShopOrder[] }>();
    for (const membership of memberships) {
      const current = groups.get(membership.customer_id) ?? { customer_id: membership.customer_id, customer: membership.customer, memberships: [], orders: [] };
      current.memberships.push(membership);
      groups.set(membership.customer_id, current);
    }
    for (const order of orders) {
      const group = groups.get(order.customer_id);
      if (group) group.orders.push(order);
    }
    return [...groups.values()];
  }, [memberships, orders]);
  const filteredMemberCustomerGroups = useMemo(() => {
    const query = membershipSearch.trim().toLowerCase();
    return memberCustomerGroups.map((group) => ({
      ...group,
      memberships: group.memberships.filter((membership) => membershipPlanFilter === 'all' || membership.plan_id === membershipPlanFilter),
    })).filter((group) => group.memberships.length > 0 && `${group.customer.full_name} ${group.customer.email ?? ''} ${group.customer.phone ?? ''}`.toLowerCase().includes(query))
      .sort((a, b) => a.customer.full_name.localeCompare(b.customer.full_name));
  }, [memberCustomerGroups, membershipSearch, membershipPlanFilter]);
  const cancelMembershipChoices = useMemo(() => memberships.filter((membership) => (membership.status === 'active' || membership.status === 'pending')
    && `${membership.customer.full_name} ${membership.customer.email ?? ''} ${membership.customer.phone ?? ''}`.toLowerCase().includes(membershipSearch.trim().toLowerCase()))
    .sort((a, b) => a.customer.full_name.localeCompare(b.customer.full_name)), [memberships, membershipSearch]);
  const selectedMemberGroup = memberCustomerGroups.find((group) => group.customer_id === selectedInvoiceCustomerId) ?? null;
  const renderInvoiceOrders = (invoiceOrders: ShopOrder[]) => invoiceOrders.length ? invoiceOrders.map((order) => <View key={order.id} style={styles.coinHistoryEntry}>
    <Text style={styles.cardTitle}>{coinText.invoice} #{order.id.slice(0, 8).toUpperCase()} · {new Date(order.created_at).toLocaleString(lang)}</Text>
    <Text style={styles.body}>{coinText.items}: {order.items.map((item) => `${item.quantity}× ${item.item_name} (${item.unit_price_try.toLocaleString(lang)} TL)`).join(' · ')}</Text>
    <Text style={styles.body}>{t.paymentMethod}: {order.payment_method === 'subscription' ? paymentText.subscription : paymentText.cash}{order.payment_method === 'subscription' ? ` · ${coinText.spent}: ${(order.membership_coins_spent ?? 0).toLocaleString(lang)} Coins` : ''}</Text>
    <Text style={styles.body}>{coinText.subtotal}: {order.subtotal_try.toLocaleString(lang)} TL</Text>
    <Text style={styles.body}>{coinText.paymentStatus}: {order.shop_payment_confirmed_at || (order.payment_method === 'subscription' && order.amount_due_try === 0) ? coinText.paid : coinText.unpaid} · {t.due}: {order.amount_due_try.toLocaleString(lang)} TL</Text>
    <Text style={styles.muted}>{t.status}: {statusLabel[order.status as keyof typeof statusLabel] ?? order.status}{order.handled_by_email || order.payment_confirmed_by_email ? ` · ${coinText.processedBy}: ${order.handled_by_email || order.payment_confirmed_by_email}` : ''}{order.shop_last_handled_at ? ` · ${new Date(order.shop_last_handled_at).toLocaleString(lang)}` : ''}</Text>
  </View>) : <Text style={styles.muted}>{coinText.noCustomerOrders}</Text>;

  const confirmMembershipCancellation = async () => {
    if (!membershipToCancel) return;
    const success = await mutate(() => updateShopMembership(membershipToCancel.id, 'cancelled'));
    if (success) { setMembershipToCancel(null); setCancelMembershipMode(false); }
  };
  const ordinaryCustomerGroups = useMemo(() => {
    const memberIds = new Set(memberships.map((membership) => membership.customer_id));
    const groups = new Map<string, { customer_id: string; customer: ShopOrder['customer']; orders: ShopOrder[] }>();
    for (const order of orders) {
      if (memberIds.has(order.customer_id)) continue;
      const current = groups.get(order.customer_id) ?? { customer_id: order.customer_id, customer: order.customer, orders: [] };
      current.orders.push(order);
      groups.set(order.customer_id, current);
    }
    return [...groups.values()]
      .filter((group) => `${group.customer.full_name} ${group.customer.email ?? ''} ${group.customer.phone ?? ''}`.toLowerCase().includes(customerHistorySearch.trim().toLowerCase()))
      .sort((a, b) => a.customer.full_name.localeCompare(b.customer.full_name));
  }, [orders, memberships, customerHistorySearch]);
  const selectedOrdinaryGroup = ordinaryCustomerGroups.find((group) => group.customer_id === selectedInvoiceCustomerId) ?? null;
  const visibleProducts = useMemo(() => products.filter((product) => {
    const query = productSearch.trim().toLowerCase();
    const matchesText = !query || `${product.id} ${product.name_tr} ${product.name_ar} ${product.name_en}`.toLowerCase().includes(query);
    return matchesText && (productCategoryFilter === 'all' || product.category === productCategoryFilter);
  }), [products, productSearch, productCategoryFilter]);
  const visibleStaffMembers = useMemo(() => {
    const query = staffSearch.trim().toLowerCase();
    return staffMembers.filter((member) => !query || `${member.full_name} ${member.email} ${member.role}`.toLowerCase().includes(query));
  }, [staffMembers, staffSearch]);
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
    { id: 'customerHistory', title: t.customerHistory, detail: t.customerHistoryDetail },
    { id: 'plans', title: t.plans, detail: t.plansDetail },
    ...(staffRole === 'owner' || staffRole === 'manager' ? [{ id: 'staff' as const, title: t.staff, detail: t.staffDetail }] : []),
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
    <SafeAreaProvider>
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={[styles.header, isRtl && styles.rtl]}>
        <Text style={[styles.heading, isRtl && styles.textRtl]}>{t.title}</Text>
        <TouchableOpacity style={styles.headerActionButton} onPress={onClose}><Text style={styles.headerAction}>{t.close}</Text></TouchableOpacity>
      </View>
      {recoveryMode ? <ScrollView style={styles.scroll} contentContainerStyle={styles.login} automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled">
        <Text style={styles.loginTitle}>{t.resetTitle}</Text>
        <Text style={styles.fieldLabel}>{t.newPassword}</Text>
        <TextInput style={styles.input} value={newPassword} onChangeText={setNewPassword} placeholderTextColor="#bcb0a5" placeholder={t.newPassword} secureTextEntry autoCapitalize="none" />
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <TouchableOpacity disabled={busy || newPassword.length < 6} style={[styles.primary, busy && styles.disabled]} onPress={() => void updateRecoveredPassword()}>
          <Text style={styles.primaryText}>{busy ? t.loading : t.newPassword}</Text>
        </TouchableOpacity>
      </ScrollView> : !user ? <ScrollView style={styles.scroll} contentContainerStyle={styles.login} automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled">
        <Text style={styles.loginTitle}>{t.signIn}</Text>
        <Text style={styles.fieldLabel}>{t.email}</Text>
        <TextInput style={styles.input} value={email} onChangeText={setEmail} placeholderTextColor="#bcb0a5" placeholder={t.email} autoCapitalize="none" keyboardType="email-address" />
        <Text style={styles.fieldLabel}>{t.password}</Text>
        <TextInput style={styles.input} value={password} onChangeText={setPassword} placeholderTextColor="#bcb0a5" placeholder={t.password} secureTextEntry autoCapitalize="none" />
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
          <TouchableOpacity style={styles.headerActionButton} onPress={() => void (tab === 'staff' ? loadStaffMembers() : loadData())} disabled={busy}><Text style={styles.headerAction}>{t.refresh}</Text></TouchableOpacity>
        </View>
        {tab !== 'home' && <View style={[styles.pageToolbar, isRtl && styles.rtl]}>
          <TouchableOpacity style={styles.backButton} onPress={() => setTab('home')}>
            <Text style={styles.backButtonText}>{isRtl ? '→' : '←'} {t.back}</Text>
          </TouchableOpacity>
          <Text style={[styles.pageTitle, isRtl && styles.textRtl]}>{sectionTitles[tab]}</Text>
        </View>}
        {loading ? <ActivityIndicator style={styles.loader} color="#e0bb90" /> : <ScrollView style={[styles.scroll, Platform.OS === 'web' ? ({ overscrollBehaviorY: 'contain' } as any) : null]} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" onScroll={staffPull.onScroll} onTouchStart={staffPull.onTouchStart} onTouchMove={staffPull.onTouchMove} onTouchEnd={staffPull.onTouchEnd} onTouchCancel={staffPull.onTouchCancel} scrollEventThrottle={16} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refreshData()} tintColor="#e0bb90" colors={["#e0bb90"]} />}>
          {Platform.OS === 'web' && (staffPull.pullDistance > 0 || refreshing) ? <View style={[styles.pullIndicator, { height: refreshing ? 42 : Math.max(28, staffPull.pullDistance * 0.6) }]}><Text style={styles.pullIndicatorText}>{refreshing ? (lang === 'ar' ? 'جارٍ التحديث…' : lang === 'tr' ? 'Yenileniyor…' : 'Refreshing…') : staffPull.pullDistance >= 72 ? (lang === 'ar' ? 'أفلِت للتحديث' : lang === 'tr' ? 'Yenilemek için bırak' : 'Release to refresh') : (lang === 'ar' ? 'اسحب للتحديث' : lang === 'tr' ? 'Yenilemek için aşağı çek' : 'Pull down to refresh')}</Text></View> : null}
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
            <Text style={[styles.body, isRtl && styles.textRtl]}>{t.paymentMethod}: {order.payment_method === 'subscription' ? paymentText.subscription : paymentText.cash}</Text>
            {order.payment_method === 'subscription' ? <Text style={[styles.body, isRtl && styles.textRtl]}>{coinText.spent}: {(order.membership_coins_spent ?? 0).toLocaleString(lang)} Coins</Text> : null}
            {order.payment_method === 'subscription' && order.amount_due_try === 0 ? <Text style={styles.saved}>{paymentText.covered}</Text> : order.shop_payment_confirmed_at ? <Text style={styles.saved}>{t.paid}</Text> : <TouchableOpacity disabled={busy} style={styles.secondary} onPress={() => void mutate(() => updateShopOrder(order.id, order.status, true))}><Text style={styles.secondaryText}>{t.paymentReceived}</Text></TouchableOpacity>}
            <Text style={styles.muted}>{t.status}: {statusLabel[order.status as keyof typeof statusLabel] ?? order.status}</Text>
            <View style={[styles.statusRow, isRtl && styles.rtl]}>{orderStatuses.map((status) => <TouchableOpacity key={status} disabled={busy || status === order.status} style={[styles.statusChip, status === order.status && styles.statusChipSelected]} onPress={() => void mutate(() => updateShopOrder(order.id, status, false))}><Text style={[styles.statusChipText, status === order.status && styles.statusChipTextSelected]}>{statusLabel[status as keyof typeof statusLabel]}</Text></TouchableOpacity>)}</View>
          </View>) : <Text style={styles.empty}>{t.noOrders}</Text>}
          </>}

          {tab === 'products' && <>
            <View style={[styles.productActionRow, isRtl && styles.rtl]}>
              <TouchableOpacity accessibilityRole="button" disabled={busy || isRemovingProduct} style={[styles.primary, styles.productAddButton]} onPress={openNewProductEditor}><Text numberOfLines={1} style={styles.primaryText}>＋ {productText.add}</Text></TouchableOpacity>
              <TouchableOpacity accessibilityRole="button" disabled={busy} style={[styles.productRemoveAction, isRemovingProduct && styles.productRemoveActionSelected]} onPress={() => { setProductToRemove(null); setProductEditError(''); setIsRemovingProduct((current) => !current); }}><Text numberOfLines={2} style={[styles.productRemoveActionText, isRemovingProduct && styles.productRemoveActionTextSelected]}>{isRemovingProduct ? productText.cancelRemove : productText.remove}</Text></TouchableOpacity>
            </View>
            {isRemovingProduct && <Text style={[styles.productRemoveHelp, isRtl && styles.textRtl]}>{productText.selectToRemove}</Text>}
            <TextInput style={styles.productSearchInput} value={productSearch} onChangeText={setProductSearch} placeholderTextColor="#bcb0a5" placeholder={productText.search} />
            <View style={[styles.statusRow, isRtl && styles.rtl]}>
              {(['all', ...categories] as const).map((category) => <TouchableOpacity key={category} accessibilityRole="button" style={[styles.statusChip, productCategoryFilter === category && styles.statusChipSelected]} onPress={() => setProductCategoryFilter(category)}>
                <Text style={[styles.statusChipText, productCategoryFilter === category && styles.statusChipTextSelected]}>{category === 'all' ? productText.all : t[category]}</Text>
              </TouchableOpacity>)}
            </View>
            {visibleProducts.length ? <View style={[styles.productGrid, isRtl && styles.rtl]}>
              {visibleProducts.map((product) => {
                const image = getProductImage(product);
                const productName = lang === 'ar' ? product.name_ar : lang === 'tr' ? product.name_tr : product.name_en;
                const tileWidth = windowWidth >= 1200 ? '23%' : windowWidth >= 700 ? '31%' : '48%';
                return <TouchableOpacity key={product.id} accessibilityRole="button" accessibilityLabel={`${isRemovingProduct ? productText.remove : productText.edit}: ${productName}`} style={[styles.productTile, { width: tileWidth }, isRemovingProduct && styles.productTileSelectable]} onPress={() => isRemovingProduct ? product.is_active && setProductToRemove(product) : openProductEditor(product)}>
                  {image ? <Image source={image} accessibilityLabel={productName} style={styles.productTileImage} resizeMode="cover" /> : <View style={[styles.productTileImage, styles.productTileFallback]}><Text style={styles.productTileFallbackMark}>✦</Text></View>}
                  <View style={styles.productTileInfo}>
                    <Text numberOfLines={2} style={[styles.productTileName, isRtl && styles.textRtl]}>{productName}</Text>
                    <View style={[styles.productTileMeta, isRtl && styles.rtl]}>
                      <Text style={styles.productTilePrice}>{product.price_try.toLocaleString(lang)} TL</Text>
                      <Text style={[styles.productTileStatus, product.is_active ? styles.productTileStatusActive : styles.productTileStatusHidden]}>{product.is_active ? t.active : t.inactive}</Text>
                    </View>
                    <Text numberOfLines={1} style={[styles.productTileHint, isRtl && styles.textRtl]}>{isRemovingProduct ? (product.is_active ? productText.remove : t.inactive) : `${t[product.category]} · ${productText.tapHint}`}</Text>
                  </View>
                </TouchableOpacity>;
              })}
            </View> : <Text style={styles.empty}>{products.length ? productText.noResults : t.noProducts}</Text>}
          </>}

          {tab === 'plans' && plans.map((plan) => <View key={plan.id} style={styles.card}>
            <Text style={styles.cardTitle}>{plan.id === 'weekly' ? t.weekly : t.monthly}</Text>
            <TextInput style={styles.input} value={String(plan.price_try)} keyboardType="numeric" placeholderTextColor="#bcb0a5" placeholder={t.price} onChangeText={(value) => setPlans((old) => old.map((p) => p.id === plan.id ? { ...p, price_try: Number.parseInt(value, 10) || 0 } : p))} />
            <TextInput style={styles.input} value={String(plan.allowance_try)} keyboardType="numeric" placeholderTextColor="#bcb0a5" placeholder={coinText.packageCoins} onChangeText={(value) => setPlans((old) => old.map((p) => p.id === plan.id ? { ...p, allowance_try: Number.parseInt(value, 10) || 0 } : p))} />
            <Text style={styles.muted}>{plan.allowance_try.toLocaleString()} Coins · {plan.id === 'weekly' ? '7' : '30'} {lang === 'ar' ? 'يومًا' : lang === 'tr' ? 'gün' : 'days'}</Text>
            <TouchableOpacity style={styles.secondary} onPress={() => setPlans((old) => old.map((p) => p.id === plan.id ? { ...p, is_active: !p.is_active } : p))}><Text style={styles.secondaryText}>{plan.is_active ? t.active : t.inactive} · {plan.is_active ? t.inactive : t.active}</Text></TouchableOpacity>
            <TouchableOpacity disabled={busy} style={styles.primary} onPress={() => void mutate(() => updateShopPlan(plan))}><Text style={styles.primaryText}>{busy ? t.loading : t.save}</Text></TouchableOpacity>
          </View>)}

          {tab === 'staff' && (staffRole === 'owner' || staffRole === 'manager') && <>
            <View style={styles.card}>
              <Text style={[styles.cardTitle, isRtl && styles.textRtl]}>{t.staff}</Text>
              <Text style={[styles.body, isRtl && styles.textRtl]}>{staffRole === 'owner' ? t.ownerStaffHelp : t.managerStaffHelp}</Text>
              <TextInput style={styles.input} value={staffEmail} onChangeText={setStaffEmail} placeholderTextColor="#bcb0a5" placeholder={t.staffEmail} autoCapitalize="none" keyboardType="email-address" />
              <View style={[styles.statusRow, isRtl && styles.rtl]}>
                <TouchableOpacity accessibilityRole="button" style={[styles.statusChip, newStaffRole === 'staff' && styles.statusChipSelected]} onPress={() => setNewStaffRole('staff')}>
                  <Text style={[styles.statusChipText, newStaffRole === 'staff' && styles.statusChipTextSelected]}>{t.roleStaff}</Text>
                </TouchableOpacity>
                {staffRole === 'owner' && <TouchableOpacity accessibilityRole="button" style={[styles.statusChip, newStaffRole === 'manager' && styles.statusChipSelected]} onPress={() => setNewStaffRole('manager')}>
                  <Text style={[styles.statusChipText, newStaffRole === 'manager' && styles.statusChipTextSelected]}>{t.roleManager}</Text>
                </TouchableOpacity>}
              </View>
              <TouchableOpacity disabled={busy || !staffEmail.trim()} style={[styles.primary, busy && styles.disabled]} onPress={() => void addStaffMember()}>
                <Text style={styles.primaryText}>{busy ? t.loading : staffRole === 'owner' && newStaffRole === 'manager' ? t.addManager : t.addStaff}</Text>
              </TouchableOpacity>
            </View>
            {staffMembers.length > 1 && <TextInput style={styles.productSearchInput} value={staffSearch} onChangeText={setStaffSearch} placeholderTextColor="#bcb0a5" placeholder={t.searchStaff} autoCapitalize="none" />}
            {visibleStaffMembers.length ? visibleStaffMembers.map((member) => <View key={member.user_id} style={styles.card}>
              <View style={[styles.cardTop, isRtl && styles.rtl]}>
                <View style={styles.homeCardText}>
                  <Text style={[styles.cardTitle, isRtl && styles.textRtl]}>{member.full_name || member.email}</Text>
                  {member.full_name ? <Text style={styles.body} selectable>{member.email}</Text> : null}
                  <Text style={styles.muted}>{member.role === 'owner' ? t.roleOwner : member.role === 'manager' ? t.roleManager : t.roleStaff} · {new Date(member.created_at).toLocaleDateString(lang)}</Text>
                </View>
              </View>
              {member.role !== 'owner' && (staffRole === 'owner' || member.role === 'staff') && <View style={[styles.staffActions, isRtl && styles.rtl]}>
                {staffRole === 'owner' && <TouchableOpacity disabled={busy} style={[styles.staffRoleAction, busy && styles.disabled]} onPress={() => confirmStaffRoleChange(member)}>
                  <Text style={styles.staffRoleActionText}>{member.role === 'staff' ? t.promoteStaff : t.demoteManager}</Text>
                </TouchableOpacity>}
                {(staffRole === 'owner' || member.role === 'staff') && <TouchableOpacity disabled={busy} style={[styles.staffRemoveAction, busy && styles.disabled]} onPress={() => confirmRemoveStaff(member)}>
                  <Text style={styles.dangerText}>{t.removeStaff}</Text>
                </TouchableOpacity>}
              </View>}
            </View>) : staffMembers.length ? <Text style={styles.empty}>{t.noStaffMatch}</Text> : <Text style={styles.empty}>{t.noStaff}</Text>}
          </>}

          {tab === 'memberships' && <>
            {selectedInvoiceCustomerId && selectedMemberGroup && <>
              <TouchableOpacity style={styles.backButton} onPress={() => setSelectedInvoiceCustomerId(null)}><Text style={styles.backButtonText}>← {membershipText.back}</Text></TouchableOpacity>
              <View style={styles.card}>
                <Text style={styles.cardTitle}>{selectedMemberGroup.customer.full_name}</Text>
                {selectedMemberGroup.customer.email ? <Text style={styles.body} selectable>{selectedMemberGroup.customer.email}</Text> : null}
                {selectedMemberGroup.customer.phone ? <Text style={styles.body} selectable>{selectedMemberGroup.customer.phone}</Text> : null}
                {selectedMemberGroup.memberships.map((membership) => <View key={membership.id} style={styles.memberRecord}>
                  <Text style={styles.cardTitle}>{membership.plan_id === 'weekly' ? t.weekly : t.monthly} · {membershipStatusLabel(membership.status)}</Text>
                  <Text style={styles.body}>{coinText.balance}: {membership.coin_balance.toLocaleString(lang)} / {membership.coin_limit.toLocaleString(lang)} Coins</Text>
                  {membership.starts_at ? <Text style={styles.muted}>{t.startedAt}: {new Date(membership.starts_at).toLocaleDateString(lang)}</Text> : null}
                  {membership.ends_at ? <Text style={styles.muted}>{t.expires}: {new Date(membership.ends_at).toLocaleDateString(lang)}</Text> : null}
                </View>)}
              </View>
              <Text style={styles.sectionTitle}>{membershipText.invoices}</Text>
              <View style={styles.card}>{renderInvoiceOrders(selectedMemberGroup.orders)}</View>
            </>}
            {cancelMembershipMode && !selectedInvoiceCustomerId && <>
              <TouchableOpacity style={styles.backButton} onPress={() => setCancelMembershipMode(false)}><Text style={styles.backButtonText}>← {membershipText.cancelBack}</Text></TouchableOpacity>
              <Text style={styles.sectionTitle}>{membershipText.chooseCancel}</Text>
              {cancelMembershipChoices.length ? cancelMembershipChoices.map((membership) => <TouchableOpacity key={membership.id} accessibilityRole="button" style={styles.card} onPress={() => { setMembershipToCancel(membership); setError(''); }}>
                <Text style={styles.cardTitle}>{membership.customer.full_name}</Text>
                <Text style={styles.body}>{membership.plan_id === 'weekly' ? t.weekly : t.monthly} · {membershipStatusLabel(membership.status)}</Text>
                {membership.customer.email ? <Text style={styles.muted}>{membership.customer.email}</Text> : null}
              </TouchableOpacity>) : <Text style={styles.empty}>{membershipText.noMatch}</Text>}
            </>}
            {!cancelMembershipMode && !selectedInvoiceCustomerId && <>
            <TextInput style={styles.productSearchInput} value={membershipSearch} onChangeText={setMembershipSearch} placeholderTextColor="#bcb0a5" placeholder={membershipText.search} />
            <View style={[styles.statusRow, isRtl && styles.rtl]}>
              {(['all', 'weekly', 'monthly'] as const).map((filter) => <TouchableOpacity key={filter} accessibilityRole="button" style={[styles.statusChip, membershipPlanFilter === filter && styles.statusChipSelected]} onPress={() => setMembershipPlanFilter(filter)}>
                <Text style={[styles.statusChipText, membershipPlanFilter === filter && styles.statusChipTextSelected]}>{membershipText[filter]}</Text>
              </TouchableOpacity>)}
              <TouchableOpacity accessibilityRole="button" style={[styles.danger, styles.cancelMembershipLauncher]} onPress={() => { setMembershipSearch(''); setMembershipToCancel(null); setCancelMembershipMode(true); }}><Text style={styles.dangerText}>{membershipText.cancel}</Text></TouchableOpacity>
            </View>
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
            {filteredMemberCustomerGroups.length ? filteredMemberCustomerGroups.map((group) => <View key={group.customer_id} style={styles.card}>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel={membershipText.openInvoices} onPress={() => setSelectedInvoiceCustomerId(group.customer_id)}>
                <Text style={styles.cardTitle}>{group.customer.full_name}</Text>
                <Text style={styles.memberInvoiceLink}>{membershipText.openInvoices} · {group.orders.length} {coinText.orderCount}</Text>
              </TouchableOpacity>
              {group.customer.phone ? <Text style={styles.body} selectable>{group.customer.phone}</Text> : null}
              {group.customer.email ? <Text style={styles.body} selectable>{group.customer.email}</Text> : null}
              {group.memberships.map((membership) => {
                const memberOrders = group.orders.filter((order) => order.membership_id === membership.id && order.payment_method === 'subscription');
                const spent = memberOrders.reduce((total, order) => total + (order.membership_coins_spent ?? 0), 0);
                return <View key={membership.id} style={styles.memberRecord}>
                  <Text style={styles.cardTitle}>{membership.plan_id === 'weekly' ? t.weekly : t.monthly} · {membershipStatusLabel(membership.status)}</Text>
                  <Text style={styles.muted}>ID: {membership.id.slice(0, 8).toUpperCase()}</Text>
                  <Text style={styles.body}>{coinText.spent}: {spent.toLocaleString(lang)} Coins · {coinText.balance}: {membership.coin_balance.toLocaleString(lang)} / {membership.coin_limit.toLocaleString(lang)} Coins</Text>
                  <Text style={styles.muted}>{t.requestedAt}: {new Date(membership.created_at).toLocaleString(lang)}</Text>
                  {membership.starts_at ? <Text style={styles.muted}>{t.startedAt}: {new Date(membership.starts_at).toLocaleDateString(lang)}</Text> : null}
                  {membership.ends_at ? <Text style={styles.muted}>{t.expires}: {new Date(membership.ends_at).toLocaleDateString(lang)}</Text> : null}
                </View>;
              })}
            </View>) : <Text style={styles.empty}>{t.noMemberships}</Text>}
            </>}
          </>}

          {tab === 'customerHistory' && <>
            {selectedInvoiceCustomerId && selectedOrdinaryGroup ? <>
              <TouchableOpacity style={styles.backButton} onPress={() => setSelectedInvoiceCustomerId(null)}><Text style={styles.backButtonText}>← {t.back}</Text></TouchableOpacity>
              <View style={styles.card}>
                <Text style={styles.cardTitle}>{selectedOrdinaryGroup.customer.full_name}</Text>
                {selectedOrdinaryGroup.customer.email ? <Text style={styles.body} selectable>{selectedOrdinaryGroup.customer.email}</Text> : null}
                {selectedOrdinaryGroup.customer.phone ? <Text style={styles.body} selectable>{selectedOrdinaryGroup.customer.phone}</Text> : null}
              </View>
              <Text style={styles.sectionTitle}>{membershipText.invoices}</Text>
              <View style={styles.card}>{renderInvoiceOrders(selectedOrdinaryGroup.orders)}</View>
            </> : <>
              <TextInput style={styles.input} value={customerHistorySearch} onChangeText={setCustomerHistorySearch} placeholderTextColor="#bcb0a5" placeholder={lang === 'ar' ? 'ابحث عن عميل' : lang === 'tr' ? 'Müşteri ara' : 'Search customers'} />
              {ordinaryCustomerGroups.length ? ordinaryCustomerGroups.map((group) => <TouchableOpacity accessibilityRole="button" accessibilityLabel={membershipText.openInvoices} key={group.customer_id} style={styles.card} onPress={() => setSelectedInvoiceCustomerId(group.customer_id)}>
                <Text style={styles.cardTitle}>{group.customer.full_name}</Text>
                {group.customer.phone ? <Text style={styles.body} selectable>{group.customer.phone}</Text> : null}
                {group.customer.email ? <Text style={styles.body} selectable>{group.customer.email}</Text> : null}
                <Text style={styles.memberInvoiceLink}>{membershipText.openInvoices} · {group.orders.length} {coinText.orderCount}</Text>
              </TouchableOpacity>) : <Text style={styles.empty}>{orders.length === 0 ? t.noOrders : coinText.noCustomerOrders}</Text>}
            </>}
          </>}
        </ScrollView>}
        {editingProduct && <View style={styles.productEditorOverlay}>
          <View style={styles.productEditorPanel}>
            <View style={[styles.productEditorHeader, isRtl && styles.rtl]}>
              <View style={styles.productEditorHeading}>
                <Text style={[styles.productEditorTitle, isRtl && styles.textRtl]}>{isNewProduct ? productText.create : productText.edit}</Text>
                <Text style={[styles.productEditorId, isRtl && styles.textRtl]}>{isNewProduct ? makeProductId(editingProduct.name_en || editingProduct.name_tr) || 'ID' : editingProduct.id}</Text>
              </View>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel={productText.close} style={styles.productEditorClose} onPress={() => setEditingProduct(null)}><Text style={styles.productEditorCloseText}>×</Text></TouchableOpacity>
            </View>
            <ScrollView style={styles.productEditorScroll} contentContainerStyle={styles.productEditorContent} keyboardShouldPersistTaps="handled">
              {(productImagePreview?.uri || getProductImage(editingProduct)) ? <Image source={productImagePreview ? { uri: productImagePreview.uri } : getProductImage(editingProduct)!} accessibilityLabel={lang === 'ar' ? editingProduct.name_ar : lang === 'tr' ? editingProduct.name_tr : editingProduct.name_en} style={styles.productEditorImage} resizeMode="cover" /> : null}
              <TouchableOpacity accessibilityRole="button" style={styles.secondary} onPress={() => void chooseProductImage()}><Text style={styles.secondaryText}>{productText.photo}</Text></TouchableOpacity>
              <Text style={[styles.productEditorLabel, isRtl && styles.textRtl]}>Türkçe</Text>
              <TextInput style={[styles.input, isRtl && styles.textRtl]} value={editingProduct.name_tr} placeholderTextColor="#bcb0a5" placeholder="Türkçe ürün adı" onChangeText={(value) => setEditingProduct((current) => current ? { ...current, name_tr: value } : current)} />
              <Text style={[styles.productEditorLabel, isRtl && styles.textRtl]}>العربية</Text>
              <TextInput style={[styles.input, isRtl && styles.textRtl]} value={editingProduct.name_ar} placeholderTextColor="#bcb0a5" placeholder="اسم المنتج بالعربية" onChangeText={(value) => setEditingProduct((current) => current ? { ...current, name_ar: value } : current)} />
              <Text style={styles.productEditorLabel}>English</Text>
              <TextInput style={styles.input} value={editingProduct.name_en} placeholderTextColor="#bcb0a5" placeholder="Product name in English" onChangeText={(value) => setEditingProduct((current) => current ? { ...current, name_en: value } : current)} />
              <Text style={[styles.productEditorLabel, isRtl && styles.textRtl]}>{t.category}</Text>
              <View style={[styles.statusRow, isRtl && styles.rtl]}>{categories.map((category) => <TouchableOpacity key={category} accessibilityRole="button" style={[styles.statusChip, editingProduct.category === category && styles.statusChipSelected]} onPress={() => setEditingProduct((current) => current ? { ...current, category } : current)}><Text style={[styles.statusChipText, editingProduct.category === category && styles.statusChipTextSelected]}>{t[category]}</Text></TouchableOpacity>)}</View>
              <Text style={[styles.productEditorLabel, isRtl && styles.textRtl]}>{t.price}</Text>
              <TextInput style={[styles.input, isRtl && styles.textRtl]} value={String(editingProduct.price_try)} keyboardType="numeric" placeholderTextColor="#bcb0a5" placeholder={t.price} onChangeText={(value) => setEditingProduct((current) => current ? { ...current, price_try: Number.parseInt(value, 10) || 0 } : current)} />
              <View style={styles.productVisibilityStatus}><Text style={styles.productVisibilityStatusText}>{editingProduct.is_active ? t.active : t.inactive}</Text></View>
              {!isNewProduct && !editingProduct.is_active && <TouchableOpacity accessibilityRole="button" disabled={busy} style={styles.secondary} onPress={() => void setProductMenuVisibility(editingProduct, true)}><Text style={styles.secondaryText}>{productText.restore}</Text></TouchableOpacity>}
              <TouchableOpacity accessibilityRole="button" style={styles.secondary} onPress={() => setNutritionEditorOpen((open) => !open)}><Text style={styles.secondaryText}>{nutritionEditorOpen ? nutritionText.hide : nutritionText.edit}</Text></TouchableOpacity>
              {nutritionEditorOpen && <View style={styles.nutritionForm}>
                <Text style={[styles.help, isRtl && styles.textRtl]}>{nutritionText.note}</Text>
                <TextInput style={[styles.input, isRtl && styles.textRtl]} value={editingProduct.nutrition_basis ?? ''} placeholderTextColor="#bcb0a5" placeholder={nutritionText.basis} onChangeText={(value) => setEditingProduct((current) => current ? { ...current, nutrition_basis: value || null } : current)} />
                {nutritionFields.map((field) => <View key={field.key}>
                  <Text style={[styles.muted, isRtl && styles.textRtl]}>{field.label[lang]} ({field.unit})</Text>
                  <TextInput style={[styles.input, isRtl && styles.textRtl]} value={editingProduct.nutrition_facts[field.key] == null ? '' : String(editingProduct.nutrition_facts[field.key])} keyboardType="decimal-pad" placeholderTextColor="#bcb0a5" placeholder="—" onChangeText={(value) => {
                    const parsed = value.trim() === '' ? null : Number.parseFloat(value.replace(',', '.'));
                    setEditingProduct((current) => current ? { ...current, nutrition_facts: { ...current.nutrition_facts, [field.key]: parsed === null ? null : Number.isFinite(parsed) && parsed >= 0 ? parsed : null } } : current);
                  }} />
                </View>)}
              </View>}
              {productEditError ? <Text style={styles.error}>{productEditError}</Text> : null}
            </ScrollView>
            <View style={[styles.productEditorFooter, isRtl && styles.rtl]}>
              <TouchableOpacity disabled={busy} style={styles.productEditorCancel} onPress={() => setEditingProduct(null)}><Text style={styles.productEditorCancelText}>{productText.close}</Text></TouchableOpacity>
              <TouchableOpacity disabled={busy || !editingProduct.name_tr.trim() || !editingProduct.name_ar.trim() || !editingProduct.name_en.trim()} style={[styles.primary, styles.productEditorSave, busy && styles.disabled]} onPress={() => void saveProductEdit()}><Text style={styles.primaryText}>{busy ? t.loading : isNewProduct ? productText.create : t.save}</Text></TouchableOpacity>
            </View>
          </View>
        </View>}
        {productToRemove && <View style={styles.productEditorOverlay}>
          <View style={styles.productRemoveConfirmPanel}>
            <Text style={[styles.productEditorTitle, styles.productConfirmTitle, isRtl && styles.textRtl]}>{productText.confirmTitle}</Text>
            <Text style={[styles.productConfirmName, isRtl && styles.textRtl]}>{lang === 'ar' ? productToRemove.name_ar : lang === 'tr' ? productToRemove.name_tr : productToRemove.name_en}</Text>
            <Text style={[styles.productConfirmBody, isRtl && styles.textRtl]}>{productText.confirmBody}</Text>
            {productEditError ? <Text style={styles.error}>{productEditError}</Text> : null}
            <View style={[styles.productConfirmActions, isRtl && styles.rtl]}>
              <TouchableOpacity disabled={busy} style={styles.productEditorCancel} onPress={() => { setProductToRemove(null); setProductEditError(''); }}><Text style={styles.productEditorCancelText}>{productText.cancelRemove}</Text></TouchableOpacity>
              <TouchableOpacity disabled={busy} style={[styles.productConfirmRemove, busy && styles.disabled]} onPress={() => void setProductMenuVisibility(productToRemove, false)}><Text style={styles.primaryText}>{busy ? t.loading : productText.confirmRemove}</Text></TouchableOpacity>
            </View>
          </View>
        </View>}
        {membershipToCancel && <View style={styles.productEditorOverlay}>
          <View style={styles.productRemoveConfirmPanel}>
            <Text style={[styles.productEditorTitle, styles.productConfirmTitle, isRtl && styles.textRtl]}>{membershipText.confirmTitle}</Text>
            <Text style={[styles.productConfirmName, isRtl && styles.textRtl]}>{membershipToCancel.customer.full_name} · {membershipToCancel.plan_id === 'weekly' ? t.weekly : t.monthly}</Text>
            <Text style={[styles.productConfirmBody, isRtl && styles.textRtl]}>{membershipText.confirmBody}</Text>
            {error ? <Text style={styles.error}>{error}</Text> : null}
            <View style={[styles.productConfirmActions, isRtl && styles.rtl]}>
              <TouchableOpacity disabled={busy} style={styles.productEditorCancel} onPress={() => setMembershipToCancel(null)}><Text style={styles.productEditorCancelText}>{membershipText.cancelBack}</Text></TouchableOpacity>
              <TouchableOpacity disabled={busy} style={[styles.productConfirmRemove, busy && styles.disabled]} onPress={() => void confirmMembershipCancellation()}><Text style={styles.primaryText}>{busy ? t.loading : membershipText.confirm}</Text></TouchableOpacity>
            </View>
          </View>
        </View>}
      </>}
    </SafeAreaView>
    </SafeAreaProvider>
  </Modal>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, width: '100%', backgroundColor: '#111011', alignItems: 'stretch' },
  scroll: { flex: 1, width: '100%', alignSelf: 'stretch' },
  header: { width: '96%', maxWidth: 880, alignSelf: 'center', minHeight: 56, marginTop: 8, paddingHorizontal: 14, borderRadius: 14, backgroundColor: '#29232b', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heading: { color: '#f5eddb', fontSize: 19, fontWeight: '800', flexShrink: 1 }, headerActionButton: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 }, headerAction: { color: '#d9c18c', fontSize: 12, fontWeight: '800' },
  rtl: { flexDirection: 'row-reverse' }, textRtl: { textAlign: 'right', writingDirection: 'rtl' },
  login: { flexGrow: 1, width: '96%', maxWidth: 480, alignSelf: 'center', justifyContent: 'center', padding: 20 }, loginTitle: { color: '#f4eadb', fontSize: 22, fontWeight: '800', marginBottom: 15 }, fieldLabel: { color: '#ded1c3', fontSize: 13, fontWeight: '800', marginTop: 5, marginBottom: 2 },
  input: { minHeight: 44, backgroundColor: '#1d1b1c', borderWidth: 1, borderColor: '#51474a', borderRadius: 10, paddingHorizontal: 12, marginTop: 9, color: '#f4eadb', fontSize: 14 },
  textLink: { alignSelf: 'flex-start', paddingHorizontal: 3, paddingVertical: 12 },
  help: { color: '#bbb0a6', fontSize: 12, lineHeight: 18, marginTop: 12 }, error: { color: '#ffa598', fontSize: 12, marginVertical: 10, lineHeight: 18 }, saved: { color: '#a9d8ae', fontSize: 12, fontWeight: '700', marginVertical: 7 },
  primary: { minHeight: 44, backgroundColor: '#55434e', borderRadius: 11, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, marginTop: 11 }, primaryText: { color: '#f4e7ca', fontSize: 12, fontWeight: '800' }, disabled: { opacity: 0.6 },
  secondary: { minHeight: 44, backgroundColor: '#30282b', borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, marginTop: 8 }, secondaryText: { color: '#ded1c3', fontSize: 12, fontWeight: '800', textAlign: 'center' },
  danger: { minHeight: 44, backgroundColor: '#43282a', borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, marginTop: 8 }, dangerText: { color: '#ffa598', fontSize: 12, fontWeight: '800', textAlign: 'center' },
  staffActions: { width: '100%', flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }, staffRoleAction: { flex: 1, minWidth: 120, minHeight: 44, backgroundColor: '#30282b', borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 }, staffRoleActionText: { color: '#ded1c3', fontSize: 11, fontWeight: '800', textAlign: 'center' }, staffRemoveAction: { flex: 1, minWidth: 120, minHeight: 44, backgroundColor: '#43282a', borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 },
  toolbar: { width: '96%', maxWidth: 880, alignSelf: 'center', paddingHorizontal: 8, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4 }, userEmail: { color: '#bbb0a6', fontSize: 11, flex: 1, flexShrink: 1 }, tabs: { gap: 7, paddingHorizontal: 14, paddingVertical: 7 }, tab: { paddingHorizontal: 13, paddingVertical: 9, backgroundColor: '#30282b', borderRadius: 10 }, tabSelected: { backgroundColor: '#55434e' }, tabText: { color: '#ded1c3', fontWeight: '700', fontSize: 12 }, tabTextSelected: { color: '#f4e7ca' },
  content: { width: '96%', maxWidth: 880, alignSelf: 'center', alignItems: 'stretch', paddingTop: 10, paddingHorizontal: 10, paddingBottom: 28, gap: 10 }, loader: { marginTop: 35 }, empty: { color: '#bbb0a6', textAlign: 'center', padding: 24 }, card: { width: '100%', alignSelf: 'stretch', backgroundColor: '#1d1b1c', borderWidth: 1, borderColor: '#393234', borderRadius: 14, padding: 14 }, cardTop: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }, cardTitle: { color: '#f4eadb', fontSize: 15, fontWeight: '800', marginBottom: 8, flexShrink: 1 }, body: { color: '#ded1c3', fontSize: 12, lineHeight: 18, marginTop: 3, flexShrink: 1 }, muted: { color: '#bcb0a5', fontSize: 11, marginTop: 6, flexShrink: 1 }, money: { color: '#f4eadb', fontSize: 14, fontWeight: '800', marginTop: 8 }, statusRow: { width: '100%', flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 7 }, statusChip: { minHeight: 44, borderWidth: 1, borderColor: '#51474a', borderRadius: 9, paddingVertical: 8, paddingHorizontal: 10, justifyContent: 'center' }, statusChipSelected: { backgroundColor: '#55434e', borderColor: '#55434e' }, statusChipText: { color: '#ded1c3', fontSize: 11, fontWeight: '700' }, statusChipTextSelected: { color: '#f4e7ca' }, salesGrid: { width: '100%', flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, salesTile: { width: '48%', flexBasis: '48%', flexGrow: 0, minWidth: 0, backgroundColor: '#111011', borderRadius: 10, padding: 10 }, salesAmount: { color: '#f4eadb', fontSize: 17, fontWeight: '800', marginTop: 4 },
  pageToolbar: { width: '96%', maxWidth: 880, alignSelf: 'center', paddingHorizontal: 14, paddingVertical: 10, marginTop: 6, backgroundColor: '#1d1b1c', borderWidth: 1, borderColor: '#393234', borderRadius: 12 }, backButton: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center', paddingHorizontal: 3 }, backButtonText: { color: '#e0bb90', fontSize: 13, fontWeight: '800' }, pageTitle: { color: '#f4eadb', fontSize: 19, fontWeight: '800', marginTop: 3 }, sectionTitle: { color: '#f4eadb', fontSize: 16, fontWeight: '800', marginTop: 5 }, homeCard: { width: '100%', flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#1d1b1c', borderWidth: 1, borderColor: '#393234', borderRadius: 14, padding: 14 }, homeCardText: { flex: 1, minWidth: 0 }, homeCardTitle: { color: '#f4eadb', fontSize: 16, fontWeight: '800' }, homeCardDetail: { color: '#bbb0a6', fontSize: 12, lineHeight: 18, marginTop: 4 }, homeCardBadge: { color: '#e0bb90', fontSize: 12, fontWeight: '800', marginTop: 7 }, homeCardArrow: { color: '#c27b3d', fontSize: 25, fontWeight: '800', paddingHorizontal: 4 },
  coinHistoryBox: { marginTop: 8, padding: 10, borderRadius: 10, backgroundColor: '#111011', borderWidth: 1, borderColor: '#393234' }, coinHistoryEntry: { borderBottomWidth: 1, borderBottomColor: '#393234', paddingVertical: 7 }, memberRecord: { marginTop: 12, padding: 10, borderRadius: 10, backgroundColor: '#111011' }, coinHistoryDay: { color: '#e0bb90', fontSize: 12, fontWeight: '800', marginTop: 9 },
  memberInvoiceLink: { color: '#e0bb90', fontSize: 12, fontWeight: '800', marginTop: 5 }, cancelMembershipLauncher: { width: '100%', marginTop: 6 },
  productSearchInput: { minHeight: 48, backgroundColor: '#1d1b1c', borderWidth: 1, borderColor: '#51474a', borderRadius: 12, paddingHorizontal: 14, color: '#f4eadb', fontSize: 14 },
  productActionRow: { width: '100%', flexDirection: 'row', alignItems: 'stretch', gap: 8 }, productAddButton: { flex: 1.55, marginTop: 0, minWidth: 0 }, productRemoveAction: { flex: 1, minWidth: 0, minHeight: 44, marginTop: 0, paddingHorizontal: 8, paddingVertical: 6, alignItems: 'center', justifyContent: 'center', borderRadius: 11, backgroundColor: '#43282a', borderWidth: 1, borderColor: '#684044' }, productRemoveActionSelected: { backgroundColor: '#55434e', borderColor: '#55434e' }, productRemoveActionText: { color: '#ffa598', fontSize: 11, fontWeight: '800', textAlign: 'center' }, productRemoveActionTextSelected: { color: '#f4e7ca' }, productRemoveHelp: { color: '#ffa598', fontSize: 12, fontWeight: '700', marginTop: -4 }, productTileSelectable: { borderColor: '#c27b3d', borderWidth: 2 }, productVisibilityStatus: { minHeight: 44, marginTop: 8, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: '#30282b' }, productVisibilityStatusText: { color: '#ded1c3', fontSize: 12, fontWeight: '800' }, productRemoveConfirmPanel: { width: '100%', maxWidth: 420, padding: 20, borderRadius: 18, backgroundColor: '#1d1b1c' }, productConfirmTitle: { color: '#f4eadb', fontSize: 19, textAlign: 'center' }, productConfirmName: { color: '#f4eadb', fontSize: 16, fontWeight: '800', textAlign: 'center', marginTop: 12 }, productConfirmBody: { color: '#bbb0a6', fontSize: 13, lineHeight: 19, textAlign: 'center', marginTop: 8 }, productConfirmActions: { flexDirection: 'row', gap: 9, marginTop: 18 }, productConfirmRemove: { flex: 1, minHeight: 46, borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8, backgroundColor: '#bc5449' },
  productGrid: { width: '100%', flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-start', alignItems: 'stretch', gap: 10 },
  productTile: { backgroundColor: '#1d1b1c', borderWidth: 1, borderColor: '#393234', borderRadius: 14, overflow: 'hidden', marginBottom: 2 }, productTileImage: { width: '100%', height: 118, backgroundColor: '#252223' }, productTileFallback: { alignItems: 'center', justifyContent: 'center' }, productTileFallbackMark: { color: '#b86b3c', fontSize: 30, fontWeight: '800' }, productTileInfo: { paddingHorizontal: 10, paddingVertical: 9, gap: 5 }, productTileName: { color: '#f4eadb', fontSize: 13, lineHeight: 17, fontWeight: '800', minHeight: 34 }, productTileMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 5 }, productTilePrice: { color: '#f4eadb', fontSize: 12, fontWeight: '800' }, productTileStatus: { fontSize: 9, fontWeight: '800', borderRadius: 8, paddingHorizontal: 7, paddingVertical: 4, overflow: 'hidden' }, productTileStatusActive: { backgroundColor: '#26392c', color: '#a9d8ae' }, productTileStatusHidden: { backgroundColor: '#252223', color: '#bbb0a6' }, productTileHint: { color: '#bcb0a5', fontSize: 10 },
  productEditorOverlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 50, elevation: 50, backgroundColor: 'rgba(25,20,25,0.68)', justifyContent: 'center', alignItems: 'center', padding: 12 }, productEditorPanel: { width: '100%', maxWidth: 620, height: '94%', maxHeight: '94%', backgroundColor: '#1d1b1c', borderRadius: 18, overflow: 'hidden', alignSelf: 'center' }, productEditorHeader: { minHeight: 64, backgroundColor: '#29232b', paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }, productEditorHeading: { flex: 1, minWidth: 0 }, productEditorTitle: { color: '#f5eddb', fontSize: 17, fontWeight: '800' }, productEditorId: { color: '#c9b9a2', fontSize: 10, marginTop: 3 }, productEditorClose: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }, productEditorCloseText: { color: '#f5eddb', fontSize: 30, lineHeight: 34 }, productEditorScroll: { flex: 1, minHeight: 0 }, productEditorContent: { padding: 14, paddingBottom: 20 }, productEditorImage: { width: '100%', height: 180, borderRadius: 12, marginBottom: 6, backgroundColor: '#252223' }, productEditorLabel: { color: '#ded1c3', fontSize: 12, fontWeight: '800', marginTop: 7 }, productEditorFooter: { minHeight: 68, paddingHorizontal: 12, paddingVertical: 8, borderTopWidth: 1, borderTopColor: '#393234', flexDirection: 'row', alignItems: 'center', gap: 8 }, productEditorCancel: { flex: 1, minHeight: 46, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: '#30282b' }, productEditorCancelText: { color: '#ded1c3', fontSize: 12, fontWeight: '800' }, productEditorSave: { flex: 1, marginTop: 0 },
  pullIndicator: { width: '100%', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }, pullIndicatorText: { color: '#e0bb90', fontSize: 12, fontWeight: '700' },
  nutritionForm: { marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#393234' },
});
