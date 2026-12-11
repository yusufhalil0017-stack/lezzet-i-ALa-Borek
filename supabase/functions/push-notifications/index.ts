type OutboxRecord = {
  id: number;
  event_type: string;
  recipient_role: 'customer' | 'staff';
  customer_id: string | null;
  order_id: string | null;
  membership_id: string | null;
};

type DeviceToken = { expo_push_token: string; language: 'ar' | 'tr' | 'en' };

const messages: Record<string, Record<'ar' | 'tr' | 'en', { title: string; body: string }>> = {
  order_new: {
    ar: { title: 'طلب جديد', body: 'وصل طلب جديد إلى المحل. افتح لوحة الموظف لمراجعته.' },
    tr: { title: 'Yeni sipariş', body: 'Mağazaya yeni bir sipariş geldi. İncelemek için personel panelini açın.' },
    en: { title: 'New order', body: 'A new order arrived. Open the staff dashboard to review it.' },
  },
  order_confirmed: {
    ar: { title: 'تم تأكيد الطلب', body: 'أكد المحل طلبك.' },
    tr: { title: 'Sipariş onaylandı', body: 'Mağaza siparişinizi onayladı.' },
    en: { title: 'Order confirmed', body: 'The shop confirmed your order.' },
  },
  order_preparing: {
    ar: { title: 'طلبك قيد التحضير', body: 'بدأ المحل بتحضير طلبك.' },
    tr: { title: 'Siparişiniz hazırlanıyor', body: 'Mağaza siparişinizi hazırlamaya başladı.' },
    en: { title: 'Order is being prepared', body: 'The shop started preparing your order.' },
  },
  order_ready: {
    ar: { title: 'طلبك جاهز', body: 'طلبك جاهز للاستلام.' },
    tr: { title: 'Siparişiniz hazır', body: 'Siparişiniz teslim alınmaya hazır.' },
    en: { title: 'Your order is ready', body: 'Your order is ready for pickup.' },
  },
  order_out_for_delivery: {
    ar: { title: 'طلبك في الطريق', body: 'خرج طلبك للتوصيل.' },
    tr: { title: 'Siparişiniz yolda', body: 'Siparişiniz teslim edilmek üzere yola çıktı.' },
    en: { title: 'Order is on the way', body: 'Your order is out for delivery.' },
  },
  order_completed: {
    ar: { title: 'اكتمل الطلب', body: 'تم إكمال طلبك. شكرًا لزيارتك.' },
    tr: { title: 'Sipariş tamamlandı', body: 'Siparişiniz tamamlandı. Bizi tercih ettiğiniz için teşekkürler.' },
    en: { title: 'Order completed', body: 'Your order is complete. Thank you.' },
  },
  order_cancelled: {
    ar: { title: 'تم إلغاء الطلب', body: 'ألغى المحل طلبك. تواصل معنا إذا احتجت إلى مساعدة.' },
    tr: { title: 'Sipariş iptal edildi', body: 'Mağaza siparişinizi iptal etti. Yardıma ihtiyacınız olursa bize ulaşın.' },
    en: { title: 'Order cancelled', body: 'The shop cancelled your order. Contact us if you need help.' },
  },
  payment_confirmed: {
    ar: { title: 'تم تأكيد الدفع', body: 'أكد المحل استلام دفعتك.' },
    tr: { title: 'Ödeme onaylandı', body: 'Mağaza ödemenizi aldığını onayladı.' },
    en: { title: 'Payment confirmed', body: 'The shop confirmed receiving your payment.' },
  },
  subscription_confirmed: {
    ar: { title: 'تم تفعيل اشتراكك', body: 'وافق المحل على اشتراكك وأصبح رصيدك متاحًا.' },
    tr: { title: 'Üyeliğiniz etkinleştirildi', body: 'Mağaza üyeliğinizi onayladı. Bakiyeniz kullanıma hazır.' },
    en: { title: 'Membership activated', body: 'The shop approved your membership. Your balance is ready.' },
  },
  subscription_cancelled: {
    ar: { title: 'تم إلغاء الاشتراك', body: 'تم إلغاء اشتراكك. تواصل مع المحل إذا كان هذا غير متوقع.' },
    tr: { title: 'Üyelik iptal edildi', body: 'Üyeliğiniz iptal edildi. Beklenmedik bir durumsa mağazayla iletişime geçin.' },
    en: { title: 'Membership cancelled', body: 'Your membership was cancelled. Contact the shop if this was unexpected.' },
  },
  welcome: {
    ar: { title: 'مرحبًا بك', body: 'أهلًا بك في تطبيق Lezzet-i Âlâ Börek.' },
    tr: { title: 'Hoş geldiniz', body: 'Lezzet-i Âlâ Börek uygulamasına hoş geldiniz.' },
    en: { title: 'Welcome', body: 'Welcome to the Lezzet-i Âlâ Börek app.' },
  },
};

Deno.serve(async (request) => {
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  const expectedSecret = Deno.env.get('NOTIFICATION_WEBHOOK_SECRET');
  if (!expectedSecret || request.headers.get('x-notification-secret') !== expectedSecret) {
    return new Response('Unauthorized', { status: 401 });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceRoleKey) return new Response('Push service is not configured', { status: 503 });

  const webhook = await request.json().catch(() => null) as { record?: OutboxRecord } | null;
  const record = webhook?.record;
  if (!record?.id || !record.event_type || !record.recipient_role) return new Response('Invalid outbox event', { status: 400 });
  const messageSet = messages[record.event_type];
  if (!messageSet) return new Response('Unknown event type', { status: 200 });

  const tokensUrl = new URL(`${supabaseUrl}/rest/v1/push_device_tokens`);
  tokensUrl.searchParams.set('select', 'expo_push_token,language');
  tokensUrl.searchParams.set('recipient_role', `eq.${record.recipient_role}`);
  if (record.recipient_role === 'customer') {
    if (!record.customer_id) return new Response('Missing customer id', { status: 400 });
    tokensUrl.searchParams.set('customer_id', `eq.${record.customer_id}`);
  }
  const headers = { apikey: serviceRoleKey, Authorization: `Bearer ${serviceRoleKey}` };
  const tokenResponse = await fetch(tokensUrl, { headers });
  if (!tokenResponse.ok) return new Response('Could not read notification devices', { status: 502 });
  const devices = await tokenResponse.json() as DeviceToken[];
  const pushMessages = devices.map((device) => {
    const localized = messageSet[device.language] ?? messageSet.en;
    return {
      to: device.expo_push_token,
      sound: 'default',
      title: localized.title,
      body: localized.body,
      channelId: 'orders',
      data: { eventType: record.event_type, orderId: record.order_id, membershipId: record.membership_id },
    };
  });

  for (let i = 0; i < pushMessages.length; i += 100) {
    const response = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(pushMessages.slice(i, i + 100)),
    });
    if (!response.ok) return new Response('Expo push delivery failed', { status: 502 });
  }

  const deliveredUrl = new URL(`${supabaseUrl}/rest/v1/notification_outbox`);
  deliveredUrl.searchParams.set('id', `eq.${record.id}`);
  const updateResponse = await fetch(deliveredUrl, {
    method: 'PATCH',
    headers: { ...headers, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify({ delivered_at: new Date().toISOString() }),
  });
  if (!updateResponse.ok) return new Response('Push delivered but outbox update failed', { status: 502 });
  return Response.json({ delivered: pushMessages.length });
});
