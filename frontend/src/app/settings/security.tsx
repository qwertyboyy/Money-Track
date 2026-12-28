import { Platform, Switch, Text, View } from 'react-native';
import { AppButton, Card, Icon } from '@/components/ui-kit';
import { SettingsPage, createSettingsStyles, useSettingsAction } from '@/components/settings-page';
import { usePalette, useThemedStyles } from '@/hooks/use-app-theme';
import { useLockStore } from '@/stores/lock-store';

export default function SecuritySettings() {
  const styles = useThemedStyles(createSettingsStyles);
  const palette = usePalette();
  const security = useLockStore();
  const { busy, notice, setNotice, run } = useSettingsAction();
  return <SettingsPage title="Keamanan" notice={notice}>

    <Card>
      <>
        <View style={styles.row}><View style={styles.symbol}><Icon name="lock" size={20} color={palette.primary} /></View><View style={styles.grow}><Text style={styles.label}>PIN akun NARA</Text><Text style={styles.description}>PIN tetap sama setelah instal ulang atau pindah HP. PIN diminta setelah lebih dari 2 menit di aplikasi lain, atau saat NARA dijalankan ulang. Pemeriksaan PIN membutuhkan internet.</Text></View></View>
        <AppButton label="Ubah PIN" variant="secondary" disabled={!!busy} onPress={security.changePin} />
        {Platform.OS !== 'web' ? <View style={styles.row}><View style={styles.grow}><Text style={styles.label}>Buka dengan biometrik</Text><Text style={styles.description}>{security.biometricAvailable ? 'Gunakan sidik jari atau pengenalan wajah yang aman di HP ini. PIN tetap bisa digunakan.' : 'Daftarkan sidik jari atau biometrik yang aman di pengaturan HP, lalu buka ulang aplikasi.'}</Text></View><Switch accessibilityLabel="Buka aplikasi dengan biometrik" value={security.biometric} disabled={!!busy || (!security.biometricAvailable && !security.biometric)} trackColor={{ false: palette.border, true: palette.primary }} thumbColor={palette.surface} onValueChange={(enabled) => void run('biometric', async () => { if (await security.setBiometric(enabled)) setNotice({ text: enabled ? 'Biometrik aktif di HP ini.' : 'Biometrik dinonaktifkan. Gunakan PIN untuk membuka aplikasi.' }); })} /></View> : null}
        <AppButton label="Kunci aplikasi sekarang" variant="ghost" disabled={!!busy} onPress={security.lock} />
      </>
    </Card>

  </SettingsPage>;
}
