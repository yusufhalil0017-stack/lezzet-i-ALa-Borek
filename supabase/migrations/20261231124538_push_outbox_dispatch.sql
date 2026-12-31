-- Deliver new outbox events through Expo. Existing events are deliberately excluded.
create extension if not exists pg_net;
create extension if not exists pg_cron;

create schema if not exists notification_internal;
revoke all on schema notification_internal from public, anon, authenticated;

create table if not exists notification_internal.dispatch_config (
  singleton boolean primary key default true check (singleton),
  start_at timestamptz not null default now()
);
insert into notification_internal.dispatch_config(singleton) values (true)
on conflict (singleton) do nothing;

create table if not exists notification_internal.push_dispatch (
  outbox_id bigint not null references public.notification_outbox(id) on delete cascade,
  device_hash text not null,
  state text not null default 'pending' check (state in ('pending','inflight','accepted','failed')),
  request_id bigint,
  attempts integer not null default 0,
  queued_at timestamptz,
  next_attempt_at timestamptz not null default now(),
  ticket_id text,
  last_error text,
  primary key (outbox_id, device_hash)
);
alter table notification_internal.dispatch_config enable row level security;
alter table notification_internal.push_dispatch enable row level security;
revoke all on all tables in schema notification_internal from public, anon, authenticated;

create or replace function notification_internal.message_for(p_event text, p_lang text)
returns jsonb language sql immutable set search_path = pg_catalog as $fn$
  select coalesce(('{"order_new":{"ar":{"title":"طلب جديد","body":"وصل طلب جديد إلى المحل. افتح لوحة الموظف لمراجعته."},"tr":{"title":"Yeni sipariş","body":"Mağazaya yeni bir sipariş geldi. İncelemek için personel panelini açın."},"en":{"title":"New order","body":"A new order arrived. Open the staff dashboard to review it."}},"order_confirmed":{"ar":{"title":"تم تأكيد الطلب","body":"أكد المحل طلبك."},"tr":{"title":"Sipariş onaylandı","body":"Mağaza siparişinizi onayladı."},"en":{"title":"Order confirmed","body":"The shop confirmed your order."}},"order_preparing":{"ar":{"title":"طلبك قيد التحضير","body":"بدأ المحل بتحضير طلبك."},"tr":{"title":"Siparişiniz hazırlanıyor","body":"Mağaza siparişinizi hazırlamaya başladı."},"en":{"title":"Order is being prepared","body":"The shop started preparing your order."}},"order_ready":{"ar":{"title":"طلبك جاهز","body":"طلبك جاهز للاستلام."},"tr":{"title":"Siparişiniz hazır","body":"Siparişiniz teslim alınmaya hazır."},"en":{"title":"Your order is ready","body":"Your order is ready for pickup."}},"order_out_for_delivery":{"ar":{"title":"طلبك في الطريق","body":"خرج طلبك للتوصيل."},"tr":{"title":"Siparişiniz yolda","body":"Siparişiniz teslim edilmek üzere yola çıktı."},"en":{"title":"Order is on the way","body":"Your order is out for delivery."}},"order_completed":{"ar":{"title":"اكتمل الطلب","body":"تم إكمال طلبك. شكرًا لزيارتك."},"tr":{"title":"Sipariş tamamlandı","body":"Siparişiniz tamamlandı. Bizi tercih ettiğiniz için teşekkürler."},"en":{"title":"Order completed","body":"Your order is complete. Thank you."}},"order_cancelled":{"ar":{"title":"تم إلغاء الطلب","body":"ألغى المحل طلبك. تواصل معنا إذا احتجت إلى مساعدة."},"tr":{"title":"Sipariş iptal edildi","body":"Mağaza siparişinizi iptal etti. Yardıma ihtiyacınız olursa bize ulaşın."},"en":{"title":"Order cancelled","body":"The shop cancelled your order. Contact us if you need help."}},"payment_confirmed":{"ar":{"title":"تم تأكيد الدفع","body":"أكد المحل استلام دفعتك."},"tr":{"title":"Ödeme onaylandı","body":"Mağaza ödemenizi aldığını onayladı."},"en":{"title":"Payment confirmed","body":"The shop confirmed receiving your payment."}},"subscription_confirmed":{"ar":{"title":"تم تفعيل اشتراكك","body":"وافق المحل على اشتراكك وأصبح رصيدك متاحًا."},"tr":{"title":"Üyeliğiniz etkinleştirildi","body":"Mağaza üyeliğinizi onayladı. Bakiyeniz kullanıma hazır."},"en":{"title":"Membership activated","body":"The shop approved your membership. Your balance is ready."}},"subscription_cancelled":{"ar":{"title":"تم إلغاء الاشتراك","body":"تم إلغاء اشتراكك. تواصل مع المحل إذا كان هذا غير متوقع."},"tr":{"title":"Üyelik iptal edildi","body":"Üyeliğiniz iptal edildi. Beklenmedik bir durumsa mağazayla iletişime geçin."},"en":{"title":"Membership cancelled","body":"Your membership was cancelled. Contact the shop if this was unexpected."}},"welcome":{"ar":{"title":"مرحبًا بك","body":"أهلًا بك في تطبيق Lezzet-i Âlâ Börek."},"tr":{"title":"Hoş geldiniz","body":"Lezzet-i Âlâ Börek uygulamasına hoş geldiniz."},"en":{"title":"Welcome","body":"Welcome to the Lezzet-i Âlâ Börek app."}}}'::jsonb -> p_event -> case when p_lang in ('ar','tr','en') then p_lang else 'en' end), null);
