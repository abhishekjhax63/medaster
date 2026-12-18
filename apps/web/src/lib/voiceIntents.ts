/**
 * MEDASTER voice assistant — multilingual intent parsing.
 *
 * Speech is transcribed to text (Web Speech API) and matched here against a
 * small, transparent, rule-based router. The router only decides *which real
 * application function* to call; it never invents an answer. Every intent maps
 * to an existing MEDASTER API endpoint or dashboard route.
 *
 * Keyword sets intentionally cover English, Hindi (Devanagari) and common
 * Hinglish transliterations so the same command works when spoken in any of
 * the supported languages.
 */

import type { BloodComponent, BloodGroup } from '@medaster/shared-types';

export type VoiceIntentKind =
  | 'emergency'
  | 'blood_search'
  | 'hospital_search'
  | 'doctor_search'
  | 'diagnostic_search'
  | 'navigate'
  | 'explain_medicine'
  | 'ai_chat';

export interface VoiceIntent {
  kind: VoiceIntentKind;
  raw: string;
  /** navigate intent */
  route?: string;
  routeLabel?: string;
  /** blood_search intent */
  bloodGroup?: BloodGroup;
  component?: BloodComponent;
  /** doctor_search intent */
  speciality?: string;
  /** diagnostic_search intent */
  test?: string;
  sort?: 'price' | 'distance';
  /** explain_medicine intent */
  medicine?: string;
}

interface RouteRule {
  keys: string[];
  route: string;
  label: string;
}

/** Dashboard destinations reachable by voice. */
export const VOICE_ROUTES: RouteRule[] = [
  {
    keys: ['blood bank', 'bloodbank', 'blood', 'donor', 'रक्त', 'खून', 'दान'],
    route: '/dashboard/bloodbank',
    label: 'Blood Bridge',
  },
  {
    keys: ['hospital', 'bed', 'beds', 'clinic', 'nursing home', 'अस्पताल', 'बेड'],
    route: '/dashboard/hospitals',
    label: 'Hospitals & beds',
  },
  {
    keys: ['doctor', 'physician', 'specialist', 'डॉक्टर', 'डाक्टर'],
    route: '/dashboard/doctors',
    label: 'Doctor Near You',
  },
  {
    keys: ['diagnostic', 'diagnostics', 'lab', 'pathology', 'जांच', 'लैब', 'जाँच'],
    route: '/dashboard/diagnostics',
    label: 'Diagnostics',
  },
  {
    keys: ['emergency', 'sos', 'ambulance', 'आपातकाल', 'एम्बुलेंस'],
    route: '/dashboard/emergency',
    label: 'Emergency SOS',
  },
  {
    keys: ['bookings', 'booking', 'appointment', 'appointments', 'अपॉइंटमेंट'],
    route: '/dashboard/bookings',
    label: 'Bookings',
  },
  {
    keys: ['family', 'परिवार'],
    route: '/dashboard/family',
    label: 'Family health',
  },
  {
    keys: ['notification', 'notifications', 'सूचना'],
    route: '/dashboard/notifications',
    label: 'Notifications',
  },
  {
    keys: ['profile', 'account', 'प्रोफ़ाइल', 'प्रोफाइल'],
    route: '/dashboard/profile',
    label: 'Profile',
  },
  {
    keys: ['ai', 'assistant', 'chat', 'सहायक'],
    route: '/dashboard/ai',
    label: 'MEDASTER AI',
  },
];

/** Verbs/particles that turn a noun into a search ("show me … near me"). */
const SEARCH_VERBS = [
  'search',
  'find',
  'show',
  'near',
  'nearby',
  'nearest',
  'around',
  'where',
  'dikhao',
  'dikha',
  'kahan',
  'kaha',
  'khojo',
  'chahiye',
  'chaahiye',
  'need',
  'looking for',
  'ढूंढ',
  'दिखा',
  'खोज',
  'कहाँ',
  'कहां',
  'पास',
  'आस',
  'चाहिए',
  'बताओ',
];

const CALL_VERBS = ['call', 'dial', 'phone', 'ring', 'bulao', 'bulai', 'बुलाओ', 'कॉल', 'मिलाओ', 'dial'];
const EMERGENCY_WORDS = [
  'emergency',
  'sos',
  'ambulance',
  'contact',
  'contact ko',
  'एम्बुलेंस',
  'आपातकाल',
  'संपर्क',
  'मदद',
  'help',
  'madad',
];

const EXPLAIN_VERBS = [
  'explain',
  'samjhao',
  'samjha',
  'understand',
  'what is',
  'whats',
  'uses of',
  'side effects',
  'kya hai',
  'समझाओ',
  'समझा',
  'क्या है',
  'बताओ',
];

const MEDICINE_WORDS = ['medicine', 'medicines', 'dawa', 'dawai', 'tablet', 'syrup', 'दवा', 'दवाई', 'गोली'];

