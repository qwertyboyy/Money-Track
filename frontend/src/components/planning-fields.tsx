import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ChoiceRow } from '@/components/ui-kit';
import { DateField } from '@/components/date-field';
import { useThemedStyles } from '@/hooks/use-app-theme';
import type { Palette } from '@/constants/design';
import type { Frequency } from '@/types/api';

export const frequencyLabel = { none: 'Sekali saja', daily: 'Setiap hari', weekly: 'Setiap minggu', monthly: 'Setiap bulan' };

export function RepeatFields({ value, until, onChange, onUntilChange, kind = 'task' }: { value: Frequency; until: string; onChange: (value: Frequency) => void; onUntilChange: (value: string) => void; kind?: 'task' | 'transaction' }) {
  const styles = useThemedStyles(createStyles);
  return <View style={styles.stack}>
    <Text style={styles.label}>{kind === 'transaction' ? 'Kapan catatan ini dibuat?' : 'Kapan tugas ini diulang?'}</Text>
    <ChoiceRow value={value} onChange={onChange} options={(Object.keys(frequencyLabel) as Frequency[]).map((key) => ({ value: key, label: frequencyLabel[key] }))} />
    {value !== 'none' ? <><Text style={styles.help}>{kind === 'transaction' ? 'NARA akan membuat catatan uang baru secara otomatis sesuai jadwal. Gunakan untuk jumlah yang tetap. Ini berbeda dari pengingat tugas.' : 'Tugas yang sama akan dibuat lagi pada jadwal berikutnya. Kamu tetap perlu menyelesaikan setiap tugasnya.'}</Text><DateField label="Berhenti mengulang pada (opsional)" value={until} onChange={onUntilChange} optional /></> : null}
  </View>;
}

export { TimeField, validTime } from '@/components/time-field';

export function DetailToggle({ open, onPress }: { open: boolean; onPress: () => void }) {
  const styles = useThemedStyles(createStyles);
  return <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={onPress} style={styles.toggle}><Text style={styles.link}>{open ? 'Tutup pilihan tambahan' : '+ Pilihan tambahan'}</Text></Pressable>;
}

const createStyles = (p: Palette) => StyleSheet.create({ stack: { gap: 10 }, label: { color: p.ink, fontSize: 13, fontWeight: '700' }, help: { color: p.inkMuted, fontSize: 12, lineHeight: 19 }, toggle: { minHeight: 44, justifyContent: 'center' }, link: { color: p.primary, fontWeight: '700', fontSize: 14 } });
