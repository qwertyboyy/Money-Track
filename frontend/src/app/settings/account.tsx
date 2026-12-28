import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { AppButton, Card, Icon } from '@/components/ui-kit';
import { UserAvatar } from '@/components/user-avatar';
import { SettingsPage, createSettingsStyles, useSettingsAction } from '@/components/settings-page';
import { usePalette, useThemedStyles } from '@/hooks/use-app-theme';
import { api } from '@/services/api';
import { pickProfilePhoto, removeProfilePhoto, uploadProfilePhoto } from '@/services/profile-photo';
import { syncReminders } from '@/services/reminders';
import { useAuthStore } from '@/stores/auth-store';

export default function AccountSettings() {
  const styles = useThemedStyles(createSettingsStyles);
  const palette = usePalette();
  const user = useAuthStore((state) => state.user);
  const { busy, notice, setNotice, run } = useSettingsAction();
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const queryClient = useQueryClient();
  async function changePhoto() {
    const asset = await pickProfilePhoto();
    if (!asset) return;
    const result = await uploadProfilePhoto(asset);
    if (useAuthStore.getState().user?.id !== result.user.id) return;
    await useAuthStore.getState().updateUser(result.user);
    setNotice({ text: `Foto profil tersimpan (${Math.ceil(result.bytes / 1024)} KB).` });
  }
  async function logout() {
    await syncReminders([], null);
    try { await api.post('/logout'); } finally {
      await useAuthStore.getState().clearSession();
      queryClient.clear();
      router.replace('/(auth)/login');
    }
  }
  return <SettingsPage title="Pengaturan akun" notice={notice}>
    <Card>
      <View style={styles.profile}>
        <Pressable accessibilityRole="button" accessibilityLabel="Ubah foto profil" disabled={!!busy} onPress={() => void run('photo', changePhoto)}><UserAvatar user={user} size={76} onLoadError={() => setNotice({ text: 'Foto tersimpan, tetapi belum dapat ditampilkan. Periksa koneksi lalu buka kembali halaman ini.', error: true })} /><View style={styles.camera}><Icon name={{ ios: 'camera.fill', android: 'photo_camera', web: 'photo_camera' }} color={palette.onPrimary} size={14} /></View></Pressable>
        <View style={styles.grow}><Text style={styles.name}>{user?.name}</Text><Text style={styles.description}>{user?.email}</Text><Pressable accessibilityRole="button" disabled={!!busy} onPress={() => void run('photo', changePhoto)} style={styles.textButton}><Text style={styles.link}>{busy === 'photo' ? 'Memproses foto…' : 'Ubah foto profil'}</Text></Pressable></View>
        {busy === 'photo' ? <ActivityIndicator color={palette.primary} /> : null}
      </View>
      <Text style={styles.description}>Maksimal 2 MB. Foto yang lebih besar dikompresi otomatis sebelum diunggah.</Text>
      {user?.avatar_url ? confirmRemove ? <View style={styles.inlineConfirm}><Text style={styles.description}>Hapus foto profil?</Text><AppButton label="Hapus foto" variant="danger" disabled={!!busy} onPress={() => void run('photo', async () => { const next = await removeProfilePhoto(); if (useAuthStore.getState().user?.id === next.id) await useAuthStore.getState().updateUser(next); setConfirmRemove(false); })} /><AppButton label="Batal" variant="ghost" disabled={!!busy} onPress={() => setConfirmRemove(false)} /></View> : <Pressable accessibilityRole="button" disabled={!!busy} onPress={() => setConfirmRemove(true)} style={styles.textButton}><Text style={styles.description}>Hapus foto</Text></Pressable> : null}
    </Card>

    <Card><Text style={styles.label}>Informasi akun</Text><Text style={styles.description}>Nama</Text><Text style={styles.label}>{user?.name}</Text><Text style={styles.description}>Email</Text><Text style={styles.label}>{user?.email}</Text></Card>

    {confirmLogout ? <Card><Text style={styles.label}>Keluar dari akun ini?</Text><Text style={styles.description}>Pengingat di HP ini akan dihentikan. Data akunmu tetap tersimpan.</Text><AppButton label="Ya, keluar" variant="danger" disabled={!!busy} onPress={() => void run('logout', logout)} /><AppButton label="Tetap di sini" variant="ghost" disabled={!!busy} onPress={() => setConfirmLogout(false)} /></Card> : <AppButton label="Keluar dari akun" variant="danger" disabled={!!busy} onPress={() => setConfirmLogout(true)} />}
  </SettingsPage>;
}
