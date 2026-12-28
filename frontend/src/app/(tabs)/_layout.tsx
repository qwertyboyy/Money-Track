import { useThemedStyles, usePalette } from '@/hooks/use-app-theme';
import { Redirect, Tabs } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type LucideIconName } from '@/components/ui-kit';
import { radius, shadows, type Palette } from '@/constants/design';
import { useAuthStore } from '@/stores/auth-store';

const icons: Record<string, LucideIconName> = {
  index: 'home',
  finance: 'wallet',
  tasks: 'check-square',
  ai: 'message-square',
  settings: 'user',
};

export default function TabsLayout() {
  const styles = useThemedStyles(createStyles);
  const palette = usePalette();
  const insets = useSafeAreaInsets();

  const token = useAuthStore((state) => state.token);
  if (!token) return <Redirect href="/(auth)/login" />;

  return <Tabs screenOptions={({ route }) => ({
    headerShown: false,
    tabBarHideOnKeyboard: true,
    tabBarActiveTintColor: '#FFFFFF',
    tabBarInactiveTintColor: 'rgba(255,255,255,0.45)',
    tabBarStyle: [styles.bar, { bottom: Math.max(insets.bottom, 14) }],
    tabBarItemStyle: styles.item,
    tabBarLabelPosition: 'below-icon',
    sceneStyle: { backgroundColor: palette.background },
    tabBarLabelStyle: styles.label,
    tabBarIcon: ({ color, focused }) => (
      <View style={styles.iconWrap}>
        <Icon name={icons[route.name] ?? 'circle'} color={color} size={20} />
        {focused ? <View style={styles.activeDot} /> : null}
      </View>
    ),
  })}>
    <Tabs.Screen name="index" options={{ title: 'Beranda' }} />
    <Tabs.Screen name="finance" options={{ title: 'Keuangan' }} />
    <Tabs.Screen name="tasks" options={{ title: 'Tugas' }} />
    <Tabs.Screen name="ai" options={{ title: 'AI' }} />
    <Tabs.Screen name="settings" options={{ title: 'Pengaturan' }} />
  </Tabs>;
}

const createStyles = (palette: Palette) => StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 16,
    right: 16,
    height: 76,
    paddingTop: 6,
    paddingBottom: 6,
    paddingHorizontal: 8,
    borderRadius: radius.pill,
    backgroundColor: palette.strongSurface,
    borderTopWidth: 1,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    borderTopColor: 'rgba(255,255,255,0.08)',
    ...shadows.floatingNav,
  },
  item: { paddingTop: 0 },
  iconWrap: { alignItems: 'center', justifyContent: 'center', height: 26 },
  activeDot: { width: 4, height: 4, borderRadius: 2, backgroundColor: palette.primary, marginTop: 3 },
  label: { fontSize: 10, lineHeight: 13, marginTop: 2, fontWeight: '700' },
});
