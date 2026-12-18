/**
 * MEDASTER design tokens — the single source of truth for brand colour, type and
 * spacing. Consumed by Tailwind config, CSS variables and native (mobile) theme.
 *
 * The palette follows the MEDASTER identity: a medical-white and warm-ivory
 * foundation, controlled champagne-gold accents, subtle lavender highlights and
 * deep charcoal typography. Red is reserved for emergency actions only.
 */

export const colors = {
  /** Champagne gold — brand, CTAs, primary actions */
  primary: '#A9822F',
  primaryDark: '#8A6A22',
  primarySoft: '#F7F0DF',
  /** Soft surface / deep readable champagne for active states */
  greenSoft: '#F2EAD3',
  greenDeep: '#6F551B',
  /** Champagne accent — highlights, attention */
  accent: '#E4CE8F',
  accentSoft: '#FBF5E7',
  /** Deep charcoal — dark surfaces and strong headings */
  navy: '#1E2126',
  navySoft: '#2A2E35',
  navyMuted: '#3A3F47',
  /** Warm neutrals — borders, muted surfaces */
  grey: '#DCD8D0',
  greySoft: '#F5F2EC',
  greyMuted: '#8A8F98',
  /** White */
  white: '#FFFFFF',
  /** Semantic — red is reserved for emergency actions and real warnings */
  danger: '#C0392B',
  dangerSoft: '#FBEDEB',
  warning: '#B7791F',
  info: '#4A6FA5',
  /** Calm atmospheric surfaces (warm ivory + subtle lavender) */
  lavender: '#E6E2F2',
  powder: '#E3E8F2',
  blush: '#F3E7E9',
  peach: '#F6EEE2',
  cloud: '#FFFFFF',
  surface: '#FAF7F0',
  /** Deep charcoal ink text */
  inkPrimary: '#1E2126',
  inkSecondary: '#555A63',
  inkMuted: '#8A8F98',
} as const;

export const typography = {
  fontFamily: 'Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif',
  /** Editorial display serif — large italic headings */
  displayFamily: '"Playfair Display", "Cormorant Garamond", Georgia, "Times New Roman", serif',
  weights: { regular: 400, medium: 500, semibold: 600, bold: 700 },
} as const;

export const radius = {
  sm: '0.5rem',
  md: '0.875rem',
  lg: '1.25rem',
  xl: '1.75rem',
  '2xl': '2rem',
  pill: '9999px',
} as const;

export const shadow = {
  soft: '0 1px 2px rgba(30, 33, 38, 0.04), 0 8px 24px rgba(30, 33, 38, 0.06)',
  lifted: '0 18px 50px rgba(30, 33, 38, 0.12)',
  float: '0 24px 70px -20px rgba(30, 33, 38, 0.22), 0 8px 24px -10px rgba(30, 33, 38, 0.10)',
  pastel: '0 20px 60px -28px rgba(120, 110, 90, 0.45)',
  glow: '0 0 0 1px rgba(169, 130, 47, 0.35), 0 12px 40px rgba(169, 130, 47, 0.25)',
} as const;

export const spacing = {
  safeBottom: 'env(safe-area-inset-bottom, 0px)',
  safeTop: 'env(safe-area-inset-top, 0px)',
} as const;

export const brand = {
  name: 'MEDASTER',
  tagline: 'Healthcare, Connected Intelligently.',
} as const;

/** Tailwind colour map fragment — spread into `theme.extend.colors`. */
export const tailwindColors = {
  meda: {
    primary: colors.primary,
    'primary-dark': colors.primaryDark,
    'primary-soft': colors.primarySoft,
    'green-soft': colors.greenSoft,
    'green-deep': colors.greenDeep,
    accent: colors.accent,
    'accent-soft': colors.accentSoft,
    navy: colors.navy,
    'navy-soft': colors.navySoft,
    'navy-muted': colors.navyMuted,
    grey: colors.grey,
    'grey-soft': colors.greySoft,
    'grey-muted': colors.greyMuted,
    white: colors.white,
    danger: colors.danger,
    warning: colors.warning,
    info: colors.info,
    /* Calm atmospheric surfaces */
    lavender: colors.lavender,
    powder: colors.powder,
    blush: colors.blush,
    peach: colors.peach,
    cloud: colors.cloud,
    surface: colors.surface,
    /* Deep charcoal ink text */
    ink: colors.inkPrimary,
    'ink-secondary': colors.inkSecondary,
    'ink-muted': colors.inkMuted,
  },
} as const;

export type MedaColorToken = keyof typeof colors;
