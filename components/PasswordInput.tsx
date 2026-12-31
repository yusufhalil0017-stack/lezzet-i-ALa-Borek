import { useState } from 'react';
import { StyleSheet, TextInput, TouchableOpacity, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';

const labels = {
  en: ['Show password', 'Hide password'],
  ar: ['إظهار كلمة المرور', 'إخفاء كلمة المرور'],
  tr: ['Şifreyi göster', 'Şifreyi gizle'],
};

type Props = TextInputProps & { lang: keyof typeof labels; shellStyle?: StyleProp<ViewStyle> };

export function PasswordInput({ lang, shellStyle, style, ...props }: Props) {
  const [visible, setVisible] = useState(false);
  return (
    <View style={[styles.shell, shellStyle]}>
      <TextInput {...props} style={[styles.input, lang === 'ar' && styles.rtl, style]} secureTextEntry={!visible} autoCapitalize="none" autoCorrect={false} />
      <TouchableOpacity accessibilityRole="button" accessibilityLabel={labels[lang][visible ? 1 : 0]} accessibilityState={{ selected: visible }} style={styles.toggle} onPress={() => setVisible((value) => !value)}>
        <View pointerEvents="none" style={styles.icon}>
          <View style={styles.eye} />
          <View style={styles.pupil} />
          {visible && <View style={styles.slash} />}
        </View>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  shell: { minHeight: 46, flexDirection: 'row', alignItems: 'center', backgroundColor: '#252223', borderWidth: 1, borderColor: '#51474a', borderRadius: 10, paddingHorizontal: 8, marginTop: 9 },
  input: { flex: 1, minWidth: 0, minHeight: 44, paddingHorizontal: 4, paddingVertical: 0, color: '#f4eadb', fontSize: 14 },
  rtl: { textAlign: 'right', writingDirection: 'rtl' },
  toggle: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  icon: { width: 25, height: 22, alignItems: 'center', justifyContent: 'center' },
  eye: { width: 23, height: 14, borderWidth: 1.8, borderColor: '#d9c18c', borderTopLeftRadius: 13, borderBottomRightRadius: 13, transform: [{ rotate: '-4deg' }] },
  pupil: { position: 'absolute', width: 6, height: 6, borderRadius: 3, backgroundColor: '#d9c18c' },
  slash: { position: 'absolute', width: 27, height: 2, borderRadius: 1, backgroundColor: '#d9c18c', transform: [{ rotate: '-42deg' }] },
});
