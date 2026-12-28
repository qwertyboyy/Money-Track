import { Pressable, Text, View } from 'react-native';
import { Card, Icon } from '@/components/ui-kit';
import { SettingsPage, createSettingsStyles, useSettingsAction } from '@/components/settings-page';
import { usePalette, useThemedStyles } from '@/hooks/use-app-theme';
import { useThemeStore, type Appearance } from '@/stores/theme-store';

const options: { value: Appearance; label: string; description: string }[] = [
  { value: 'system', label: 'Ikuti perangkat', description: 'Menyesuaikan tema HP secara otomatis' },
  { value: 'light', label: 'Terang', description: 'Latar terang sepanjang hari' },
  { value: 'dark', label: 'Gelap', description: 'Latar gelap yang nyaman di malam hari' },
];

export default function AppearanceSettings() {
  const styles = useThemedStyles(createSettingsStyles);
  const palette = usePalette();
  const appearance = useThemeStore((state) => state.appearance);
  const setAppearance = useThemeStore((state) => state.setAppearance);
  const { busy, notice, run } = useSettingsAction();
  return <SettingsPage title="Tampilan" notice={notice}>
    <Text style={styles.label}>Tema aplikasi</Text>
    <Card>{options.map((option) => <Pressable key={option.value} accessibilityRole="radio" accessibilityState={{ checked: appearance === option.value }} disabled={!!busy} onPress={() => void run('theme', () => setAppearance(option.value))} style={[styles.row, { paddingVertical: 12 }]}>
      <View style={styles.grow}><Text style={styles.label}>{option.label}</Text><Text style={styles.description}>{option.description}</Text></View>
      <Icon name={appearance === option.value ? 'check-circle' : 'circle'} color={appearance === option.value ? palette.primary : palette.inkMuted} />
    </Pressable>)}</Card>
    <Text style={styles.description}>Pilihan disimpan otomatis di perangkat ini.</Text>
  </SettingsPage>;
}
