import React, { useEffect, useState } from 'react';
import { Text, TextInput, TouchableOpacity, View, StyleSheet } from 'react-native';
import { fetchShopService, saveShopService, serviceCopy, validHours, type Hours } from '../lib/shopService';

type Lang = 'ar' | 'tr' | 'en';
const days = {
  ar: ['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'],
  tr: ['Pazar','Pazartesi','Salı','Çarşamba','Perşembe','Cuma','Cumartesi'],
  en: ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'],
};
export default function ShopServiceSettings({ lang }: { lang: Lang }) {
  const c = serviceCopy[lang];
  const [hours, setHours] = useState<Hours>(() => Object.fromEntries(days.en.map((_, i) => [String(i), { open: '08:00', close: '21:00' }])));
  const [minutes, setMinutes] = useState('');
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  useEffect(() => {
    let active = true;
    void fetchShopService().then(data => {
      if (!active) return;
      if (!data) { setMessage(c.failure); return; }
      if (data.weekly_hours) setHours(data.weekly_hours);
      setMinutes(data.pickup_minutes == null ? '' : String(data.pickup_minutes));
      setReady(true);
    });
    return () => { active = false; };
  }, [c.failure]);
  const save = async () => {
    const n = minutes.trim() === '' ? null : Number(minutes);
    if (!validHours(hours) || (n !== null && (!Number.isInteger(n) || n < 1 || n > 240))) { setMessage(c.invalid); return; }
    setBusy(true); setMessage('');
    try { await saveShopService({ weekly_hours: hours, pickup_minutes: n }); setMessage(c.saved); }
    catch { setMessage(c.failure); } finally { setBusy(false); }
  };
  return <View style={s.card}>
    <Text style={s.title}>{c.hours}</Text><Text style={s.text}>Europe/Nicosia</Text>
    {days[lang].map((day, i) => {
      const key = String(i), entry = hours[key];
      return <View key={key} style={s.row}>
        <TouchableOpacity accessibilityRole="checkbox" accessibilityState={{ checked: !!entry }} onPress={() => setHours(h => ({ ...h, [key]: h[key] ? null : { open: '08:00', close: '21:00' } }))}>
          <Text style={s.text}>{entry ? '✓' : '□'} {day}</Text>
        </TouchableOpacity>
        {entry ? <View style={s.times}>{(['open','close'] as const).map(field => <TextInput key={field} accessibilityLabel={`${day} ${field === 'open' ? c.start : c.end}`} style={s.input} value={entry[field]} maxLength={5} onChangeText={value => setHours(h => ({ ...h, [key]: { ...h[key]!, [field]: value } }))} />)}</View> : <Text style={s.text}>{c.closedDay}</Text>}
      </View>;
    })}
    <Text style={s.text}>{c.eta}</Text><TextInput style={s.input} keyboardType="number-pad" value={minutes} onChangeText={setMinutes} />
    <TouchableOpacity disabled={!ready || busy} style={s.button} onPress={() => void save()}><Text style={s.buttonText}>{c.save}</Text></TouchableOpacity>
    {!!message && <Text style={s.text} accessibilityLiveRegion="polite">{message}</Text>}
  </View>;
}
const s = StyleSheet.create({ card: { backgroundColor:'#211e1f', borderRadius:16, padding:16, gap:12 }, title:{color:'#f5e9d8',fontSize:19,fontWeight:'700'}, text:{color:'#e4d4c3'}, row:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:6,flexWrap:'wrap'}, times:{flexDirection:'row',gap:5}, input:{color:'#f5e9d8',borderWidth:1,borderColor:'#574b45',borderRadius:8,padding:8,minWidth:66}, button:{backgroundColor:'#b86b3c',padding:12,borderRadius:10,alignItems:'center'}, buttonText:{color:'#fff1df',fontWeight:'700'} });
