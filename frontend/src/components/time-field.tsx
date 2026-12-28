import { useState } from 'react';
import { Keyboard, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AppButton, Icon } from '@/components/ui-kit';
import { radius, type Palette } from '@/constants/design';
import { usePalette, useThemedStyles } from '@/hooks/use-app-theme';

const hours = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const minutes = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));

export function validTime(value: string): boolean { return /^([01]\d|2[0-3]):[0-5]\d$/.test(value); }

export function TimeField({ label, value, onChange, disabled = false }: {
  label: string; value: string; onChange: (value: string) => void; disabled?: boolean;
}) {
  const styles = useThemedStyles(createStyles);
  const palette = usePalette();
  const [visible, setVisible] = useState(false);
  const [hour, setHour] = useState('09');
  const [minute, setMinute] = useState('00');
  function open() {
    Keyboard.dismiss();
    const [h, m] = (validTime(value) ? value : '09:00').split(':');
    setHour(h); setMinute(m); setVisible(true);
  }
  return <View style={styles.field}>
    <Text style={styles.label}>{label}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${value || 'Pilih jam'}`} disabled={disabled} onPress={open} style={[styles.input, disabled && styles.disabled]}>
      <View style={styles.row}><Icon name="clock" size={18} color={palette.primary} /><Text style={styles.value}>{value || 'Pilih jam'}</Text></View><Text style={styles.link}>Pilih</Text>
    </Pressable>
    {visible ? <Modal transparent animationType="fade" onRequestClose={() => setVisible(false)}>
      <View style={styles.overlay}>
        <Pressable accessibilityRole="button" accessibilityLabel="Batal memilih jam" style={StyleSheet.absoluteFill} onPress={() => setVisible(false)} />
        <View accessibilityViewIsModal style={styles.dialog}>
          <Text accessibilityRole="header" style={styles.title}>{label}</Text>
          <Text style={styles.preview}>{hour}:{minute}</Text>
          <View style={styles.columns}>
            <TimeColumn label="Jam" values={hours} value={hour} onChange={setHour} />
            <Text style={styles.separator}>:</Text>
            <TimeColumn label="Menit" values={minutes} value={minute} onChange={setMinute} />
          </View>
          <Text style={styles.help}>Format 24 jam · Gulir lalu pilih waktunya</Text>
          <View style={styles.actions}><View style={styles.action}><AppButton label="Batal" variant="ghost" onPress={() => setVisible(false)} /></View><View style={styles.action}><AppButton label="Pilih jam" onPress={() => { onChange(`${hour}:${minute}`); setVisible(false); }} /></View></View>
        </View>
      </View>
    </Modal> : null}
  </View>;
}

function TimeColumn({ label, values, value, onChange }: { label: string; values: string[]; value: string; onChange: (value: string) => void }) {
  const styles = useThemedStyles(createStyles);
  const [offset] = useState(() => ({ x: 0, y: Math.max(0, Number(value) - 2) * 44 }));
  return <View style={styles.column}>
    <Text style={styles.columnLabel}>{label}</Text>
    <ScrollView accessibilityLabel={`Pilihan ${label.toLowerCase()}`} style={styles.list} showsVerticalScrollIndicator={false} showsHorizontalScrollIndicator={false} contentOffset={offset}>
      {values.map((item) => <Pressable key={item} accessibilityRole="radio" accessibilityLabel={`${label} ${item}`} accessibilityState={{ checked: value === item }} onPress={() => onChange(item)} style={[styles.option, item === value && styles.selected]}><Text style={[styles.optionText, item === value && styles.selectedText]}>{item}</Text></Pressable>)}
    </ScrollView>
  </View>;
}

const createStyles = (p: Palette) => StyleSheet.create({
  field: { gap: 6 }, label: { color: p.ink, fontSize: 13, fontWeight: '700' },
  input: { minHeight: 48, paddingHorizontal: 18, paddingVertical: 12, borderRadius: radius.pill, borderWidth: 1, borderColor: p.border, backgroundColor: p.surface, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 }, value: { color: p.ink, fontSize: 14, fontWeight: '500', fontVariant: ['tabular-nums'] }, link: { color: p.primary, fontSize: 13, fontWeight: '700' }, disabled: { opacity: 0.45 },
  overlay: { flex: 1, backgroundColor: 'rgba(15,20,36,0.55)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  dialog: { width: '100%', maxWidth: 360, borderRadius: radius.xl, padding: 20, gap: 12, backgroundColor: p.surface },
  title: { color: p.ink, fontSize: 18, fontWeight: '700' }, preview: { color: p.primary, fontSize: 36, fontWeight: '700', textAlign: 'center', fontVariant: ['tabular-nums'] },
  columns: { flexDirection: 'row', alignItems: 'center', gap: 12 }, column: { flex: 1, gap: 8 }, columnLabel: { color: p.inkMuted, textAlign: 'center', fontSize: 13, fontWeight: '600' },
  list: { height: 220, borderRadius: radius.lg, backgroundColor: p.surfaceMuted }, option: { height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md },
  optionText: { color: p.inkMuted, fontSize: 20, fontVariant: ['tabular-nums'] }, selected: { backgroundColor: p.primarySoft }, selectedText: { color: p.primary, fontWeight: '700' }, separator: { color: p.inkMuted, fontSize: 24 },
  help: { color: p.inkMuted, fontSize: 12, textAlign: 'center' }, actions: { flexDirection: 'row', gap: 10 }, action: { flex: 1 },
});
