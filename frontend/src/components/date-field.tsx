import { useThemedStyles, usePalette } from '@/hooks/use-app-theme';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { AppButton, Icon } from '@/components/ui-kit';
import { radius, shadows, spacing, type Palette } from '@/constants/design';
import { todayDateInput } from '@/utils/format';

function dateValue(year: number, month: number, day: number) {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function DateField({ label, value, onChange, optional = false }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  optional?: boolean;
}) {
  const styles = useThemedStyles(createStyles);
  const palette = usePalette();

  const [visible, setVisible] = useState(false);
  const [month, setMonth] = useState(() => new Date());
  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const firstWeekday = new Date(year, monthIndex, 1).getDay();
  const days = new Date(year, monthIndex + 1, 0).getDate();
  const monthLabel = new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(month);

  function openCalendar() {
    const [selectedYear, selectedMonth] = (value || todayDateInput()).split('-').map(Number);
    setMonth(new Date(selectedYear, selectedMonth - 1, 1));
    setVisible(true);
  }

  function selectDate(nextValue: string) {
    onChange(nextValue);
    setVisible(false);
  }

  const displayValue = value
    ? new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${value}T12:00:00`))
    : 'Pilih tanggal';

  return <View style={styles.field}>
    <Text style={styles.label}>{label}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${displayValue}`} onPress={openCalendar} style={styles.input}>
      <View style={styles.inputLeft}><Icon name="calendar" color={palette.primary} size={18} /><Text style={styles.text}>{displayValue}</Text></View><Text style={styles.link}>Pilih</Text>
    </Pressable>
    <Modal visible={visible} transparent animationType="fade" onRequestClose={() => setVisible(false)}>
      <View style={styles.overlay}>
        <ScrollView showsVerticalScrollIndicator={false} showsHorizontalScrollIndicator={false} style={styles.dialog} contentContainerStyle={styles.content}>
          <Text style={styles.title}>{label}</Text>
          <View style={styles.navigation}>
            <Pressable accessibilityRole="button" accessibilityLabel="Bulan sebelumnya" style={styles.arrow} onPress={() => setMonth(new Date(year, monthIndex - 1, 1))}><Icon name="chevron-left" color={palette.ink} size={20} /></Pressable>
            <Text accessibilityLiveRegion="polite" style={styles.label}>{monthLabel}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Bulan berikutnya" style={styles.arrow} onPress={() => setMonth(new Date(year, monthIndex + 1, 1))}><Icon name="chevron-right" color={palette.ink} size={20} /></Pressable>
          </View>
          <View style={styles.grid}>
            {['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'].map((day) => <View key={day} style={styles.cell}><Text style={styles.weekday}>{day}</Text></View>)}
            {Array.from({ length: firstWeekday }, (_, index) => <View key={`blank-${index}`} style={styles.cell} />)}
            {Array.from({ length: days }, (_, index) => {
              const day = index + 1;
              const nextValue = dateValue(year, monthIndex, day);
              const selected = value === nextValue;
              return <Pressable key={day} accessibilityRole="button" accessibilityLabel={`${day} ${monthLabel}`} accessibilityState={{ selected }} onPress={() => selectDate(nextValue)} style={[styles.cell, selected && styles.selected]}><Text style={[styles.text, selected && styles.selectedText]}>{day}</Text></Pressable>;
            })}
          </View>
          <AppButton label="Hari ini" variant="secondary" onPress={() => selectDate(todayDateInput())} />
          {optional ? <AppButton label="Hapus tanggal" variant="ghost" onPress={() => selectDate('')} /> : null}
          <AppButton label="Batal" variant="ghost" onPress={() => setVisible(false)} />
        </ScrollView>
      </View>
    </Modal>
  </View>;
}

const createStyles = (palette: Palette) => StyleSheet.create({
  field: { gap: 6 },
  label: { color: palette.ink, fontSize: 13, fontWeight: '700' },
  input: { minHeight: 48, paddingHorizontal: 18, paddingVertical: 12, backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border, borderRadius: radius.pill, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', ...shadows.softCard },
  inputLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  text: { color: palette.ink, fontSize: 14, fontWeight: '500' },
  link: { color: palette.primary, fontSize: 13, fontWeight: '700' },
  overlay: { flex: 1, backgroundColor: 'rgba(15,20,36,0.55)', justifyContent: 'center', alignItems: 'center', padding: spacing.md },
  dialog: { flexGrow: 0, width: '100%', maxWidth: 400, maxHeight: '90%', backgroundColor: palette.surface, borderRadius: radius.xl, borderWidth: 1, borderColor: palette.border, ...shadows.softCard },
  content: { padding: 20, gap: spacing.sm },
  title: { fontSize: 18, fontWeight: '800', letterSpacing: -0.3, color: palette.ink },
  navigation: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  arrow: { width: 40, height: 40, borderRadius: radius.pill, backgroundColor: palette.surfaceMuted, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: '14.285714%', minHeight: 42, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
  weekday: { color: palette.inkMuted, fontSize: 12, fontWeight: '600' },
  selected: { backgroundColor: palette.primary, ...shadows.btn },
  selectedText: { color: palette.onPrimary, fontWeight: '700' },
});