$fn$;

create or replace function notification_internal.dispatch_pushes()
returns void language plpgsql security definer
set search_path = pg_catalog, public, notification_internal, net as $fn$
declare r record; response record; ticket jsonb; msg jsonb; req bigint;
begin
  -- Inspect the asynchronous Expo responses before scheduling retries.
  for r in select * from notification_internal.push_dispatch
    where state = 'inflight' order by queued_at limit 200 for update skip locked
  loop
    select status_code, content, error_msg, timed_out into response
      from net._http_response where id = r.request_id;
    if found then
      ticket := null;
      begin ticket := response.content::jsonb -> 'data'; exception when others then null; end;
      if response.status_code between 200 and 299 and ticket->>'status' = 'ok' then
        update notification_internal.push_dispatch set state='accepted', ticket_id=ticket->>'id', last_error=null
          where outbox_id=r.outbox_id and device_hash=r.device_hash;
      elsif ticket->'details'->>'error' in ('DeviceNotRegistered','MessageTooBig','InvalidCredentials','MismatchSenderId') then
        update notification_internal.push_dispatch set state='failed', last_error=ticket->'details'->>'error'
          where outbox_id=r.outbox_id and device_hash=r.device_hash;
      else
        update notification_internal.push_dispatch set state=case when attempts >= 5 then 'failed' else 'pending' end,
          next_attempt_at=now()+make_interval(mins => least(30, attempts*attempts)), last_error='EXPO_RESPONSE_FAILED'
          where outbox_id=r.outbox_id and device_hash=r.device_hash;
      end if;
    elsif r.queued_at < now() - interval '10 minutes' then
      update notification_internal.push_dispatch set state=case when attempts >= 5 then 'failed' else 'pending' end,
        next_attempt_at=now()+interval '1 minute', last_error='RESPONSE_TIMEOUT'
        where outbox_id=r.outbox_id and device_hash=r.device_hash;
    end if;
  end loop;

  -- Snapshot only new, recent events and their current eligible recipients.
  insert into notification_internal.push_dispatch(outbox_id,device_hash)
  select o.id, md5(d.expo_push_token)
    from public.notification_outbox o
    join notification_internal.dispatch_config cfg on cfg.singleton
    join public.push_device_tokens d on d.recipient_role=o.recipient_role
      and (o.recipient_role='staff' or d.customer_id=o.customer_id)
   where o.created_at >= cfg.start_at and o.created_at >= now()-interval '24 hours'
     and o.delivered_at is null and notification_internal.message_for(o.event_type,d.language) is not null
  on conflict do nothing;

  for r in select p.outbox_id,p.device_hash,p.attempts,o.event_type,o.order_id,o.membership_id,
      d.expo_push_token,d.language
    from notification_internal.push_dispatch p
    join public.notification_outbox o on o.id=p.outbox_id
    join public.push_device_tokens d on md5(d.expo_push_token)=p.device_hash
      and d.recipient_role=o.recipient_role and (o.recipient_role='staff' or d.customer_id=o.customer_id)
    where p.state='pending' and p.next_attempt_at <= now()
    order by p.outbox_id limit 100 for update of p skip locked
  loop
    msg := notification_internal.message_for(r.event_type,r.language);
    begin
      req := net.http_post(
        url := 'https://exp.host/--/api/v2/push/send',
        body := jsonb_build_object('to',r.expo_push_token,'sound','default','channelId','orders',
          'title',msg->>'title','body',msg->>'body',
          'data',jsonb_build_object('eventType',r.event_type,'orderId',r.order_id,'membershipId',r.membership_id)),
        headers := '{"Content-Type":"application/json","Accept":"application/json"}'::jsonb);
      update notification_internal.push_dispatch set state='inflight',request_id=req,
        attempts=attempts+1,queued_at=now(),last_error=null
        where outbox_id=r.outbox_id and device_hash=r.device_hash;
    exception when others then
      update notification_internal.push_dispatch set attempts=attempts+1,
        state=case when attempts+1 >= 5 then 'failed' else 'pending' end,
        next_attempt_at=now()+interval '2 minutes',last_error='QUEUE_FAILED'
        where outbox_id=r.outbox_id and device_hash=r.device_hash;
    end;
  end loop;

  update public.notification_outbox o set delivered_at=now()
   where o.delivered_at is null
     and exists (select 1 from notification_internal.push_dispatch p where p.outbox_id=o.id)
     and not exists (select 1 from notification_internal.push_dispatch p where p.outbox_id=o.id and p.state <> 'accepted');
end;
$fn$;
revoke all on all functions in schema notification_internal from public, anon, authenticated;

-- A single named job replaces any previous version of this dispatcher.
select cron.schedule('lezzet-push-outbox', '* * * * *',
  'select notification_internal.dispatch_pushes()');
