import React, { useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type Language = 'tr' | 'ar' | 'en';
const choices: { id: Language; name: string; flag: string }[] = [
  { id: 'tr', name: 'Türkçe', flag: '🇹🇷' },
  { id: 'ar', name: 'العربية', flag: '🇸🇦' },
  { id: 'en', name: 'English', flag: '🇺🇸' },
];

export default function WelcomeLanguage({ onContinue }: {
  onContinue: (lang: Language) => void;
}) {
  const [selected, setSelected] = useState<Language | null>(null);
  return <SafeAreaView style={s.safe}>
      <ScrollView contentContainerStyle={s.container}>
        <View style={s.card}>
          <View style={s.brand}><Image source={require('../assets/restaurant-logo.png')} style={s.logo} resizeMode="contain" /><Text style={s.brandName}>Lezzet-i Âlâ Börek</Text></View>
          <View style={s.rule}><View style={s.ruleLine} /><View style={s.diamond} /><View style={s.ruleLine} /></View>
          <Text accessibilityRole="header" style={s.title}>Choose your language</Text>
          <Text style={s.sub}>Dilini seç · اختر لغتك</Text>
          <View style={s.options}>
            {choices.map(({ id, name, flag }) => <TouchableOpacity key={id}
              accessibilityRole="radio" accessibilityState={{ selected: selected === id }}
              style={[s.option, selected === id && s.optionOn]} onPress={() => setSelected(id)}>
              <View style={s.flagBox}><Text style={s.flag}>{flag}</Text></View>
              <View style={s.optionText}><Text style={[s.name, id === 'ar' && s.ar]}>{name}</Text></View>
              <View style={[s.radio, selected === id && s.radioOn]}>{selected === id && <Text style={s.check}>✓</Text>}</View>
            </TouchableOpacity>)}
          </View>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel={selected === 'ar' ? 'متابعة' : selected === 'tr' ? 'Devam et' : 'Continue'} accessibilityState={{ disabled: !selected }} disabled={!selected} style={[s.continue, !selected && s.disabled]}
            onPress={() => { if (selected) onContinue(selected); }}>
            <Text style={s.continueText}>→</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>;
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#11131d' },
  container: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  card: { width: '100%', maxWidth: 420, backgroundColor: '#211e20', borderRadius: 26, borderWidth: 1, borderColor: '#594737', padding: 22 },
  brand: { alignItems: 'center', gap: 7 },
  logo: { width: 66, height: 66, borderRadius: 16 },
  brandName: { color: '#e8c88c', fontSize: 15, fontWeight: '700' },
  rule: { flexDirection: 'row', alignItems: 'center', gap: 9, marginVertical: 18 },
  ruleLine: { height: 1, flex: 1, backgroundColor: '#514134' },
  diamond: { width: 7, height: 7, backgroundColor: '#d9b677', transform: [{ rotate: '45deg' }] },
  title: { color: '#f6ead7', fontSize: 24, fontWeight: '800', textAlign: 'center' },
  sub: { color: '#c9b8a4', fontSize: 15, textAlign: 'center', marginTop: 6 },
  options: { marginTop: 22, gap: 10 },
  option: { minHeight: 65, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 11, borderRadius: 14, borderWidth: 1, borderColor: '#4b403c', backgroundColor: '#292527' },
  optionOn: { borderColor: '#e0bd7d', backgroundColor: '#352b26' },
  flagBox: { width: 39, height: 39, borderRadius: 12, backgroundColor: '#39302c', alignItems: 'center', justifyContent: 'center' },
  flag: { fontSize: 24 },
  optionText: { flex: 1 },
  name: { color: '#f2e7d8', fontSize: 17, fontWeight: '700' },
  ar: { writingDirection: 'rtl', textAlign: 'left' },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 1, borderColor: '#796651', alignItems: 'center', justifyContent: 'center' },
  radioOn: { backgroundColor: '#e2c184', borderColor: '#e2c184' },
  check: { color: '#30251b', fontWeight: '900', fontSize: 14 },
  continue: { minHeight: 48, borderRadius: 14, backgroundColor: '#e2c184', alignItems: 'center', justifyContent: 'center', marginTop: 20 },
  disabled: { opacity: .55 },
  continueText: { color: '#30251b', fontSize: 27, fontWeight: '800' },
});
