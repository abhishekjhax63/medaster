/**
 * MEDASTER mobile theme — mirrors the brand tokens used by the web app and the
 * design system, expressed with plain values that React Native styles consume.
 * Colours intentionally match `@medaster/design-system` tokens.
 */

export const colors = {
  primary: '#A9822F',
  primaryDark: '#8A6A22',
  primarySoft: '#F7F0DF',
  accent: '#E4CE8F',
  accentSoft: '#FBF5E7',
  navy: '#1E2126',
  navySoft: '#2A2E35',
  navyMuted: '#3A3F47',
  grey: '#DCD8D0',
  greySoft: '#F5F2EC',
  greyMuted: '#8A8F98',
  white: '#FFFFFF',
  danger: '#C0392B',
  dangerSoft: '#FBEDEB',
  warning: '#B7791F',
  warningSoft: '#FBF5E7',
  info: '#4A6FA5',
  infoSoft: '#E8EDF6',
  surface: '#FAF7F0',
  lavender: '#E6E2F2',
  powder: '#E3E8F2',
  blush: '#F3E7E9',
  ink: '#1E2126',
  inkSecondary: '#555A63',
  inkMuted: '#8A8F98',
} as const;

export const radius = {
  sm: 8,
  md: 14,
  lg: 20,
  xl: 28,
  pill: 999,
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const shadow = {
  card: {
    shadowColor: '#1E2126',
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
  lifted: {
    shadowColor: '#1E2126',
    shadowOpacity: 0.16,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 8,
  },
} as const;

export const typography = {
  family: undefined as string | undefined,
  weight: {
    regular: '400',
    medium: '500',
    semibold: '600',
    bold: '700',
  } as const,
};

export const brand = {
  name: 'MEDASTER',
  tagline: 'Healthcare, Connected Intelligently.',
} as const;

export const EMERGENCY_DISCLAIMER =
  'MEDASTER is not a substitute for emergency services. In a life-threatening situation always call your local emergency number (112 / 108 / 911).';
