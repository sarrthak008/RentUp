export type ThemeMode = 'light' | 'dark' | 'system';
export type ColorScheme = 'light' | 'dark';

export type AppColors = {
  background: string;
  backgroundElevated: string;
  card: string;
  cardSecondary: string;
  text: string;
  textSecondary: string;
  textTertiary: string;
  accent: string;
  accentSoft: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  divider: string;
  border: string;
  input: string;
  overlay: string;
  tabBar: string;
  white: string;
};

export const colors: Record<ColorScheme, AppColors> = {
  light: {
    background: '#F5F5F7',
    backgroundElevated: '#FFFFFF',
    card: '#FFFFFF',
    cardSecondary: '#F2F2F7',
    text: '#1D1D1F',
    textSecondary: '#86868B',
    textTertiary: '#AEAEB2',
    accent: '#007AFF',
    accentSoft: '#E8F2FF',
    success: '#34C759',
    successSoft: '#E9F9EE',
    warning: '#FF9500',
    warningSoft: '#FFF4E5',
    danger: '#FF3B30',
    dangerSoft: '#FFECEB',
    divider: '#E5E5EA',
    border: '#E5E5EA',
    input: '#F2F2F7',
    overlay: 'rgba(0,0,0,0.35)',
    tabBar: 'rgba(255,255,255,0.94)',
    white: '#FFFFFF',
  },
  dark: {
    background: '#000000',
    backgroundElevated: '#1C1C1E',
    card: '#1C1C1E',
    cardSecondary: '#2C2C2E',
    text: '#FFFFFF',
    textSecondary: '#98989D',
    textTertiary: '#6E6E73',
    accent: '#0A84FF',
    accentSoft: '#102A43',
    success: '#30D158',
    successSoft: '#12301C',
    warning: '#FF9F0A',
    warningSoft: '#33230A',
    danger: '#FF453A',
    dangerSoft: '#3A1411',
    divider: '#38383A',
    border: '#38383A',
    input: '#2C2C2E',
    overlay: 'rgba(0,0,0,0.6)',
    tabBar: 'rgba(18,18,18,0.94)',
    white: '#FFFFFF',
  },
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  '2xl': 24,
  '3xl': 32,
  '4xl': 40,
  '5xl': 56,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  '2xl': 24,
  full: 999,
} as const;

export const fontSize = {
  hero: 34,
  largeTitle: 30,
  title1: 24,
  title2: 20,
  title3: 18,
  body: 16,
  callout: 15,
  subheadline: 14,
  footnote: 13,
  caption: 12,
  tiny: 10,
} as const;

export const fontWeight = {
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
} as const;

export function shadow(scheme: ColorScheme) {
  if (scheme === 'dark') {
    return {
      shadowColor: '#000000',
      shadowOpacity: 0.35,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 4 },
      elevation: 4,
    };
  }
  return {
    shadowColor: '#1D1D1F',
    shadowOpacity: 0.06,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  };
}

export function tabularNums() {
  return { fontVariant: ['tabular-nums' as const] };
}

export type Theme = {
  scheme: ColorScheme;
  colors: AppColors;
};

export const lightTheme: Theme = { scheme: 'light', colors: colors.light };
export const darkTheme: Theme = { scheme: 'dark', colors: colors.dark };
