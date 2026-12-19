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
  primary: '#C7A45D',
  primaryDark: '#A9822F',
  primarySoft: '#F5E8BD',
  /** Soft surface / deep readable champagne for active states */
  greenSoft: '#F2EAD3',
  greenDeep: '#6F551B',
  /** Champagne accent — highlights, attention */
  accent: '#D9BE7C',
  accentSoft: '#FBF5E7',
  /** Deep charcoal — dark surfaces and strong headings */
  navy: '#17212B',
  navySoft: '#1F2A35',
  navyMuted: '#2E3944',
  /** Deep medical navy — cinematic dark surfaces */
  navyDeep: '#0B1925',
  /** Warm neutrals — borders, muted surfaces */
  grey: '#DCD8D0',
  greySoft: '#F5F2EC',
  greyMuted: '#8A8F98',
  /** Medical white */
  white: '#FFFFFF',
  /** Semantic — red is reserved for emergency actions and real warnings */
  danger: '#DC3545',
  dangerSoft: '#FBEDEB',
  warning: '#B7791F',
  info: '#4A6FA5',
  /** Calm atmospheric surfaces (warm ivory + muted lavender) */
  lavender: '#EAE8F7',
  powder: '#E3E8F2',
  blush: '#F3E7E9',
  peach: '#F6EEE2',
  cloud: '#FFFFFF',
  /** Warm ivory foundation */
  surface: '#FAF8F2',
  /** Deep charcoal ink text */
  inkPrimary: '#17212B',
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
  glow: '0 0 0 1px rgba(199, 164, 93, 0.4), 0 12px 40px rgba(199, 164, 93, 0.28)',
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
    'navy-deep': colors.navyDeep,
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
