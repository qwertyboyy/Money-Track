import { useThemedStyles, usePalette } from '@/hooks/use-app-theme';
import { Image } from 'expo-image';
import { type ComponentProps, type PropsWithChildren, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, type TextInputProps, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Icon } from '@/components/ui-kit';
import { radius, shadows, type Palette } from '@/constants/design';

export function AuthPage({ children }: PropsWithChildren) {
  const styles = useThemedStyles(createStyles);

  return <SafeAreaView style={styles.safe}><KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}><ScrollView showsVerticalScrollIndicator={false} showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={styles.scroll}><View style={styles.content}>{children}</View></ScrollView></KeyboardAvoidingView></SafeAreaView>;
}
export function AuthBrand() {
  const styles = useThemedStyles(createStyles);
  const palette = usePalette();

  return <View style={styles.brand}><View style={styles.badgePill}><Icon name="shield-check" color={palette.primary} size={15} /><Text style={styles.brandName}>NARA</Text></View></View>;
}
export function AuthField({ label, icon, password = false, ...props }: TextInputProps & { label: string; icon: ComponentProps<typeof Icon>['name']; password?: boolean }) {
  const styles = useThemedStyles(createStyles);
  const palette = usePalette();

  const [visible, setVisible] = useState(false);
  const [focused, setFocused] = useState(false);
  return <View style={styles.field}><Text style={styles.label}>{label}</Text><View style={[styles.inputRow, focused && styles.focused]}><Icon name={icon} color={focused ? palette.primary : palette.inkMuted} size={18} /><TextInput {...props} accessibilityLabel={label} placeholderTextColor={palette.disabled} style={styles.input} secureTextEntry={password && !visible} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} selectionColor={palette.primary} />{password ? <Pressable accessibilityRole="button" accessibilityLabel={visible ? 'Sembunyikan password' : 'Tampilkan password'} disabled={props.editable === false} onPress={() => setVisible(!visible)} style={styles.eye}><Icon name={visible ? 'eye-off' : 'eye'} color={palette.inkMuted} size={18} /></Pressable> : null}</View></View>;
}
export function AuthButton({ label, loading = false, disabled = false, onPress }: { label: string; loading?: boolean; disabled?: boolean; onPress: () => void }) {
  const styles = useThemedStyles(createStyles);
  const palette = usePalette();

  return <Pressable accessibilityRole="button" accessibilityState={{ disabled: disabled || loading, busy: loading }} disabled={disabled || loading} onPress={onPress} style={({ pressed }) => [styles.button, pressed && styles.pressed, disabled && styles.disabled]}>{loading ? <ActivityIndicator color={palette.onPrimary} /> : null}<Text style={styles.buttonText}>{loading ? 'Mohon tunggu…' : label}</Text></Pressable>;
}
export function GoogleAuthButton({ label = 'Lanjut dengan Google', loading = false, disabled = false, onPress }: { label?: string; loading?: boolean; disabled?: boolean; onPress: () => void }) {
  const styles = useThemedStyles(createStyles);
  const palette = usePalette();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [styles.googleButton, pressed && styles.googlePressed, disabled && styles.disabled]}
    >
      {loading ? <ActivityIndicator color={palette.primary} /> : <Image source={require('../../assets/images/google-logo.svg')} style={styles.googleLogo} />}
      <Text style={styles.googleLabel}>{loading ? 'Menghubungkan ke Google…' : label}</Text>
    </Pressable>
  );
}
const createAuthStyles = (palette: Palette) => StyleSheet.create({
  title: { fontSize: 24, lineHeight: 30, fontWeight: '800', letterSpacing: -0.5, color: palette.ink, textAlign: 'center' },
  subtitle: { fontSize: 13, lineHeight: 19, fontWeight: '500', color: palette.inkMuted, textAlign: 'center', maxWidth: 320, alignSelf: 'center' },
  heading: { gap: 6, marginTop: 12 },
  form: { gap: 14 },
  link: { color: palette.primary, fontSize: 13, fontWeight: '700' },
  linkButton: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  error: { color: palette.expense, fontSize: 13, lineHeight: 18, fontWeight: '600' },
  notice: { color: palette.inkMuted, backgroundColor: palette.surfaceMuted, borderWidth: 1, borderColor: palette.border, borderRadius: radius.md, padding: 12, fontSize: 13, lineHeight: 18 },
});
const createStyles = (palette: Palette) => StyleSheet.create({
  googleButton: { minHeight: 48, paddingHorizontal: 20, paddingVertical: 12, borderWidth: 1, borderColor: palette.border, backgroundColor: palette.surface, borderRadius: radius.pill, flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center', ...shadows.softCard },
  googlePressed: { backgroundColor: palette.surfaceMuted },
  googleLogo: { width: 18, height: 18 },
  googleLabel: { flexShrink: 1, color: palette.ink, fontSize: 14, fontWeight: '700', textAlign: 'center' },
  flex: { flex: 1 }, safe: { flex: 1, backgroundColor: palette.background },
  scroll: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 16, paddingBottom: 24, justifyContent: 'center' },
  content: { width: '100%', maxWidth: 400, alignSelf: 'center' },
  brand: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  badgePill: { flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: palette.strongSurface, paddingHorizontal: 14, paddingVertical: 7, borderRadius: radius.pill, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  brandName: { fontSize: 13, fontWeight: '800', letterSpacing: 1.5, color: '#FFFFFF' },
  field: { gap: 6 }, label: { fontSize: 13, fontWeight: '700', color: palette.ink, paddingLeft: 4 },
  inputRow: { flexDirection: 'row', alignItems: 'center', paddingLeft: 18, borderWidth: 1, borderColor: palette.border, borderRadius: radius.pill, backgroundColor: palette.surface, minHeight: 48, ...shadows.softCard },
  focused: { borderColor: palette.primary },
  input: { flex: 1, minWidth: 0, minHeight: 46, paddingVertical: 10, paddingHorizontal: 10, fontSize: 14, fontWeight: '500', color: palette.ink },
  eye: { width: 44, minHeight: 46, alignItems: 'center', justifyContent: 'center' },
  button: { minHeight: 48, paddingHorizontal: 24, paddingVertical: 12, borderRadius: radius.pill, backgroundColor: palette.primary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, ...shadows.btn },
  buttonText: { color: palette.onPrimary, fontWeight: '700', fontSize: 14 },
  pressed: { backgroundColor: palette.primaryPressed }, disabled: { opacity: 0.45 },
});

export function useAuthStyles() { return useThemedStyles(createAuthStyles); }
