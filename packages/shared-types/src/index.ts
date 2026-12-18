export * from './enums.js';
export * from './entities.js';
export * from './api.js';

/** MEDASTER brand constants shared across all clients. */
export const MEDASTER_BRAND = {
  name: 'MEDASTER',
  tagline: 'Healthcare, Connected Intelligently.',
  heroHeadline: 'Healthcare Should Never Be Out of Reach.',
  heroSupport:
    'From life-saving emergency assistance to intelligent medical guidance, MEDASTER connects you with the healthcare support you need.',
  colors: {
    primaryGold: '#A9822F',
    accentChampagne: '#E4CE8F',
    deepCharcoal: '#1E2126',
    warmIvory: '#FAF7F0',
    emergencyRed: '#C0392B',
    white: '#FFFFFF',
  },
} as const;

/** Non-fabricated emergency disclaimer used throughout the UI. */
export const EMERGENCY_DISCLAIMER =
  'MEDASTER is an assistance platform, not an emergency service. In a life-threatening emergency always call your local emergency number (e.g. 112 in India) directly. MEDASTER alerts are delivered only when confirmed by the SMS/push provider.';

/** Inventory freshness window (minutes) — stale stock is never shown as live. */
export const INVENTORY_FRESHNESS_MINUTES = 180;

/** Maximum number of emergency contacts allowed per profile. */
export const MAX_EMERGENCY_CONTACTS = 5;

/** Emergency countdown duration in seconds. */
export const EMERGENCY_COUNTDOWN_SECONDS = 30;
