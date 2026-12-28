import { Platform, type ShadowStyleIOS } from 'react-native';

export const lightPalette = {
  background: '#FAF9F6',
  surface: '#FFFFFF',
  surfaceMuted: '#F3F1EC',
  ink: '#1A2138',
  inkMuted: '#6A6F7E',
  primary: '#FF6A55',
  primaryPressed: '#FA5B45',
  primarySoft: '#FFF0EE',
  onPrimary: '#FFFFFF',
  strongSurface: '#1A2138',
  income: '#168A5B',
  incomeSoft: '#EAF7F1',
  expense: '#E5484D',
  expenseSoft: '#FEECEE',
  warning: '#F5A623',
  warningSoft: '#FEF6E6',
  border: '#F0EFEA',
  disabled: '#A0A4B0',
} as const;

export type Palette = { [K in keyof typeof lightPalette]: string };

export const darkPalette: Palette = {
  background: '#0F1424',
  surface: '#181F34',
  surfaceMuted: '#212A44',
  ink: '#EDF1E8',
  inkMuted: '#9BA3B8',
  primary: '#FF6A55',
  primaryPressed: '#FA5B45',
  primarySoft: '#2E1E28',
  onPrimary: '#FFFFFF',
  strongSurface: '#232D4B',
  income: '#34D399',
  incomeSoft: '#142E2A',
  expense: '#FF7A7A',
  expenseSoft: '#311B24',
  warning: '#F5A623',
  warningSoft: '#2D2618',
  border: '#26304D',
  disabled: '#646D85',
};

export const spacing = { xxs: 4, xs: 8, sm: 12, md: 16, lg: 24, xl: 32 } as const;
export const radius = { sm: 8, md: 16, lg: 24, xl: 28, pill: 9999 } as const;

export type ElevationStyle = ShadowStyleIOS & { elevation?: number; boxShadow?: string };

export const shadows: Record<'softCard' | 'btn' | 'floatingNav', ElevationStyle> = {
  softCard: Platform.select<ElevationStyle>({
    web: { boxShadow: '0 12px 32px -8px rgba(26, 33, 56, 0.08)' },
    default: { shadowColor: '#1A2138', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.07, shadowRadius: 20, elevation: 2 },
  }),
  btn: Platform.select<ElevationStyle>({
    web: { boxShadow: '0 8px 20px -6px rgba(255, 106, 85, 0.4)' },
    default: { shadowColor: '#FF6A55', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.35, shadowRadius: 14, elevation: 4 },
  }),
  floatingNav: Platform.select<ElevationStyle>({
    web: { boxShadow: '0 20px 40px -10px rgba(26, 33, 56, 0.4)' },
    default: { shadowColor: '#0A0E1C', shadowOffset: { width: 0, height: 14 }, shadowOpacity: 0.38, shadowRadius: 24, elevation: 8 },
  }),
};

export const typography = {
  display: { fontSize: 30, lineHeight: 36, fontWeight: '800' as const, letterSpacing: -0.6 },
  pageTitle: { fontSize: 22, lineHeight: 28, fontWeight: '800' as const, letterSpacing: -0.45 },
  sectionTitle: { fontSize: 17, lineHeight: 23, fontWeight: '800' as const, letterSpacing: -0.25 },
  body: { fontSize: 14, lineHeight: 20, fontWeight: '500' as const },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '500' as const },
  eyebrow: { fontSize: 11, lineHeight: 14, fontWeight: '600' as const, letterSpacing: 0.85, textTransform: 'uppercase' as const },
  money: { fontVariant: ['tabular-nums'] as ('tabular-nums')[] },
} as const;
