import React, { useState } from 'react';
import { Modal, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { reportAppIssue } from '../lib/contentModeration';

const words = {
  en: { title: 'Report a problem', hint: 'Describe the content or issue. The restaurant will review your report.', placeholder: 'What happened?', send: 'Send report', sent: 'Your report was sent.', error: 'Could not send the report. Try again.', close: 'Close' },
  ar: { title: 'الإبلاغ عن مشكلة', hint: 'صف المحتوى أو المشكلة ليراجع المطعم بلاغك.', placeholder: 'ماذا حدث؟', send: 'إرسال البلاغ', sent: 'تم إرسال بلاغك.', error: 'تعذر إرسال البلاغ. حاول مجددًا.', close: 'إغلاق' },
  tr: { title: 'Sorun bildir', hint: 'İçeriği veya sorunu açıklayın. Restoran bildiriminizi inceleyecek.', placeholder: 'Ne oldu?', send: 'Bildirimi gönder', sent: 'Bildiriminiz gönderildi.', error: 'Bildirim gönderilemedi. Tekrar deneyin.', close: 'Kapat' },
};
export default function CustomerReportModal({ visible, onClose, lang }: { visible: boolean; onClose: () => void; lang: keyof typeof words }) {
  const [reason, setReason] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const t = words[lang];
  const close = () => { if (!busy) { setReason(''); setMessage(''); onClose(); } };
  const send = async () => {
    if (busy || reason.trim().length < 3) return;
    setBusy(true); setMessage('');
    try { await reportAppIssue(reason); setReason(''); setMessage(t.sent); }
    catch { setMessage(t.error); }
    finally { setBusy(false); }
  };
  return <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
    <View style={s.backdrop}>
      <TouchableOpacity style={StyleSheet.absoluteFill} accessible={false} onPress={close} />
      <View style={s.card}>
        <Text style={s.title}>{t.title}</Text><Text style={s.body}>{t.hint}</Text>
        <TextInput style={s.input} value={reason} onChangeText={setReason} multiline maxLength={1000} placeholder={t.placeholder} placeholderTextColor="#b9ada3" accessibilityLabel={t.placeholder} />
        {message ? <Text accessibilityRole="alert" style={s.body}>{message}</Text> : null}
        <TouchableOpacity accessibilityRole="button" disabled={busy || reason.trim().length < 3} style={[s.button, (busy || reason.trim().length < 3) && s.disabled]} onPress={() => void send()}><Text style={s.buttonText}>{busy ? '…' : t.send}</Text></TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" style={s.close} onPress={close}><Text style={s.body}>{t.close}</Text></TouchableOpacity>
      </View>
    </View>
  </Modal>;
}
const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: '#0009', justifyContent: 'center', alignItems: 'center', padding: 18 },
  card: { width: '100%', maxWidth: 480, backgroundColor: '#242123', borderRadius: 18, padding: 20, gap: 12 },
  title: { color: '#f4eadb', fontSize: 21, fontWeight: '800' }, body: { color: '#d3c3b4', fontSize: 14, lineHeight: 20 },
  input: { minHeight: 90, borderWidth: 1, borderColor: '#655653', color: '#f4eadb', borderRadius: 10, padding: 12, textAlignVertical: 'top' },
  button: { minHeight: 46, backgroundColor: '#d9c18c', borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  buttonText: { color: '#242123', fontWeight: '800' }, disabled: { opacity: 0.5 }, close: { minHeight: 40, alignItems: 'center', justifyContent: 'center' },
});
