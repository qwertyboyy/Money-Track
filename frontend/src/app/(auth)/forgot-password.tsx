import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { AuthBrand, AuthButton, AuthPage, useAuthStyles } from '@/components/auth-ui';

export default function ForgotPasswordScreen() {
  const authStyles = useAuthStyles();

  return <AuthPage><AuthBrand /><View style={[authStyles.heading, { marginBottom: 28 }]}><Text accessibilityRole="header" style={authStyles.title}>Lupa password?</Text><Text style={authStyles.subtitle}>Fitur pemulihan password sedang disiapkan. Kamu bisa kembali ke halaman login untuk mencoba masuk lagi.</Text></View><AuthButton label="Kembali ke Login" onPress={() => router.replace('/(auth)/login')} /></AuthPage>;
}
