import { useThemedStyles, usePalette } from '@/hooks/use-app-theme';
import { Image } from 'expo-image';
import { type SymbolViewProps } from 'expo-symbols';
import { type PropsWithChildren, type ReactNode } from 'react';
import { ActivityIndicator, type ColorValue, Pressable, ScrollView, StyleSheet, Text, TextInput, type TextInputProps, View, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { radius, shadows, spacing, typography, type Palette } from '@/constants/design';

export type LucideIconName =
  | 'home' | 'wallet' | 'check-square' | 'message-square' | 'user'
  | 'plus' | 'minus' | 'arrow-down-left' | 'arrow-up-right' | 'arrow-left-right'
  | 'arrow-right' | 'arrow-up' | 'chevron-right' | 'chevron-left' | 'x'
  | 'eye' | 'eye-off' | 'mail' | 'lock' | 'fingerprint' | 'calendar' | 'circle'
  | 'check-circle' | 'inbox' | 'camera' | 'moon' | 'bell' | 'receipt' | 'shield-check' | 'clock';

const LUCIDE_PATHS: Record<LucideIconName, string> = {
  'clock': '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  'fingerprint': '<path d="M12 11a2 2 0 0 0-2 2c0 1.02-.1 2.5-.26 4"/><path d="M14 13c0 2.5-.2 5-1 8"/><path d="M8 16c.1-1 .1-2 .1-3a4 4 0 0 1 8 0c0 2.1-.1 4.3-.5 6.5"/><path d="M6 14v-1a6 6 0 0 1 12 0v2"/><path d="M4 12a8 8 0 0 1 16 0"/><path d="M8 3a10 10 0 0 1 8 0"/><path d="M6 18c-.2 1-.5 2-1 3"/>',
  'home': '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  'wallet': '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
  'check-square': '<path d="m9 11 3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
  'message-square': '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M8 9h8"/><path d="M8 13h6"/>',
  'user': '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  'plus': '<path d="M5 12h14"/><path d="M12 5v14"/>',
  'minus': '<path d="M5 12h14"/>',
  'arrow-down-left': '<path d="M17 7 7 17"/><path d="M17 17H7V7"/>',
  'arrow-up-right': '<path d="M7 7h10v10"/><path d="M7 17 17 7"/>',
  'arrow-left-right': '<path d="M8 3 4 7l4 4"/><path d="M4 7h16"/><path d="m16 21 4-4-4-4"/><path d="M20 17H4"/>',
  'arrow-right': '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  'arrow-up': '<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>',
  'chevron-right': '<path d="m9 18 6-6-6-6"/>',
  'chevron-left': '<path d="m15 18-6-6 6-6"/>',
  'x': '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  'eye': '<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>',
  'eye-off': '<path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"/><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/><path d="m2 2 20 20"/>',
  'mail': '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  'lock': '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  'calendar': '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>',
  'circle': '<circle cx="12" cy="12" r="9"/>',
  'check-circle': '<circle cx="12" cy="12" r="9"/><path d="m9 12 2 2 4-4"/>',
  'inbox': '<polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
  'camera': '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
  'moon': '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  'bell': '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  'receipt': '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/><path d="M12 17.5v-11"/>',
  'shield-check': '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
};

function resolveLucideName(name: LucideIconName | SymbolViewProps['name']): LucideIconName {
  if (typeof name === 'string') {
    if (name in LUCIDE_PATHS) return name as LucideIconName;
  }
  const raw = typeof name === 'object' && name !== null ? String(name.web ?? name.android ?? name.ios ?? '') : String(name);
  switch (raw) {
    case 'home': case 'house.fill': return 'home';
    case 'account_balance_wallet': case 'creditcard.fill': return 'wallet';
    case 'task_alt': return 'check-square';
    case 'auto_awesome': case 'sparkles': return 'message-square';
    case 'account_circle': case 'person': case 'person_outline': case 'person.crop.circle': return 'user';
    case 'add': case 'plus': return 'plus';
    case 'remove': case 'minus': return 'minus';
    case 'south_west': case 'arrow.down.left': return 'arrow-down-left';
    case 'north_east': case 'arrow.up.right': return 'arrow-up-right';
    case 'swap_horiz': case 'arrow.left.arrow.right': return 'arrow-left-right';
    case 'arrow_forward': case 'arrow.right': return 'arrow-right';
    case 'chevron_right': case 'chevron.right': return 'chevron-right';
    case 'close': case 'xmark': return 'x';
    case 'visibility': case 'eye': return 'eye';
    case 'visibility_off': case 'eye.slash': return 'eye-off';
    case 'mail': case 'mail_outline': case 'envelope': return 'mail';
    case 'lock': case 'lock_outline': return 'lock';
    case 'calendar_today': case 'calendar': return 'calendar';
    case 'radio_button_unchecked': case 'circle': return 'circle';
    case 'check_circle': case 'checkmark.circle.fill': return 'check-circle';
    case 'inbox': case 'tray': return 'inbox';
    case 'photo_camera': case 'camera.fill': return 'camera';
    case 'dark_mode': case 'moon': return 'moon';
    case 'notifications_none': case 'bell': return 'bell';
    default: return 'circle';
  }
}

const B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function encodeAsciiBase64(input: string): string {
  let out = '';
  for (let i = 0; i < input.length; i += 3) {
    const b0 = input.charCodeAt(i) & 0xff;
    const hasB1 = i + 1 < input.length;
    const hasB2 = i + 2 < input.length;
    const b1 = hasB1 ? input.charCodeAt(i + 1) & 0xff : 0;
    const b2 = hasB2 ? input.charCodeAt(i + 2) & 0xff : 0;
    out += B64_CHARS[b0 >> 2];
    out += B64_CHARS[((b0 & 3) << 4) | (b1 >> 4)];
    out += hasB1 ? B64_CHARS[((b1 & 15) << 2) | (b2 >> 6)] : '=';
    out += hasB2 ? B64_CHARS[b2 & 63] : '=';
  }
  return out;
}

export function Screen({ children, scroll = true }: PropsWithChildren<{ scroll?: boolean }>) {
  const styles = useThemedStyles(createStyles);

  const content = <View style={styles.screenContent}>{children}</View>;
  return <SafeAreaView edges={['top']} style={styles.safe}>{scroll ? <ScrollView showsVerticalScrollIndicator={false} showsHorizontalScrollIndicator={false} keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}>{content}</ScrollView> : content}</SafeAreaView>;
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  const styles = useThemedStyles(createStyles);

  return <View style={styles.header}><View style={styles.headerCopy}><Text style={styles.title}>{title}</Text>{subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}</View>{action}</View>;
}

