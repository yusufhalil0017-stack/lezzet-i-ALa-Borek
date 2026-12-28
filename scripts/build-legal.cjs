const fs = require('node:fs');
const path = require('node:path');

const publicDir = path.join(__dirname, '..', 'public');
const content = {
  en: {
    privacy: 'Privacy Policy', terms: 'Terms of Service', updated: 'Last updated 22 December 2026',
    home: 'Back to restaurant', contact: 'Contact the restaurant', language: 'Language',
    privacyIntro: 'This policy explains how Lezzet-i Âlâ Börek handles personal information when you use our app or website.',
    termsIntro: 'These terms explain how to use the Lezzet-i Âlâ Börek ordering and membership service.',
    privacySections: [
      ['Reports and moderation', 'If you report an issue, we store your account identifier, the report and its time for review. The restaurant owner can review profile photos and may record moderation actions, including reasons for blocking an account or removing a photo.'],
      ['Who we are', 'Lezzet-i Âlâ Börek operates this service. You can contact us using the details below for privacy questions or requests.'],
      ['Information we collect', 'When you create an account, we process your name, email, optional phone number and authentication information. If you add a profile photo, we store it to display in your profile. Orders include products, quantities, prices, time, status and payment confirmation. Membership records include the plan, dates, Coins balance and usage.'],
      ['How we use it', 'We use this information to sign you in, manage orders and memberships, confirm payments at the shop, provide support, protect the service and meet applicable legal or accounting obligations. Browsing the menu does not require an account.'],
      ['Notifications', 'If you allow push notifications, we process a device push token and language preference to send relevant order or membership updates. You can turn notifications off in your device settings.'],
      ['Sharing and service providers', 'Authorized shop staff can access information needed to manage orders and memberships. Supabase provides authentication, database and storage services. Expo and the relevant Apple or Google platform may deliver notifications. Our configured email provider may send account and password-reset emails. Providers may process data in countries where their systems operate.'],
      ['Payments and tracking', 'Payments are made at the shop. The app does not collect card or bank details. We do not sell personal information or use it for third-party advertising. Essential session storage keeps you signed in.'],
      ['Retention and your choices', 'We keep information as needed to provide the service and meet applicable legal, tax and accounting obligations. Customers can request permanent deletion in Profile → Account actions → Delete account. Active memberships and unfinished orders are cancelled and personal profile details are removed. Limited records may be retained when required by law. Contact us for access, correction or help with deletion.'],
      ['Security and updates', 'We use access controls and service-provider safeguards to protect information. No online service can guarantee absolute security. We will update this page and its date when this policy changes.']
    ],
    termsSections: [
      ['Using the service', 'You can browse the menu without an account. Keep your sign-in details secure and provide accurate information when placing an order or creating an account.'],
      ['Orders and pickup', 'Orders are collected and paid for at the restaurant. Staff confirm payment before preparation. Product availability and prices may change; review the order total before submitting. Contact the restaurant if you need help with an order.'],
      ['Memberships and Coins', 'Membership is optional. A plan starts after the shop confirms payment. Coins may be used for eligible products under the plan limits shown in the app. You can also order without using Coins and pay at the shop.'],
      ['Responsible use', 'Do not misuse accounts, interfere with the service or submit fraudulent orders. Contact the restaurant about account or service issues.'],
      ['Privacy and changes', 'Our Privacy Policy explains how we handle personal information. We may update these terms as the service changes and will show the updated date here.']
    ]
  },
  tr: {
    privacy: 'Gizlilik Politikası', terms: 'Hizmet Şartları', updated: 'Son güncelleme 22 Aralık 2026',
    home: 'Restorana dön', contact: 'Restoranla iletişim', language: 'Dil',
    privacyIntro: 'Bu politika, Lezzet-i Âlâ Börek uygulamasını veya web sitesini kullandığınızda kişisel bilgilerin nasıl işlendiğini açıklar.',
    termsIntro: 'Bu şartlar, Lezzet-i Âlâ Börek sipariş ve üyelik hizmetinin kullanımını açıklar.',
    privacySections: [
      ['Bildirimler ve moderasyon', 'Bir sorun bildirdiğinizde hesap kimliğinizi, bildirimi ve zamanını inceleme için saklarız. Restoran sahibi profil fotoğraflarını inceleyebilir ve hesap engelleme veya fotoğraf kaldırma nedenleri dahil moderasyon işlemlerini kaydedebilir.'],
      ['Biz kimiz', 'Bu hizmeti Lezzet-i Âlâ Börek işletir. Gizlilik soruları ve talepleriniz için aşağıdaki bilgilerden bize ulaşabilirsiniz.'],
      ['Topladığımız bilgiler', 'Hesap açarken adınızı, e-posta adresinizi, isteğe bağlı telefon numaranızı ve kimlik doğrulama bilgilerinizi işleriz. Profil fotoğrafı eklerseniz profilinizde göstermek için saklarız. Siparişler ürünleri, adetleri, fiyatları, zamanı, durumu ve ödeme onayını içerir. Üyelik kayıtları paket, tarihler, Coins bakiyesi ve kullanımını içerir.'],
      ['Bilgileri nasıl kullanırız', 'Bilgileri giriş, sipariş ve üyelik yönetimi, mağazada ödeme onayı, destek, hizmet güvenliği ve yasal veya muhasebe yükümlülükleri için kullanırız. Menüyü hesap açmadan inceleyebilirsiniz.'],
      ['Bildirimler', 'İzin verirseniz sipariş ve üyelik güncellemeleri için cihaz bildirim belirtecini ve dil tercihinizi işleriz. Bildirimleri cihaz ayarlarından kapatabilirsiniz.'],
      ['Hizmet sağlayıcıları', 'Yetkili personel sipariş ve üyelik yönetimi için gereken bilgilere erişebilir. Supabase kimlik doğrulama, veri tabanı ve depolama sağlar. Expo ve Apple veya Google bildirimleri iletebilir. Yapılandırılmış e-posta sağlayıcımız hesap ve şifre sıfırlama e-postaları gönderebilir. Veriler sağlayıcıların sistemlerinin bulunduğu ülkelerde işlenebilir.'],
      ['Ödeme ve takip', 'Ödemeler restoranda yapılır. Uygulama kart veya banka bilgisi toplamaz. Kişisel bilgileri satmayız veya üçüncü taraf reklamları için kullanmayız. Oturum için gerekli depolama girişinizi açık tutar.'],
      ['Saklama ve tercihleriniz', 'Bilgileri hizmet ve yasal, vergi ve muhasebe yükümlülükleri için gerektiği sürece saklarız. Müşteriler Profil → Hesap işlemleri → Hesabı sil yoluyla hesaplarını kalıcı olarak silebilir. Etkin üyelikler ve tamamlanmamış siparişler iptal edilir, kişisel profil bilgileri kaldırılır. Yasal olarak gerekli sınırlı kayıtlar saklanabilir. Erişim, düzeltme veya silme konusunda yardım için bize ulaşın.'],
      ['Güvenlik ve güncellemeler', 'Bilgileri korumak için erişim kontrolleri ve sağlayıcı önlemleri kullanırız. Hiçbir çevrimiçi hizmet mutlak güvenlik sağlayamaz. Politika değiştiğinde sayfayı ve tarihi güncelleriz.']
    ],
    termsSections: [
      ['Hizmetin kullanımı', 'Menüyü hesap açmadan inceleyebilirsiniz. Giriş bilgilerinizi koruyun ve sipariş veya hesap oluştururken doğru bilgi verin.'],
      ['Sipariş ve teslim alma', 'Siparişler restorandan alınır ve orada ödenir. Hazırlıktan önce personel ödemeyi onaylar. Ürünler ve fiyatlar değişebilir. Göndermeden önce toplamı kontrol edin. Yardım için restoranla iletişime geçin.'],
      ['Üyelik ve Coins', 'Üyelik isteğe bağlıdır. Paket ödeme onayından sonra başlar. Coins, uygulamada gösterilen paket sınırları içinde uygun ürünlerde kullanılabilir. Coins kullanmadan da sipariş verip restoranda ödeme yapabilirsiniz.'],
      ['Güvenli kullanım', 'Hesapları kötüye kullanmayın, hizmete müdahale etmeyin veya sahte sipariş vermeyin. Sorunlar için restoranla iletişime geçin.'],
      ['Gizlilik ve değişiklikler', 'Gizlilik Politikamız kişisel verilerin nasıl işlendiğini açıklar. Hizmet değiştikçe şartları güncelleyebiliriz ve tarihi burada belirtiriz.']
    ]
  },
  ar: {
    privacy: 'سياسة الخصوصية', terms: 'شروط الخدمة', updated: 'آخر تحديث 22 ديسمبر 2026',
    home: 'العودة إلى المطعم', contact: 'التواصل مع المطعم', language: 'اللغة',
    privacyIntro: 'تشرح هذه السياسة كيفية تعامل Lezzet-i Âlâ Börek مع بياناتك عند استخدام التطبيق أو الموقع.',
    termsIntro: 'توضح هذه الشروط كيفية استخدام خدمة الطلبات والعضوية في Lezzet-i Âlâ Börek.',
    privacySections: [
      ['البلاغات والمراجعة', 'عند الإبلاغ عن مشكلة نخزن معرّف حسابك والبلاغ ووقته لمراجعته. يستطيع مالك المطعم مراجعة صور الملفات الشخصية وتسجيل إجراءات المراجعة، بما فيها أسباب حظر الحساب أو إزالة الصورة.'],
      ['من نحن', 'يدير Lezzet-i Âlâ Börek هذه الخدمة. يمكنك التواصل معنا بشأن الخصوصية عبر البيانات أدناه.'],
      ['البيانات التي نجمعها', 'عند إنشاء حساب نعالج الاسم والبريد الإلكتروني ورقم الهاتف الاختياري وبيانات المصادقة. إذا أضفت صورة شخصية نخزنها لعرضها في ملفك. تشمل الطلبات المنتجات والكميات والأسعار والوقت والحالة وتأكيد الدفع. تشمل سجلات العضوية الباقة والتواريخ ورصيد Coins واستخدامه.'],
      ['كيف نستخدم البيانات', 'نستخدم البيانات لتسجيل الدخول وإدارة الطلبات والعضويات وتأكيد الدفع في المحل وتقديم الدعم وحماية الخدمة والوفاء بالالتزامات القانونية والمحاسبية. يمكنك تصفح القائمة دون حساب.'],
      ['الإشعارات', 'إذا سمحت بالإشعارات نعالج رمز إشعارات الجهاز وتفضيل اللغة لإرسال تحديثات الطلبات والعضوية. يمكنك إيقافها من إعدادات جهازك.'],
      ['مشاركة البيانات ومزودو الخدمة', 'يمكن للموظفين المخولين الوصول إلى البيانات اللازمة لإدارة الطلبات والعضويات. تقدم Supabase خدمات المصادقة وقاعدة البيانات والتخزين. قد ترسل Expo ومنصة Apple أو Google الإشعارات. وقد يرسل مزود البريد رسائل الحساب وإعادة تعيين كلمة المرور. قد تُعالج البيانات في البلدان التي تعمل فيها أنظمة المزودين.'],
      ['الدفع والتتبع', 'يتم الدفع في المحل. لا يجمع التطبيق بيانات البطاقة أو البنك. لا نبيع البيانات الشخصية ولا نستخدمها لإعلانات الأطراف الأخرى. يُستخدم تخزين الجلسة الضروري لإبقائك مسجلًا للدخول.'],
      ['الاحتفاظ وخياراتك', 'نحتفظ بالبيانات بالقدر اللازم لتقديم الخدمة والوفاء بالالتزامات القانونية والضريبية والمحاسبية. يستطيع العميل حذف حسابه نهائيًا من الملف الشخصي ثم إجراءات الحساب ثم حذف الحساب. تُلغى العضويات النشطة والطلبات غير المكتملة وتُزال بيانات الملف الشخصي. قد تُحفظ سجلات محدودة إذا تطلب القانون ذلك. تواصل معنا للاطلاع على بياناتك أو تصحيحها أو للمساعدة في الحذف.'],
      ['الأمان والتحديثات', 'نستخدم ضوابط الوصول وإجراءات حماية مزودي الخدمة لحماية البيانات. لا يمكن لأي خدمة عبر الإنترنت ضمان الأمان المطلق. نحدّث هذه الصفحة وتاريخها عند تغيير السياسة.']
    ],
    termsSections: [
      ['استخدام الخدمة', 'يمكنك تصفح القائمة دون حساب. حافظ على سرية بيانات الدخول وقدّم معلومات صحيحة عند الطلب أو إنشاء حساب.'],
      ['الطلبات والاستلام', 'تُستلم الطلبات وتُدفع قيمتها في المطعم. يؤكد الموظفون الدفع قبل التحضير. قد تتغير الأسعار وتوفر المنتجات، لذا راجع الإجمالي قبل الإرسال. تواصل مع المطعم للمساعدة في طلبك.'],
      ['العضوية وCoins', 'العضوية اختيارية وتبدأ بعد تأكيد الدفع من المحل. يمكن استخدام Coins للمنتجات المؤهلة ضمن حدود الباقة المعروضة. يمكنك أيضًا الطلب دون استخدام Coins والدفع في المحل.'],
      ['الاستخدام المسؤول', 'تجنب إساءة استخدام الحسابات أو تعطيل الخدمة أو إرسال طلبات احتيالية. تواصل مع المطعم عند وجود مشكلة.'],
      ['الخصوصية والتغييرات', 'تشرح سياسة الخصوصية كيفية التعامل مع بياناتك. قد نحدّث الشروط مع تغير الخدمة ونبيّن تاريخ التحديث هنا.']
    ]
  }
};

