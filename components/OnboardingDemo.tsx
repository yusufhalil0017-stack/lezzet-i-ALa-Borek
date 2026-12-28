import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, Platform, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';

type Language = 'tr' | 'ar' | 'en';
const words = {
  en: { home: 'Home', menu: 'Menu', cart: 'Cart', member: 'Member', profile: 'Profile', sign: 'Sign in', create: 'Create a new account', email: 'Email address', password: 'Password', product: 'Börek', add: 'Add', review: 'Review order', total: 'Total', summary: 'Order summary', pickup: 'Pickup', cash: 'Pay cash', coins: 'Use membership Coins', send: 'Place order', received: 'Order received', subscribe: 'Subscribe with us', weekly: 'Weekly', monthly: 'Monthly', request: 'Request plan', balance: 'Coins balance', due: 'Due at the shop', history: 'Order history', status: 'Status', active: 'Active membership' },
  tr: { home: 'Ana sayfa', menu: 'Menü', cart: 'Sepet', member: 'Üyelik', profile: 'Profil', sign: 'Giriş yap', create: 'Yeni hesap oluştur', email: 'E-posta', password: 'Şifre', product: 'Börek', add: 'Ekle', review: 'Siparişi incele', total: 'Toplam', summary: 'Sipariş özeti', pickup: 'Gel-al', cash: 'Nakit öde', coins: 'Üyelik Coins kullan', send: 'Siparişi gönder', received: 'Sipariş alındı', subscribe: 'Bize abone ol', weekly: 'Haftalık', monthly: 'Aylık', request: 'Paket iste', balance: 'Coins bakiyesi', due: 'Mağazada ödenecek', history: 'Sipariş geçmişi', status: 'Durum', active: 'Etkin üyelik' },
  ar: { home: 'الرئيسية', menu: 'القائمة', cart: 'السلة', member: 'الاشتراك', profile: 'حسابي', sign: 'تسجيل الدخول', create: 'إنشاء حساب', email: 'البريد الإلكتروني', password: 'كلمة المرور', product: 'بورك', add: 'أضف', review: 'مراجعة الطلب', total: 'الإجمالي', summary: 'ملخص الطلب', pickup: 'استلام من المحل', cash: 'الدفع نقدًا', coins: 'استخدام Coins', send: 'إرسال الطلب', received: 'تم استلام الطلب', subscribe: 'اشترك معنا', weekly: 'أسبوعي', monthly: 'شهري', request: 'طلب الاشتراك', balance: 'رصيد Coins', due: 'المستحق في المحل', history: 'سجل الطلبات', status: 'الحالة', active: 'اشتراك فعّال' },
};
type Target = 'nav' | 'first' | 'second' | 'action';
type Row = { text: string; value?: string; product?: boolean; selected?: boolean };
type Screen = { title: string; nav: number; rows: Row[]; action?: string; target?: Target; navTarget?: number; checkout?: boolean };