export function Card({ children, style }: PropsWithChildren<{ style?: ViewStyle }>) {
  const styles = useThemedStyles(createStyles);

  return <View style={[styles.card, style]}>{children}</View>;
}

export function Icon({ name, color, size = 20 }: { name: LucideIconName | SymbolViewProps['name']; color?: ColorValue; size?: number }) {
  const palette = usePalette();
  const iconName = resolveLucideName(name);
  const stroke = typeof color === 'string' ? color : palette.ink;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${stroke}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${LUCIDE_PATHS[iconName]}</svg>`;
  const uri = `data:image/svg+xml;base64,${encodeAsciiBase64(svg)}`;

  return <Image source={{ uri }} style={{ width: size, height: size }} contentFit="contain" />;
}

export function AppButton({ label, onPress, variant = 'primary', disabled = false }: { label: string; onPress: () => void; variant?: 'primary' | 'secondary' | 'danger' | 'ghost'; disabled?: boolean }) {
  const styles = useThemedStyles(createStyles);

  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.button, styles[`button_${variant}`], disabled && styles.disabled, pressed && styles.pressed]}><Text style={[styles.buttonLabel, variant !== 'primary' && styles[`label_${variant}`]]}>{label}</Text></Pressable>;
}

export function TextField({ label, error, multiline, ...props }: TextInputProps & { label: string; error?: string }) {
  const styles = useThemedStyles(createStyles);
  const palette = usePalette();

  return <View style={styles.field}><Text style={styles.label}>{label}</Text><TextInput placeholderTextColor={palette.disabled} multiline={multiline} style={[styles.input, multiline && styles.multiline, error && styles.inputError]} {...props} />{error ? <Text style={styles.errorText}>{error}</Text> : null}</View>;
}

export function ChoiceRow<T extends string>({ value, options, onChange, inline = false }: { value: T; options: { value: T; label: string }[]; onChange: (value: T) => void; inline?: boolean }) {
  const styles = useThemedStyles(createStyles);
  const segmented = inline || options.length <= 3;

  return <View accessibilityRole="radiogroup" style={segmented ? styles.segmented : styles.choices}>{options.map((option) => {
    const active = value === option.value;
    return <Pressable accessibilityRole="radio" aria-checked={active} accessibilityState={{ checked: active }} key={option.value} onPress={() => onChange(option.value)} style={[segmented ? styles.segment : styles.choice, active && (segmented ? styles.segmentActive : styles.choiceActive)]}><Text numberOfLines={2} style={[segmented ? styles.segmentLabel : styles.choiceLabel, active && (segmented ? styles.segmentLabelActive : styles.choiceLabelActive)]}>{option.label}</Text></Pressable>;
  })}</View>;
}

export function SectionTitle({ children, action }: PropsWithChildren<{ action?: ReactNode }>) {
  const styles = useThemedStyles(createStyles);

  return <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>{children}</Text>{action}</View>;
}

export function LoadingState({ label = 'Memuat data…' }: { label?: string }) {
  const styles = useThemedStyles(createStyles);
  const palette = usePalette();

  return <View style={styles.state}><ActivityIndicator color={palette.primary} /><Text style={styles.stateText}>{label}</Text></View>;
}

export function EmptyState({ title, message, action }: { title: string; message: string; action?: ReactNode }) {
  const styles = useThemedStyles(createStyles);
  const palette = usePalette();

  return <View style={styles.state}><View style={styles.emptyIcon}><Icon name={{ ios: 'tray', android: 'inbox', web: 'inbox' }} color={palette.inkMuted} size={24} /></View><Text style={styles.stateTitle}>{title}</Text><Text style={styles.stateText}>{message}</Text>{action}</View>;
}

export function ErrorState({ onRetry }: { onRetry: () => void }) {
  const styles = useThemedStyles(createStyles);

  return <View style={styles.state}><Text style={styles.stateTitle}>Data belum dapat dimuat</Text><Text style={styles.stateText}>Periksa koneksi ke server lalu coba lagi.</Text><AppButton label="Coba lagi" variant="secondary" onPress={onRetry} /></View>;
}

const createUIStyles = (palette: Palette) => StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: { color: palette.inkMuted, fontSize: 13 },
  value: { color: palette.ink, fontSize: 16, fontWeight: '700', ...typography.money },
  muted: { color: palette.inkMuted, fontSize: 14, lineHeight: 20 },
  divider: { height: 1, backgroundColor: palette.border },
});

const createStyles = (palette: Palette) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: palette.background },
  scroll: { paddingBottom: 118 },
  screenContent: { width: '100%', maxWidth: 680, alignSelf: 'center', paddingHorizontal: spacing.lg, paddingTop: spacing.sm, gap: 18 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: spacing.xxs, gap: spacing.sm },
  headerCopy: { flex: 1, gap: 3 },
  title: { color: palette.ink, ...typography.pageTitle },
  subtitle: { color: palette.inkMuted, fontSize: 13, lineHeight: 19, fontWeight: '500' },
  card: { backgroundColor: palette.surface, borderRadius: radius.xl, borderWidth: 1, borderColor: palette.border, padding: 18, gap: spacing.sm, ...shadows.softCard },
  button: { minHeight: 46, borderRadius: radius.pill, paddingHorizontal: 22, paddingVertical: 12, justifyContent: 'center', alignItems: 'center' },
  button_primary: { backgroundColor: palette.primary, ...shadows.btn },
  button_secondary: { backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border, ...shadows.softCard },
  button_danger: { backgroundColor: palette.expenseSoft, borderWidth: 1, borderColor: palette.expenseSoft },
  button_ghost: { backgroundColor: 'transparent' },
  buttonLabel: { color: palette.onPrimary, fontSize: 14, fontWeight: '700' },
  label_secondary: { color: palette.ink },
  label_danger: { color: palette.expense },
  label_ghost: { color: palette.inkMuted },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.82 },
  field: { gap: 6 },
  label: { color: palette.ink, fontSize: 13, fontWeight: '700' },
  input: { minHeight: 48, borderWidth: 1, borderColor: palette.border, borderRadius: radius.pill, paddingHorizontal: 18, color: palette.ink, backgroundColor: palette.surface, fontSize: 14, fontWeight: '500', ...shadows.softCard },
  multiline: { minHeight: 92, borderRadius: radius.lg, paddingTop: 14, textAlignVertical: 'top' },
  inputError: { borderColor: palette.expense },
  errorText: { color: palette.expense, fontSize: 12, fontWeight: '600' },
  segmented: { flexDirection: 'row', backgroundColor: palette.surface, borderRadius: radius.pill, padding: 4, borderWidth: 1, borderColor: palette.border, gap: 4, ...shadows.softCard },
  segment: { flex: 1, minHeight: 38, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 },
  segmentActive: { backgroundColor: palette.primary, ...shadows.btn },
  segmentLabel: { color: palette.inkMuted, fontSize: 13, lineHeight: 17, textAlign: 'center', fontWeight: '700' },
  segmentLabelActive: { color: palette.onPrimary, fontWeight: '700' },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: { minHeight: 38, justifyContent: 'center', borderWidth: 1, borderColor: palette.border, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 7, backgroundColor: palette.surface, ...shadows.softCard },
  choiceActive: { borderColor: palette.primary, backgroundColor: palette.primary, ...shadows.btn },
  choiceLabel: { color: palette.inkMuted, fontSize: 13, fontWeight: '700' },
  choiceLabelActive: { color: palette.onPrimary, fontWeight: '700' },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  sectionTitle: { color: palette.ink, ...typography.sectionTitle },
  state: { paddingVertical: spacing.lg, paddingHorizontal: spacing.md, alignItems: 'center', gap: 8, backgroundColor: palette.surface, borderRadius: radius.xl, borderWidth: 1, borderColor: palette.border, ...shadows.softCard },
  emptyIcon: { width: 44, height: 44, borderRadius: radius.md, backgroundColor: palette.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: 2 },
  stateTitle: { color: palette.ink, fontSize: 16, fontWeight: '800', textAlign: 'center', letterSpacing: -0.2 },
  stateText: { color: palette.inkMuted, fontSize: 13, lineHeight: 19, fontWeight: '500', textAlign: 'center', maxWidth: 280 },
});

export function useUIStyles() { return useThemedStyles(createUIStyles); }
