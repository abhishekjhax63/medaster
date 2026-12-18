import type { Config } from 'tailwindcss';
import { tailwindColors, typography, radius, shadow } from '@medaster/design-system/tokens';

const config: Config = {
  content: [
    './src/**/*.{ts,tsx,mdx}',
    '../../packages/design-system/src/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        ...tailwindColors,
      },
      fontFamily: {
        sans: typography.fontFamily.split(',').map((f) => f.trim().replace(/^"|"$/g, '')),
        display: typography.displayFamily.split(',').map((f) => f.trim().replace(/^"|"$/g, '')),
      },
      borderRadius: {
        '4xl': '2rem',
        '5xl': '2.5rem',
      },
      spacing: {
        13: '3.25rem',
        18: '4.5rem',
        22: '5.5rem',
      },
      maxWidth: {
        '8xl': '90rem',
      },
      boxShadow: {
        soft: shadow.soft,
        lifted: shadow.lifted,
        float: shadow.float,
        pastel: shadow.pastel,
        glow: shadow.glow,
      },
      backgroundImage: {
        /* MEDASTER hero surface — warm ivory with a whisper of champagne */
        'meda-hero':
          'linear-gradient(135deg, #FAF7F0 0%, #F7F0DF 38%, #F6EEE2 68%, #E6E2F2 100%)',
        'meda-pastel':
          'linear-gradient(135deg, #FAF7F0 0%, #F7F0DF 38%, #F6EEE2 68%, #E6E2F2 100%)',
        /* Soft radial ivory/champagne/lavender atmosphere for large sections */
        'meda-mesh':
          'radial-gradient(900px 520px at 8% -5%, rgba(247,240,223,0.95), transparent 62%), radial-gradient(760px 460px at 96% 8%, rgba(230,226,242,0.85), transparent 60%), radial-gradient(680px 420px at 50% 108%, rgba(228,206,143,0.35), transparent 62%)',
        'meda-aurora':
          'radial-gradient(1100px 620px at 0% 0%, rgba(247,240,223,0.9), transparent 58%), radial-gradient(900px 560px at 100% 0%, rgba(230,226,242,0.7), transparent 58%), radial-gradient(900px 620px at 50% 100%, rgba(228,206,143,0.28), transparent 60%), linear-gradient(180deg, #FAF7F0 0%, #F5F2EC 100%)',
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(14px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'pulse-ring': {
          '0%': { transform: 'scale(0.9)', opacity: '0.7' },
          '70%': { transform: 'scale(1.6)', opacity: '0' },
          '100%': { transform: 'scale(1.6)', opacity: '0' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-12px)' },
        },
        'float-slow': {
          '0%, 100%': { transform: 'translateY(0) rotate(0deg)' },
          '50%': { transform: 'translateY(-18px) rotate(2deg)' },
        },
        drift: {
          '0%, 100%': { transform: 'translate3d(0,0,0)' },
          '50%': { transform: 'translate3d(10px,-14px,0)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        /* Premium button shine — a quick light-sweep, then a long rest. */
        'shine-sweep': {
          '0%': { transform: 'translateX(-170%) skewX(-14deg)', opacity: '0' },
          '6%': { opacity: '0.95' },
          '38%': { transform: 'translateX(430%) skewX(-14deg)', opacity: '0' },
          '100%': { transform: 'translateX(430%) skewX(-14deg)', opacity: '0' },
        },
        /* Soft breathing glow behind the brand mark. */
        'brand-glow': {
          '0%, 100%': { opacity: '0.45', transform: 'scale(1)' },
          '50%': { opacity: '0.85', transform: 'scale(1.08)' },
        },
      },
      animation: {
        'fade-up': 'fade-up 0.7s cubic-bezier(0.22, 1, 0.36, 1) both',
        'pulse-ring': 'pulse-ring 2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        float: 'float 6s ease-in-out infinite',
        'float-slow': 'float-slow 9s ease-in-out infinite',
        drift: 'drift 12s ease-in-out infinite',
        shimmer: 'shimmer 2.2s linear infinite',
        'shine-sweep': 'shine-sweep 6s cubic-bezier(0.22, 1, 0.36, 1) infinite',
        'brand-glow': 'brand-glow 4.5s ease-in-out infinite',
      },
      transitionTimingFunction: {
        premium: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
    },
  },
  plugins: [],
};

export default config;