const PRICE_WORDS = ['price', 'prices', 'cost', 'cheap', 'cheapest', 'rate', 'kimat', 'keemat', 'sasta', 'कीमत', 'सस्ता', 'मूल्य', 'प्राइस'];

const BLOOD_GROUP_PATTERNS: { re: RegExp; group: BloodGroup }[] = [
  { re: /(?:^|[^a-z])ab\s*(?:\+|positive|pos\b|plus)/i, group: 'AB+' },
  { re: /(?:^|[^a-z])ab\s*(?:-|negative|neg\b|minus)/i, group: 'AB-' },
  { re: /(?:^|[^a-z])a\s*(?:\+|positive|pos\b|plus)/i, group: 'A+' },
  { re: /(?:^|[^a-z])a\s*(?:-|negative|neg\b|minus)/i, group: 'A-' },
  { re: /(?:^|[^a-z])b\s*(?:\+|positive|pos\b|plus)/i, group: 'B+' },
  { re: /(?:^|[^a-z])b\s*(?:-|negative|neg\b|minus)/i, group: 'B-' },
  { re: /(?:^|[^a-z])o\s*(?:\+|positive|pos\b|plus)/i, group: 'O+' },
  { re: /(?:^|[^a-z])o\s*(?:-|negative|neg\b|minus)/i, group: 'O-' },
];

/** Devanagari blood-group shorthand, e.g. "ओ नेगेटिव", "बी पॉज़िटिव". */
const HI_GROUP_WORDS: { letter: string; re: RegExp }[] = [
  { letter: 'ab', re: /(एबी|ए\s*बी)/ },
  { letter: 'a', re: /(ए)(?!\s*बी)/ },
  { letter: 'b', re: /(बी)(?!\s*प)/ },
  { letter: 'o', re: /(ओ|ओ\.)/ },
];
const HI_POSITIVE = /(पॉजिटिव|पॉज़िटिव|पोजिटिव|धनात्मक)/;
const HI_NEGATIVE = /(नेगेटिव|निगेटिव|ऋणात्मक)/;

const SPECIALITY_MAP: { keys: string[]; value: string }[] = [
  { keys: ['cardiolog', 'heart', 'हृदय', 'दिल'], value: 'Cardiologist' },
  { keys: ['dermatolog', 'skin', 'त्वचा', 'चर्म'], value: 'Dermatologist' },
  { keys: ['dentist', 'dental', 'दांत', 'दाँत'], value: 'Dentist' },
  { keys: ['gynecolog', 'gynaecolog', 'obstetric', 'स्त्री रोग'], value: 'Gynecologist' },
  { keys: ['pediatric', 'paediatric', 'child specialist', 'बच्चों'], value: 'Pediatrician' },
  { keys: ['orthoped', 'orthopaed', 'bone', 'हड्डी'], value: 'Orthopedic surgeon' },
  { keys: ['neurolog', 'brain', 'न्यूरो', 'दिमाग'], value: 'Neurologist' },
  { keys: ['ophthalmolog', 'eye', 'आंख', 'आँख'], value: 'Ophthalmologist' },
  { keys: ['ent', 'ear nose', 'कान'], value: 'ENT specialist' },
  { keys: ['general physician', 'physician', 'general doctor', 'सामान्य'], value: 'General Physician' },
];

const TEST_MAP: { keys: string[]; value: string }[] = [
  { keys: ['cbc', 'complete blood count'], value: 'Complete Blood Count' },
  { keys: ['blood sugar', 'sugar test', 'glucose', 'diabetes', 'शुगर'], value: 'Blood Sugar' },
  { keys: ['hba1c'], value: 'HbA1c' },
  { keys: ['lipid', 'cholesterol', 'कोलेस्ट्रॉल'], value: 'Lipid Profile' },
  { keys: ['thyroid', 'tsh', 'थायरॉइड'], value: 'Thyroid Profile' },
  { keys: ['liver', 'lft'], value: 'Liver Function Test' },
  { keys: ['kidney', 'kft', 'creatinine'], value: 'Kidney Function Test' },
  { keys: ['vitamin', 'b12', 'd3'], value: 'Vitamin Panel' },
  { keys: ['urine'], value: 'Urine Test' },
  { keys: ['blood test', 'blood', 'खून की जांच'], value: 'Blood Test' },
];

const COMPONENT_MAP: { keys: string[]; value: BloodComponent }[] = [
  { keys: ['platelet', 'platelets', 'प्लेटलेट'], value: 'PLATELETS' },
  { keys: ['plasma', 'प्लाज्मा'], value: 'PLASMA' },
  { keys: ['red cell', 'rbc', 'packed red'], value: 'PACKED_RED_CELLS' },
  { keys: ['cryo'], value: 'CRYOPRECIPITATE' },
  { keys: ['whole blood'], value: 'WHOLE_BLOOD' },
];

const has = (text: string, keys: string[]): boolean => keys.some((k) => text.includes(k));