function screens(lang: Language, step: number): Screen[] {
  const u = words[lang];
  const r = (text: string, value?: string, selected = false): Row => ({ text, value, selected });
  const product = (value: string): Row => ({ text: u.product, value, product: true });
  switch (step) {
    case 0: return [
      { title: u.home, nav: 0, rows: [r(u.menu), r(u.member)], target: 'nav', navTarget: 4 },
      { title: u.profile, nav: 4, rows: [r(u.sign), r(u.create)], target: 'first' },
      { title: u.sign, nav: 4, rows: [r(u.email, '••••'), r(u.password, '••••••')], action: u.sign, target: 'action' },
    ];
    case 1: return [
      { title: u.home, nav: 0, rows: [r(u.menu), r(u.member)], target: 'nav', navTarget: 1 },
      { title: u.menu, nav: 1, rows: [product('+'), r(u.product)], target: 'first' },
      { title: u.menu, nav: 1, rows: [product('−  1  +'), r(u.cart, '1')], target: 'second' },
    ];
    case 2: return [
      { title: u.menu, nav: 1, rows: [product('−  1  +'), r(u.cart, '1')], target: 'nav', navTarget: 2 },
      { title: u.cart, nav: 2, rows: [product('−  2  +'), r(u.total, 'TL')], target: 'first' },
      { title: u.cart, nav: 2, rows: [product('× 2'), r(u.total, 'TL')], action: u.review, target: 'action' },
    ];
    case 3: return [
      { title: u.summary, nav: 2, rows: [r(u.pickup), r(u.cash)], action: u.send, target: 'action', checkout: true },
      { title: u.summary, nav: 2, rows: [product('× 2'), r(u.total, 'TL', true)], action: u.send, target: 'action', checkout: true },
      { title: u.summary, nav: 2, rows: [r(u.received, '✓', true), r(u.pickup), r(u.cash)], checkout: true },
    ];
    case 4: return [
      { title: u.member, nav: 3, rows: [r(u.subscribe)], action: u.subscribe, target: 'action' },
      { title: u.member, nav: 3, rows: [r(u.weekly, '✓', true), r(u.monthly, '○')], action: u.review, target: 'action' },
      { title: u.summary, nav: 3, rows: [r(u.weekly, '✓', true), r(u.due, 'TL')], action: u.request, target: 'action', checkout: true },
    ];
    case 5: return [
      { title: u.summary, nav: 2, rows: [r(u.coins, '○'), r(u.cash, '○')], target: 'first', checkout: true },
      { title: u.summary, nav: 2, rows: [r(u.coins, '✓', true), r(u.cash, '○')], action: u.send, target: 'action', checkout: true },
      { title: u.summary, nav: 2, rows: [r(u.balance, 'Coins'), r(u.due, 'TL', true)], action: u.send, target: 'action', checkout: true },
    ];
    default: return [
      { title: u.home, nav: 0, rows: [r(u.menu), r(u.member)], target: 'nav', navTarget: 4 },
      { title: u.profile, nav: 4, rows: [r(u.history), r(u.member)], target: 'first' },
      { title: u.history, nav: 4, rows: [r(u.status, '✓', true), r(u.member)], target: 'second' },
    ];
  }
}

export default function OnboardingDemo({ step, lang }: { step: number; lang: Language }) {
  const [phase, setPhase] = useState(0);
  const [reduced, setReduced] = useState(false);
  const cursor = useRef(new Animated.ValueXY({ x: 25, y: 25 })).current;
  const pulse = useRef(new Animated.Value(0)).current;
  const [point, setPoint] = useState<{ x: number; y: number } | null>(null);
  const scene = screens(lang, step)[phase];
  const nav = [words[lang].home, words[lang].menu, words[lang].cart, words[lang].member, words[lang].profile];
  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(v => { if (active) setReduced(v); }).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => { active = false; sub.remove(); };
  }, []);
  useEffect(() => {
    setPhase(0);
    if (reduced) return;
    const timer = setInterval(() => setPhase(p => (p + 1) % 3), 2100);
    return () => clearInterval(timer);
  }, [step, reduced]);
  useEffect(() => {
    if (!point || reduced) return;
    pulse.setValue(0);
    const motion = Animated.sequence([
      Animated.timing(cursor, { toValue: point, duration: 480, easing: Easing.inOut(Easing.cubic), useNativeDriver: Platform.OS !== 'web' }),
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 260, useNativeDriver: Platform.OS !== 'web' }),
        Animated.timing(pulse, { toValue: 0, duration: 380, useNativeDriver: Platform.OS !== 'web' }),
      ]),
    ]);
    motion.start();
    return () => motion.stop();
  }, [point, phase, reduced, cursor, pulse]);
  const locate = (event: LayoutChangeEvent, area: 'body' | 'nav', fraction = .5) => {
    const { x, y, width, height } = event.nativeEvent.layout;
    const p = { x: x + width * fraction, y: (area === 'body' ? 28 : 204) + y + height / 2 };
    setPoint(old => old && Math.abs(old.x-p.x)<1 && Math.abs(old.y-p.y)<1 ? old : p);
  };
  return <View style={s.stage} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <View style={s.header}><View style={s.brandDot} /><Text style={s.brand}>Lezzet-i Âlâ Börek</Text><Text style={s.counter}>{String(step+1).padStart(2,'0')} / 07</Text></View>
    <View style={[s.body, scene.checkout && s.checkoutBody]}>
      <Text style={s.title} numberOfLines={1}>{scene.title}</Text>
      {scene.rows.map((row, i) => <View key={`${step}-${phase}-${i}`} style={[s.row, lang === 'ar' && s.rtlRow, row.selected && s.selected]}
        onLayout={scene.target === (i === 0 ? 'first' : 'second') ? e => locate(e, 'body', row.product ? .87 : .72) : undefined}>
        {row.product && <Image source={require('../assets/licensed-menu/borek.jpg')} style={s.food} />}
        <Text style={s.rowText} numberOfLines={1}>{row.text}</Text>
        {row.value && <Text style={s.value} numberOfLines={1}>{row.value}</Text>}
      </View>)}
      {scene.action && <View key={`${step}-${phase}-action`} style={s.action} onLayout={scene.target === 'action' ? e => locate(e, 'body') : undefined}>
        <Text style={s.actionText}>{scene.action}</Text>
      </View>}
    </View>
    {!scene.checkout && <View style={[s.nav, lang === 'ar' && s.rtlRow]}>{nav.map((label, i) => <View key={`${phase}-${label}`} style={[s.tab, scene.nav === i && s.tabOn]}
      onLayout={scene.target === 'nav' && scene.navTarget === i ? e => locate(e, 'nav') : undefined}>
      <Text style={s.tabIcon}>{['⌂','▤','▣','◇','○'][i]}</Text><Text style={s.tabText} numberOfLines={1}>{label}</Text>
    </View>)}</View>}
    {!reduced && point && scene.target && <Animated.View pointerEvents="none" style={[s.cursor, { transform: cursor.getTranslateTransform() }]}>
      <Animated.View style={[s.ring, { transform: [{ scale: pulse.interpolate({ inputRange: [0,1], outputRange: [1,1.8] }) }], opacity: pulse.interpolate({ inputRange: [0,1], outputRange: [.9,.35] }) }]} />
      <View style={s.dot} />
    </Animated.View>}
  </View>;
}

