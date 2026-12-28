import { useState } from 'react';
import { Platform, Switch, Text, View } from 'react-native';
import { AppButton, Card, ChoiceRow } from '@/components/ui-kit';
import { DetailToggle } from '@/components/planning-fields';
import { TimeField } from '@/components/time-field';
import { SettingsPage, createSettingsStyles, useSettingsAction } from '@/components/settings-page';
import { usePalette, useThemedStyles } from '@/hooks/use-app-theme';
import { ensureNotificationPermission, notificationAppName, notificationPermissionMessage, openNotificationSettings, openAlarmSettings, sendTestReminder } from '@/services/reminders';
import { useAuthStore } from '@/stores/auth-store';
import { useReminderStore } from '@/stores/reminder-store';
import type { ReminderOptions } from '@/utils/reminder-plan';

export default function NotificationSettings() {
  const styles = useThemedStyles(createSettingsStyles);
  const palette = usePalette();
  const user = useAuthStore((state) => state.user);
  const reminder = useReminderStore();
  const { busy, notice, setNotice, run } = useSettingsAction();
  const [advanced, setAdvanced] = useState(false);
  async function updateReminder(changes: Partial<ReminderOptions>) {
    if (changes.enabled && !await ensureNotificationPermission()) throw new Error(notificationPermissionMessage());
    await reminder.update(changes);
    setNotice({ text: changes.enabled === false ? 'Pengingat dinonaktifkan di HP ini.' : 'Pengaturan pengingat disimpan.' });
  }
  return <SettingsPage title="Notifikasi" notice={notice}>
    <Card>
      <View style={styles.row}><View style={styles.grow}><Text style={styles.label}>Pengingat di HP</Text><Text style={styles.description}>Tugas, tagihan, dan batas pembayaran.</Text></View><Switch accessibilityLabel="Aktifkan notifikasi pengingat" value={reminder.options.enabled} disabled={Platform.OS === 'web' || !reminder.hydrated || !!busy} onValueChange={(enabled) => void run('reminders', () => updateReminder({ enabled }))} trackColor={{ false: palette.border, true: palette.primary }} thumbColor={palette.surface} /></View>
    </Card>
    {Platform.OS === 'web' ? <Text style={styles.description}>Atur pengingat melalui aplikasi NARA di HP.</Text> : <>
      {reminder.options.enabled ? <Card>
        <Text style={styles.label}>Pengingat bawaan</Text>
        <Text style={styles.description}>Untuk pinjaman dan tugas lama. Tugas baru mengikuti waktu yang dipilih pada tugasnya.</Text>
        <ChoiceRow<'0' | '1'> value={String(reminder.options.leadDays) as '0' | '1'} onChange={(value) => void run('reminders', () => updateReminder({ leadDays: value === '1' ? 1 : 0 }))} options={[{ value: '0', label: 'Hari yang sama' }, { value: '1', label: 'Sehari sebelumnya' }]} />
        <TimeField label="Jam pengingat" value={reminder.options.time} disabled={!!busy} onChange={(time) => void run('reminders', () => updateReminder({ time }))} />
        <Text style={styles.description}>{reminder.count ? `${reminder.count} pengingat mendatang terjadwal.` : 'Belum ada pengingat mendatang.'} Waktu mengikuti jam HP.</Text>
      </Card> : <Text style={styles.description}>Aktifkan untuk menerima pengingat saat aplikasi ditutup.</Text>}
      {reminder.status ? <Text accessibilityRole="alert" style={styles.errorText}>{reminder.status}</Text> : null}
      <Card>
        <AppButton label={`Izin notifikasi ${notificationAppName()}`} variant="secondary" disabled={!!busy} onPress={() => void run('notification-settings', openNotificationSettings)} />
        <DetailToggle open={advanced} onPress={() => setAdvanced(!advanced)} />
        {advanced ? <>
          <AppButton label={busy === 'test' ? 'Mengirim…' : 'Coba notifikasi sekarang'} variant="secondary" disabled={!!busy || !user} onPress={() => void run('test', async () => { if (!user) return; await sendTestReminder(user.id); setNotice({ text: 'Notifikasi percobaan dikirim. Periksa panel notifikasi HP.' }); })} />
          <AppButton label="Uji pengingat 15 detik lagi" variant="secondary" disabled={!!busy || !user} onPress={() => void run('test-background', async () => { if (!user) return; await sendTestReminder(user.id, 15); setNotice({ text: 'Pengingat dijadwalkan 15 detik lagi. Kunci layar untuk menguji bunyi dan getar.' }); })} />
          {Platform.OS === 'android' ? <><AppButton label="Izin Alarm & pengingat" variant="secondary" disabled={!!busy} onPress={() => void run('alarm-settings', openAlarmSettings)} /><Text style={styles.description}>Izinkan NARA pada Alarm & pengingat agar jadwal tepat waktu. Pastikan HP tidak dalam mode senyap. Setelah Paksa berhenti, buka NARA kembali.</Text></> : null}
        </> : null}
      </Card>
    </>}
  </SettingsPage>;
}