const escape = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
for (const type of ['privacy', 'terms']) {
  const file = type === 'privacy' ? 'privacy-policy.html' : 'terms-of-service.html';
  const other = type === 'privacy' ? 'terms-of-service.html' : 'privacy-policy.html';
  const articles = Object.entries(content).map(([lang, c]) => {
    const sections = c[type + 'Sections'].map(([title, body], i) =>
      `<section><h2><span>${String(i + 1).padStart(2, '0')}</span> ${escape(title)}</h2><p>${escape(body)}</p></section>`).join('\n');
    return `<article data-language="${lang}" lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}" ${lang === 'en' ? '' : 'hidden'}>
      <a class="back" href="/">${escape(c.home)}</a>
      <div class="eyebrow">LEZZET-İ ÂLÂ BÖREK</div><h1>${escape(c[type])}</h1>
      <p class="date">${escape(c.updated)}</p><p class="intro">${escape(c[type + 'Intro'])}</p>
      ${sections}
      <section class="contact"><h2>${escape(c.contact)}</h2><p>Lezzet-i Âlâ Börek<br>Girne Caddesi, Polis Sokak No. 2, Lefkoşa, KKTC<br><a href="tel:+905391299954">0539 129 99 54</a></p></section>
      <a class="other" href="${other}" data-other>${escape(c[type === 'privacy' ? 'terms' : 'privacy'])} →</a>
    </article>`;
  }).join('\n');
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${content.en[type]} | Lezzet-i Âlâ Börek</title><link rel="stylesheet" href="legal/legal.css">
<script src="legal/legal.js" defer></script></head><body>
<header><a class="brand" href="/"><img src="legal/restaurant-logo.png" alt=""><span>Lezzet-i Âlâ Börek</span></a>
<nav aria-label="Language"><button data-lang="en">EN</button><button data-lang="tr">TR</button><button data-lang="ar">AR</button></nav></header>
<main>${articles}</main><footer>© Lezzet-i Âlâ Börek</footer></body></html>`;
  fs.writeFileSync(path.join(publicDir, file), html, 'utf8');
}