export function detectBloodGroup(text: string): BloodGroup | undefined {
  for (const { re, group } of BLOOD_GROUP_PATTERNS) {
    if (re.test(text)) return group;
  }
  // Devanagari form
  if (HI_POSITIVE.test(text) || HI_NEGATIVE.test(text)) {
    for (const { letter, re } of HI_GROUP_WORDS) {
      if (re.test(text)) {
        const suffix = HI_POSITIVE.test(text) ? '+' : '-';
        return `${letter.toUpperCase()}${suffix}` as BloodGroup;
      }
    }
  }
  return undefined;
}

function detectComponent(text: string): BloodComponent | undefined {
  for (const { keys, value } of COMPONENT_MAP) if (has(text, keys)) return value;
  return undefined;
}

function detectSpeciality(text: string): string | undefined {
  for (const { keys, value } of SPECIALITY_MAP) if (has(text, keys)) return value;
  return undefined;
}

function detectTest(text: string): string | undefined {
  for (const { keys, value } of TEST_MAP) if (has(text, keys)) return value;
  return undefined;
}

function pickRoute(text: string): RouteRule | undefined {
  for (const rule of VOICE_ROUTES) {
    if (has(text, rule.keys)) return rule;
  }
  return undefined;
}

function stripFiller(text: string): string {
  return text
    .replace(/[?!.।,]/g, ' ')
    .replace(/\b(please|kripya|कृपया|meri|mera|मेरी|मेरा|my)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Parse a transcribed (or typed) command into a concrete intent. Deterministic
 * and side-effect free so it can be unit-tested and reasoned about.
 */
export function parseVoiceIntent(input: string): VoiceIntent {
  const raw = input.trim();
  const text = raw.toLowerCase();
  const bloodGroup = detectBloodGroup(text);
  const component = detectComponent(text);
  const speciality = detectSpeciality(text);
  const test = detectTest(text);
  const route = pickRoute(text);
  const wantsSearch = has(text, SEARCH_VERBS);
  const wantsPrice = has(text, PRICE_WORDS);

  // 1. Emergency actions — a call/trigger verb paired with an emergency noun.
  if (
    (has(text, CALL_VERBS) && has(text, EMERGENCY_WORDS)) ||
    /\bsos\b/.test(text) ||
    /(ambulance|एम्बुलेंस)/.test(text) && has(text, CALL_VERBS)
  ) {
    return { kind: 'emergency', raw };
  }

  // 2. Medicine / prescription explanation.
  if ((has(text, MEDICINE_WORDS) || wantsExplainWithNoun(text)) && has(text, EXPLAIN_VERBS)) {
    const medicine = stripFiller(
      raw.replace(/\b(explain|samjhao|samjha|understand|uses of|side effects|kya hai|what is)\b/gi, ' '),
    );
    return { kind: 'explain_medicine', raw, medicine: medicine || undefined };
  }

  // 3. Diagnostics — a test keyword or an explicit price/lab lookup.
  if (test && (wantsPrice || wantsSearch || has(text, ['test', 'जांच', 'लैब', 'lab']))) {
    return { kind: 'diagnostic_search', raw, test, sort: wantsPrice ? 'price' : 'distance' };
  }
  if (test) {
    return { kind: 'diagnostic_search', raw, test, sort: wantsPrice ? 'price' : 'distance' };
  }
  if (has(text, ['diagnostic', 'diagnostics', 'lab', 'pathology', 'जांच', 'लैब']) && (wantsSearch || wantsPrice)) {
    return { kind: 'diagnostic_search', raw, test: undefined, sort: wantsPrice ? 'price' : 'distance' };
  }

  // 4. Blood availability.
  if (bloodGroup || (has(text, ['blood bank', 'bloodbank', 'blood', 'रक्त', 'खून']) && (wantsSearch || has(text, ['bank', 'बैंक'])))) {
    return { kind: 'blood_search', raw, bloodGroup, component };
  }

  // 5. Doctors.
  if (speciality || (has(text, ['doctor', 'डॉक्टर', 'डाक्टर']) && wantsSearch)) {
    return { kind: 'doctor_search', raw, speciality };
  }

  // 6. Hospitals & beds.
  if (has(text, ['hospital', 'bed', 'clinic', 'अस्पताल', 'बेड']) && wantsSearch) {
    return { kind: 'hospital_search', raw };
  }

  // 7. Plain navigation.
  if (route && !wantsSearch) {
    return { kind: 'navigate', raw, route: route.route, routeLabel: route.label };
  }
  if (route) {
    // A route noun with a search verb but nothing else to search on.
    return { kind: 'navigate', raw, route: route.route, routeLabel: route.label };
  }

  // 8. Fallback — hand the utterance to MEDASTER AI (which has real safety rails).
  return { kind: 'ai_chat', raw };
}

function wantsExplainWithNoun(text: string): boolean {
  return /(report|prescription|पर्चा|रिपोर्ट|दवा)/.test(text);
}
