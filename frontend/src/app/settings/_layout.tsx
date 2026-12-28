import { Redirect, Stack } from 'expo-router';
import { usePalette } from '@/hooks/use-app-theme';
import { useAuthStore } from '@/stores/auth-store';

export default function SettingsLayout() {
  const palette = usePalette();
  const token = useAuthStore((state) => state.token);
  if (!token) return <Redirect href="/(auth)/login" />;
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: palette.background } }} />;
}
