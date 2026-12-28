import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Card, Icon, PageHeader, Screen, type LucideIconName } from '@/components/ui-kit';
import { UserAvatar } from '@/components/user-avatar';
import { usePalette, useThemedStyles } from '@/hooks/use-app-theme';
import { useAuthStore } from '@/stores/auth-store';
import { useThemeStore } from '@/stores/theme-store';
import { useReminderStore } from '@/stores/reminder-store';
import type { Palette } from '@/constants/design';
import { MONETIZATION_ENABLED } from '@/constants/monetization';

export default function SettingsScreen() {
  const styles = useThemedStyles(createStyles);
  const palette = usePalette();
  const user = useAuthStore((state) => state.user);
  const appearance = useThemeStore((state) => state.appearance);
  const enabled = useReminderStore((state) => state.options.enabled);
  const menus: { title: string; description: string; icon: LucideIconName; href: Href }[] = [
    { title: 'Pengaturan akun', description: 'Profil, foto, dan informasi akun', icon: 'user', href: '/settings/account' },
    { title: 'Paket & kredit AI', description: 'Kredit mingguan, iklan, dan NARA Pro', icon: 'message-square', href: '/settings/plan' },
    { title: 'Notifikasi', description: enabled ? 'Pengingat aktif' : 'Atur waktu dan izin pengingat', icon: 'bell', href: '/settings/notifications' },
    { title: 'Tampilan', description: appearance === 'system' ? 'Mengikuti perangkat' : appearance === 'dark' ? 'Tema gelap' : 'Tema terang', icon: 'moon', href: '/settings/appearance' },
    { title: 'Keamanan', description: 'PIN akun dan biometrik', icon: 'shield-check', href: '/settings/security' },
  ];
  const visibleMenus = menus.filter((menu) => MONETIZATION_ENABLED || menu.href !== '/settings/plan');
  return <Screen>
    <PageHeader title="Pengaturan" />
    <Pressable accessibilityRole="button" accessibilityLabel="Buka pengaturan akun" onPress={() => router.push('/settings/account')} style={styles.profile}>
      <UserAvatar user={user} size={64} />
      <View style={styles.grow}><Text numberOfLines={1} style={styles.name}>{user?.name}</Text><Text numberOfLines={1} style={styles.description}>{user?.email}</Text></View>
      <Icon name="chevron-right" color={palette.inkMuted} />
    </Pressable>
    <Card style={styles.menu}>{visibleMenus.map((menu, index) => <Pressable key={menu.title} accessibilityRole="button" accessibilityLabel={menu.title} onPress={() => router.push(menu.href)} style={({ pressed }) => [styles.menuRow, index > 0 && styles.divider, pressed && styles.pressed]}>
      <Icon name={menu.icon} color={palette.inkMuted} size={22} />
      <View style={styles.grow}><Text style={styles.label}>{menu.title}</Text><Text style={styles.description}>{menu.description}</Text></View>
      <Icon name="chevron-right" color={palette.inkMuted} size={18} />
    </Pressable>)}</Card>
    <Text style={styles.footer}>NARA</Text>
  </Screen>;
}

const createStyles = (p: Palette) => StyleSheet.create({
  profile: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 18 },
  grow: { flex: 1, minWidth: 0 }, name: { color: p.ink, fontSize: 20, fontWeight: '700', marginBottom: 4 },
  description: { color: p.inkMuted, fontSize: 13, lineHeight: 20 }, label: { color: p.ink, fontSize: 15, fontWeight: '600', marginBottom: 2 },
  menu: { paddingVertical: 0, gap: 0 }, menuRow: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 80, paddingVertical: 18 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: p.border }, pressed: { opacity: 0.6 },
  footer: { color: p.inkMuted, fontSize: 12, textAlign: 'center', marginTop: 8, letterSpacing: 2 },
});