const s = StyleSheet.create({
  stage: { width: '100%', maxWidth: 350, height: 242, backgroundColor: '#1e1b1d', borderRadius: 19, borderWidth: 1, borderColor: '#665140', overflow: 'hidden', alignSelf: 'center' },
  header: { height: 28, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 7, borderBottomWidth: 1, borderBottomColor: '#4d3e37' },
  brandDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#ddc28a' },
  brand: { color: '#e9d8b8', fontSize: 10, fontWeight: '700' },
  counter: { marginLeft: 'auto', color: '#ad987c', fontSize: 10 },
  body: { height: 176, paddingHorizontal: 12, paddingVertical: 7, gap: 5 },
  checkoutBody: { height: 214 },
  rtlRow: { flexDirection: 'row-reverse' },
  title: { color: '#f5ead9', fontSize: 15, fontWeight: '800', minHeight: 20 },
  row: { minHeight: 30, flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 8, borderRadius: 7, backgroundColor: '#30292b', borderWidth: 1, borderColor: '#4b3b36' },
  selected: { borderColor: '#d8b77c', backgroundColor: '#3a302a' },
  food: { width: 25, height: 25, borderRadius: 5 },
  rowText: { color: '#eee1ce', fontSize: 11, fontWeight: '700', flexShrink: 1 },
  value: { marginLeft: 'auto', color: '#e6c789', fontSize: 11, fontWeight: '800' },
  action: { marginTop: 'auto', height: 29, backgroundColor: '#ddc28a', borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  actionText: { color: '#30251b', fontSize: 11, fontWeight: '800' },
  nav: { height: 38, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4, borderTopWidth: 1, borderTopColor: '#4d3e37', backgroundColor: '#252124' },
  tab: { flex: 1, height: 33, alignItems: 'center', justifyContent: 'center', borderRadius: 8 },
  tabOn: { backgroundColor: '#40352d' },
  tabIcon: { color: '#ddc28a', fontSize: 15, lineHeight: 17, fontWeight: '700' },
  tabText: { color: '#dbceba', fontSize: 8, lineHeight: 10, fontWeight: '600' },
  cursor: { position: 'absolute', top: -11, left: -11, width: 22, height: 22, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', width: 21, height: 21, borderRadius: 11, borderWidth: 2, borderColor: '#ffe2a2', backgroundColor: '#a77940' },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#fff2ce' },
});
