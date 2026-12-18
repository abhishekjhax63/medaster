'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { AlertLanguage } from '@medaster/shared-types';
import { cn } from '@medaster/design-system';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useGeolocation } from '@/lib/geo';
import { parseVoiceIntent, type VoiceIntent, type VoiceIntentKind } from '@/lib/voiceIntents';

/* ------------------------------------------------------------------ */
/* Speech API (minimal, dependency-free typings)                       */
/* ------------------------------------------------------------------ */

interface SpeechAlternative {
  transcript: string;
}
interface SpeechResult {
  readonly length: number;
  isFinal: boolean;
  [index: number]: SpeechAlternative;
}
interface SpeechResultList {
  readonly length: number;
  [index: number]: SpeechResult;
}
interface SpeechResultEvent extends Event {
  resultIndex: number;
  results: SpeechResultList;
}
interface SpeechErrorEvent extends Event {
  error: string;
}
interface SpeechRecognitionLike extends EventTarget {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: SpeechResultEvent) => void) | null;
  onerror: ((event: SpeechErrorEvent) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
}
type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/* ------------------------------------------------------------------ */
/* Languages, copy and example commands                                */
/* ------------------------------------------------------------------ */

interface VoiceLanguage {
  code: AlertLanguage;
  label: string;
  bcp47: string;
}

export const VOICE_LANGUAGES: VoiceLanguage[] = [
  { code: 'en', label: 'English', bcp47: 'en-IN' },
  { code: 'hi', label: 'हिन्दी', bcp47: 'hi-IN' },
  { code: 'bn', label: 'বাংলা', bcp47: 'bn-IN' },
  { code: 'mr', label: 'मराठी', bcp47: 'mr-IN' },
  { code: 'ta', label: 'தமிழ்', bcp47: 'ta-IN' },
  { code: 'te', label: 'తెలుగు', bcp47: 'te-IN' },
  { code: 'kn', label: 'ಕನ್ನಡ', bcp47: 'kn-IN' },
];

const bcp47For = (code: AlertLanguage): string =>
  VOICE_LANGUAGES.find((l) => l.code === code)?.bcp47 ?? 'en-IN';

interface Copy {
  title: string;
  subtitle: string;
  listening: string;
  thinking: string;
  speaking: string;
  idle: string;
  placeholder: string;
  send: string;
  examples: string;
  unsupported: string;
  noSpeech: string;
  mic: string;
  close: string;
}

const STRINGS: Record<string, Copy> = {
  en: {
    title: 'MEDASTER Assistant',
    subtitle: 'Speak or type — connected to real services',
    listening: 'Listening…',
    thinking: 'Working on it…',
    speaking: 'Speaking…',
    idle: 'Tap the orb and ask',
    placeholder: 'e.g. O negative blood bank search karo',
    send: 'Send',
    examples: 'Try saying',
    unsupported: 'Voice input is not supported in this browser — you can type instead.',
    noSpeech: 'I did not catch that. Please try again.',
    mic: 'Start voice input',
    close: 'Close assistant',
  },
  hi: {
    title: 'MEDASTER सहायक',
    subtitle: 'बोलें या लिखें — असली सेवाओं से जुड़ा',
    listening: 'सुन रहा हूँ…',
    thinking: 'काम कर रहा हूँ…',
    speaking: 'बोल रहा हूँ…',
    idle: 'गोला दबाएँ और पूछें',
    placeholder: 'जैसे: ओ नेगेटिव ब्लड बैंक खोजो',
    send: 'भेजें',
    examples: 'यह कहकर देखें',
    unsupported: 'इस ब्राउज़र में आवाज़ समर्थित नहीं है — आप टाइप कर सकते हैं।',
    noSpeech: 'समझ नहीं आया, कृपया फिर बोलें।',
    mic: 'बोलना शुरू करें',
    close: 'सहायक बंद करें',
  },
};

const EXAMPLES = [
  'Mere aas-paas hospital dikhao.',
  'Sabse kam price mein blood test kahan hoga?',
  'O negative blood bank search karo.',
  'Nearby cardiologist dikhao.',
  'Emergency contact ko call karo.',
  'Mera blood group kya hai?',
];

/* ------------------------------------------------------------------ */
/* Outcomes                                                            */
/* ------------------------------------------------------------------ */

interface VoiceAction {
  label: string;
  href?: string;
  onClick?: () => void;
  tone?: 'primary' | 'danger' | 'link';
}

interface VoiceOutcome {
  kind: VoiceIntentKind;
  title: string;
  spoken: string;
  lines: string[];
  notice?: string;
  tone: 'info' | 'success' | 'warning' | 'danger';
  actions: VoiceAction[];
  link?: { label: string; href: string };
}

const TONE_CLASS: Record<VoiceOutcome['tone'], string> = {
  info: 'bg-meda-primary-soft text-meda-green-deep',
  success: 'bg-emerald-50 text-emerald-700',
  warning: 'bg-amber-50 text-amber-800',
  danger: 'bg-red-50 text-red-700',
};

const KIND_LABEL: Record<VoiceIntentKind, string> = {
  emergency: 'Emergency',
  blood_search: 'Blood availability',
  hospital_search: 'Hospitals & beds',
  doctor_search: 'Doctors',
  diagnostic_search: 'Diagnostics',
  navigate: 'Navigation',
  explain_medicine: 'Medicine information',
  ai_chat: 'MEDASTER AI',
};

const km = (meters: number | null | undefined): string =>
  typeof meters === 'number' ? ` · ${(meters / 1000).toFixed(1)} km` : '';

/* ------------------------------------------------------------------ */
/* Component                                                           */
/* ------------------------------------------------------------------ */

export function VoiceAssistant() {
  const router = useRouter();
  const { profile } = useAuth();
  const geo = useGeolocation();

  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<'idle' | 'listening' | 'thinking' | 'speaking'>('idle');
  const [lang, setLang] = useState<AlertLanguage>('en');
  const [heard, setHeard] = useState('');
  const [input, setInput] = useState('');
  const [outcome, setOutcome] = useState<VoiceOutcome | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [supported, setSupported] = useState(true);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const finalRef = useRef('');

  const copy = STRINGS[lang] ?? STRINGS.en;
  const city = profile?.address?.city ?? undefined;

  useEffect(() => {
    setSupported(getRecognitionCtor() !== null);
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, [lang]);

  const speak = useCallback(
    (text: string) => {
      const clean = text.replace(/\s+/g, ' ').trim();
      if (!clean || typeof window === 'undefined' || !('speechSynthesis' in window)) {
        setStatus('idle');
        return;
      }
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(clean.slice(0, 420));
      utterance.lang = bcp47For(lang);
      utterance.rate = 1;
      utterance.onstart = () => setStatus('speaking');
      utterance.onend = () => setStatus('idle');
      utterance.onerror = () => setStatus('idle');
      window.speechSynthesis.speak(utterance);
    },
    [lang],
  );

  const stopAll = useCallback(() => {
    recognitionRef.current?.abort();
    recognitionRef.current = null;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setStatus('idle');
  }, []);

  useEffect(() => () => stopAll(), [stopAll]);

  const ensureLocation = useCallback(async () => {
    if (geo.coords) return geo.coords;
    return geo.request();
  }, [geo]);

  /* ----- intent execution (every branch calls a real endpoint) ----- */

  const triggerSos = useCallback(async () => {
    setStatus('thinking');
    setError(null);
    try {
      const location = await ensureLocation();
      const result = await api.triggerEmergency({
        triggerType: 'MANUAL_SOS',
        ...(location ? { location } : {}),
      });
      const targeted = result.contactsTargeted;
      const next: VoiceOutcome = {
        kind: 'emergency',
        title: 'Emergency SOS sent',
        spoken: result.demoMode
          ? `Emergency alert prepared for ${targeted} contact(s). This is demo mode, so no real message was delivered.`
          : `Emergency alert dispatched to ${targeted} contact(s).`,
        lines: result.event?.resolvedAddress ? [`Location: ${result.event.resolvedAddress}`] : [],
        notice: result.demoMode
          ? 'Demo mode — no real SMS/push was transmitted. Configure a provider to enable real dispatch.'
          : `Dispatch started: ${result.dispatchStarted ? 'yes' : 'not confirmed'}.`,
        tone: 'danger',
        actions: [{ label: 'Open SOS console', href: '/dashboard/emergency', tone: 'primary' }],
      };
      setOutcome(next);
      speak(next.spoken);
    } catch (err) {
      const message = errorMessage(err);
      setError(message);
      setStatus('idle');
    }
  }, [ensureLocation, speak]);

  const runIntent = useCallback(
    async (intent: VoiceIntent): Promise<VoiceOutcome> => {
      switch (intent.kind) {
        case 'navigate': {
          if (intent.route) router.push(intent.route);
          return {
            kind: 'navigate',
            title: intent.routeLabel ?? 'Navigation',
            spoken: `Opening ${intent.routeLabel ?? 'the page'}.`,
            lines: [],
            tone: 'info',
            actions: intent.route
              ? [{ label: `Open ${intent.routeLabel ?? 'page'}`, href: intent.route, tone: 'primary' }]
              : [],
          };
        }

        case 'blood_search': {
          if (!intent.bloodGroup) {
            return {
              kind: 'blood_search',
              title: 'Which blood group?',
              spoken: 'Please tell me the blood group, for example O negative or B positive.',
              lines: [],
              tone: 'info',
              actions: [{ label: 'Open Blood Bridge', href: '/dashboard/bloodbank', tone: 'primary' }],
            };
          }
          const location = await ensureLocation();
          const res = await api.searchBlood({
            bloodGroup: intent.bloodGroup,
            ...(intent.component ? { component: intent.component } : {}),
            ...(location ? { location } : {}),
            ...(city ? { city } : {}),
            radiusKm: 25,
            pageSize: 6,
          });
          const lines = res.items.map(
            (i) =>
              `${i.facilityName} — ${i.bloodGroup} · ${i.unitsAvailable} unit(s) · ${i.stockStatus}${km(
                i.distanceMeters,
              )}${i.verificationStatus !== 'VERIFIED' ? ' · not verified' : ''}`,
          );
          return {
            kind: 'blood_search',
            title: `${intent.bloodGroup} availability`,
            spoken:
              res.items.length > 0
                ? `Found ${res.items.length} result(s) for ${intent.bloodGroup}. Stock is not verified — please call before travelling.`
                : `No reported ${intent.bloodGroup} stock was found nearby right now.`,
            lines,
            notice: res.notice,
            tone: res.items.length > 0 ? 'success' : 'warning',
            actions: [{ label: 'Open Blood Bridge', href: '/dashboard/bloodbank', tone: 'primary' }],
          };
        }

        case 'hospital_search': {
          const location = await ensureLocation();
          const res = await api.searchHospitals({
            ...(location ? { location } : {}),
            ...(city ? { city } : {}),
            radiusKm: 10,
            pageSize: 5,
          });
          const anyLive = res.items.some((h) => h.liveConnected);
          const lines = res.items.map(
            (h) =>
              `${h.name} — ${
                h.liveConnected ? `${h.totalAvailable} bed(s) reported` : 'bed availability not verified'
              }${km(h.distanceMeters)}`,
          );
          return {
            kind: 'hospital_search',
            title: 'Hospitals near you',
            spoken:
              res.items.length > 0
                ? `Found ${res.items.length} hospital(s).${
                    anyLive ? '' : ' Bed availability is not verified with these hospitals yet.'
                  }`
                : 'No hospitals were found for this area.',
            lines,
            notice: anyLive
              ? 'Live bed counts come only from hospitals with a connected feed.'
              : 'Bed availability is not verified — please confirm with the hospital directly.',
            tone: res.items.length > 0 ? 'info' : 'warning',
            actions: [{ label: 'Open Hospitals & beds', href: '/dashboard/hospitals', tone: 'primary' }],
          };
        }

        case 'doctor_search': {
          const location = await ensureLocation();
          const res = await api.searchDoctors({
            ...(location ? { lat: location.lat, lng: location.lng } : {}),
            ...(city ? { city } : {}),
            ...(intent.speciality ? { speciality: intent.speciality } : { query: intent.raw }),
            radiusKm: 15,
            pageSize: 5,
          });
          const lines = res.items.map(
            (d) =>
              `${d.fullName}${d.specialities.length ? ` — ${d.specialities.join(', ')}` : ''}${
                d.consultationFee ? ` · ₹${d.consultationFee}` : ''
              }${km(d.distanceMeters)}${d.verificationStatus !== 'VERIFIED' ? ' · registration not verified' : ''}`,
          );
          return {
            kind: 'doctor_search',
            title: intent.speciality ? `${intent.speciality}s near you` : 'Doctors near you',
            spoken:
              res.items.length > 0
                ? `Found ${res.items.length} doctor(s). Listings come from public data — please confirm qualifications with the clinic.`
                : 'No doctors matched that search.',
            lines,
            notice: res.notice,
            tone: res.items.length > 0 ? 'info' : 'warning',
            actions: [{ label: 'Open Doctor Near You', href: '/dashboard/doctors', tone: 'primary' }],
          };
        }

        case 'diagnostic_search': {
          const location = await ensureLocation();
          const res = await api.searchDiagnostics({
            ...(location ? { lat: location.lat, lng: location.lng } : {}),
            ...(city ? { city } : {}),
            ...(intent.test ? { test: intent.test } : {}),
            sort: intent.sort ?? 'price',
            radiusKm: 25,
            pageSize: 6,
          });
          const priceLines = res.prices
            .slice(0, 6)
            .map(
              (p) =>
                `${p.labName} — ${p.amount !== null ? `₹${p.amount}` : 'price not available'}${
                  p.price?.verificationStatus === 'VERIFIED'
                    ? ' (verified)'
                    : p.price
                      ? ' (unverified)'
                      : ''
                }${p.homeCollectionAvailable ? ' · home collection' : ''}`,
            );
          const labLines = res.labs
            .slice(0, 6)
            .map(
              (l) =>
                `${l.name} — ${l.testCount} test(s)${
                  l.cheapestVerifiedPrice !== null ? ` · from ₹${l.cheapestVerifiedPrice} (verified)` : ''
                }${km(l.distanceMeters)}`,
            );
          const lines = priceLines.length > 0 ? priceLines : labLines;
          const cheapest = res.prices
            .map((p) => p.amount)
            .filter((a): a is number => typeof a === 'number')
            .sort((a, b) => a - b)[0];
          return {
            kind: 'diagnostic_search',
            title: intent.test ? `${intent.test} — prices` : 'Diagnostic labs near you',
            spoken:
              lines.length > 0
                ? `Found ${lines.length} option(s)${
                    typeof cheapest === 'number' ? `. Lowest listed price is ${cheapest} rupees` : ''
                  }. Prices are shown only when a source exists — verify with the lab.`
                : 'No labs matched that search.',
            lines,
            notice: res.notice,
            tone: lines.length > 0 ? 'success' : 'warning',
            actions: [{ label: 'Open Diagnostics', href: '/dashboard/diagnostics', tone: 'primary' }],
          };
        }

        case 'explain_medicine': {
          const info = await api.explainMedicine({ query: intent.medicine ?? intent.raw });
          const lines: string[] = [];
          if (info.commonUse) lines.push(`Generally used for: ${info.commonUse}`);
          if (info.commonSideEffects.length) lines.push(`Common side effects: ${info.commonSideEffects.join(', ')}`);
          if (info.precautions.length) lines.push(`Precautions: ${info.precautions.join(', ')}`);
          return {
            kind: 'explain_medicine',
            title: info.genericName ? `${info.genericName}` : intent.medicine ?? 'Medicine information',
            spoken: info.commonUse
              ? `${info.genericName ?? 'This medicine'} is generally used for ${info.commonUse}. This is general information, not medical advice.`
              : 'I could not find reliable general information for that medicine.',
            lines,
            notice: info.uncertain
              ? 'This information is uncertain — always confirm with a pharmacist or doctor.'
              : 'Source: general medicine reference. Not a prescription or diagnosis.',
            tone: info.uncertain ? 'warning' : 'info',
            actions: [{ label: 'Ask MEDASTER AI', href: '/dashboard/ai', tone: 'primary' }],
          };
        }

        case 'emergency': {
          const profileData = await api.getEmergencyProfile();
          const contacts = profileData?.contacts ?? [];
          const lines = contacts
            .slice()
            .sort((a, b) => a.priority - b.priority)
            .map((c) => `${c.name} — ${c.phone}${c.relationship ? ` (${c.relationship})` : ''}`);
          const actions: VoiceAction[] = contacts.slice(0, 2).map((c) => ({
            label: `Call ${c.name}`,
            href: `tel:${c.phone}`,
            tone: 'link' as const,
          }));
          actions.push({ label: 'Trigger emergency SOS', onClick: () => void triggerSos(), tone: 'danger' });
          return {
            kind: 'emergency',
            title: 'Emergency',
            spoken:
              contacts.length > 0
                ? `You have ${contacts.length} emergency contact(s). Tap call on a contact, or confirm to trigger SOS.`
                : 'No emergency contacts are saved yet. Please set them up in the Emergency page.',
            lines,
            notice:
              'SOS is not sent until you confirm. Demo mode never contacts real numbers.',
            tone: 'danger',
            actions,
          };
        }

        case 'ai_chat':
        default: {
          const res = await api.sendMessage({ content: intent.raw });
          const msg = res.assistantMessage;
          const urgency = msg.safety?.urgency ?? 'NONE';
          return {
            kind: 'ai_chat',
            title: 'MEDASTER AI',
            spoken: msg.content,
            lines: [msg.content],
            notice: msg.safety?.disclaimer,
            tone: urgency === 'URGENT' ? 'danger' : urgency === 'SOON' ? 'warning' : 'info',
            actions: [{ label: 'Open full chat', href: '/dashboard/ai', tone: 'primary' }],
          };
        }
      }
    },
    [city, ensureLocation, router, triggerSos],
  );

  const submit = useCallback(
    async (text: string) => {
      const clean = text.trim();
      if (!clean) return;
      stopAll();
      setInput('');
      setError(null);
      setOutcome(null);
      setStatus('thinking');
      const intent = parseVoiceIntent(clean);
      try {
        const result = await runIntent(intent);
        setOutcome(result);
        speak(result.spoken);
      } catch (err) {
        setError(errorMessage(err));
        setStatus('idle');
      }
    },
    [runIntent, speak, stopAll],
  );

  /* ----- speech recognition ----- */

  const startListening = useCallback(() => {
    const Ctor = getRecognitionCtor();
    if (!Ctor) {
      setSupported(false);
      return;
    }
    stopAll();
    setError(null);
    finalRef.current = '';
    setHeard('');

    const recognition = new Ctor();
    recognition.lang = bcp47For(lang);
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => setStatus('listening');
    recognition.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const transcript = result[0]?.transcript ?? '';
        if (result.isFinal) finalRef.current += transcript;
        else interim += transcript;
      }
      setHeard(`${finalRef.current}${interim}`.trim());
    };
    recognition.onerror = (event) => {
      if (event.error === 'no-speech') setError((STRINGS[lang] ?? STRINGS.en).noSpeech);
      else if (event.error !== 'aborted') setError('Voice input failed. Please try again or type your command.');
      setStatus('idle');
    };
    recognition.onend = () => {
      recognitionRef.current = null;
      const captured = `${finalRef.current}`.trim();
      if (captured) void submit(captured);
      else setStatus('idle');
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      setStatus('idle');
    }
  }, [lang, stopAll, submit]);

  const toggleMic = useCallback(() => {
    if (status === 'listening') {
      stopAll();
      return;
    }
    startListening();
  }, [status, stopAll, startListening]);

  const statusText =
    status === 'listening'
      ? copy.listening
      : status === 'thinking'
        ? copy.thinking
        : status === 'speaking'
          ? copy.speaking
          : copy.idle;

  return (
    <>
      {/* Floating orb trigger */}
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          if (open) stopAll();
        }}
        aria-label={open ? copy.close : copy.title}
        aria-expanded={open}
        className="fixed bottom-5 right-5 z-50 flex h-16 w-16 items-center justify-center rounded-full shadow-float transition-transform duration-300 ease-premium hover:scale-105 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-meda-primary/40"
      >
        <span
          aria-hidden
          className="absolute inset-0 rounded-full bg-gradient-to-br from-meda-accent via-meda-primary to-meda-primary-dark"
        />
        {(status === 'listening' || status === 'speaking') && (
          <span aria-hidden className="absolute inset-0 animate-pulse-ring rounded-full bg-meda-primary/40" />
        )}
        <span
          aria-hidden
          className="relative flex h-11 w-11 items-center justify-center rounded-full bg-white/25 backdrop-blur-md ring-1 ring-white/50"
        >
          <svg viewBox="0 0 24 24" className="h-6 w-6 text-white" fill="none" stroke="currentColor" strokeWidth="1.9">
            <path
              d="M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3ZM5 11a7 7 0 0 0 14 0M12 18v3"
              strokeLinecap="round"
            />
          </svg>
        </span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={copy.title}
          className="fixed bottom-24 right-5 z-50 flex w-[380px] max-w-[calc(100vw-2.5rem)] flex-col overflow-hidden rounded-4xl border border-meda-ink/10 bg-white/85 shadow-float backdrop-blur-2xl"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-3 border-b border-meda-ink/8 px-4 py-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-meda-ink">{copy.title}</p>
              <p className="truncate text-[11px] text-meda-ink-muted">{copy.subtitle}</p>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={lang}
                onChange={(e) => setLang(e.target.value as AlertLanguage)}
                aria-label="Assistant language"
                className="rounded-full border border-meda-ink/12 bg-white/70 px-3 py-1.5 text-xs font-medium text-meda-ink-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-meda-primary/40"
              >
                {VOICE_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                aria-label={copy.close}
                onClick={() => {
                  setOpen(false);
                  stopAll();
                }}
                className="flex h-8 w-8 items-center justify-center rounded-full text-meda-ink-muted transition hover:bg-meda-ink/5 hover:text-meda-ink"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
                </svg>
              </button>
            </div>
          </div>

          {/* Orb + status */}
          <div className="flex flex-col items-center gap-3 px-4 pt-5">
            <Orb status={status} />
            <p aria-live="polite" className="text-sm font-medium text-meda-ink">
              {statusText}
            </p>
            {heard && <p className="max-w-full truncate text-xs text-meda-ink-muted">“{heard}”</p>}
          </div>

          {!supported && (
            <p className="mx-4 mt-3 rounded-2xl bg-amber-50 px-4 py-2.5 text-xs text-amber-800">{copy.unsupported}</p>
          )}

          {error && (
            <p className="mx-4 mt-3 rounded-2xl bg-red-50 px-4 py-2.5 text-xs text-red-700">{error}</p>
          )}

          {/* Outcome */}
          {outcome && (
            <div className="mx-4 mt-4 rounded-3xl border border-meda-ink/8 bg-meda-surface/80 p-4">
              <div className="flex items-center gap-2">
                <span className={cn('rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide', TONE_CLASS[outcome.tone])}>
                  {KIND_LABEL[outcome.kind]}
                </span>
              </div>
              <p className="mt-2 text-sm font-semibold text-meda-ink">{outcome.title}</p>
              {outcome.lines.length > 0 && (
                <ul className="mt-2 space-y-1.5">
                  {outcome.lines.map((line, i) => (
                    <li key={i} className="flex gap-2 text-xs leading-relaxed text-meda-ink-secondary">
                      <span aria-hidden className="text-meda-primary">
                        •
                      </span>
                      <span className="min-w-0 break-words">{line}</span>
                    </li>
                  ))}
                </ul>
              )}
              {outcome.notice && (
                <p className="mt-3 rounded-2xl bg-meda-primary-soft px-3 py-2 text-[11px] leading-relaxed text-meda-green-deep">
                  {outcome.notice}
                </p>
              )}
              {outcome.actions.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {outcome.actions.map((action, i) =>
                    action.href ? (
                      <Link
                        key={i}
                        href={action.href}
                        className={cn(
                          'rounded-full px-3.5 py-2 text-xs font-semibold transition',
                          action.tone === 'danger'
                            ? 'bg-red-600 text-white hover:bg-red-700'
                            : action.tone === 'link'
                              ? 'border border-meda-ink/12 text-meda-ink-secondary hover:border-meda-primary'
                              : 'bg-meda-primary text-white hover:bg-meda-primary-dark',
                        )}
                      >
                        {action.label}
                      </Link>
                    ) : (
                      <button
                        key={i}
                        type="button"
                        onClick={action.onClick}
                        className={cn(
                          'rounded-full px-3.5 py-2 text-xs font-semibold transition',
                          action.tone === 'danger'
                            ? 'bg-red-600 text-white hover:bg-red-700'
                            : 'bg-meda-primary text-white hover:bg-meda-primary-dark',
                        )}
                      >
                        {action.label}
                      </button>
                    ),
                  )}
                </div>
              )}
            </div>
          )}

          {/* Examples */}
          {!outcome && status === 'idle' && (
            <div className="mx-4 mt-4">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-meda-ink-muted">{copy.examples}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {EXAMPLES.map((example) => (
                  <button
                    key={example}
                    type="button"
                    onClick={() => void submit(example)}
                    className="rounded-full border border-meda-ink/12 px-3 py-1.5 text-left text-[11px] text-meda-ink-secondary transition hover:border-meda-primary hover:text-meda-green-deep"
                  >
                    {example}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Input row */}
          <div className="mt-4 flex items-center gap-2 border-t border-meda-ink/8 p-3">
            <button
              type="button"
              onClick={toggleMic}
              aria-label={copy.mic}
              aria-pressed={status === 'listening'}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-meda-ink/12 text-meda-ink-secondary transition hover:border-meda-primary hover:text-meda-green-deep disabled:opacity-40"
              disabled={!supported}
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.9">
                <path
                  d="M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3ZM5 11a7 7 0 0 0 14 0M12 18v3"
                  strokeLinecap="round"
                />
              </svg>
            </button>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void submit(input);
                }
              }}
              placeholder={copy.placeholder}
              className="min-w-0 flex-1 rounded-2xl border border-meda-ink/12 bg-white/70 px-4 py-2.5 text-sm text-meda-ink placeholder:text-meda-ink-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-meda-primary/40"
            />
            <button
              type="button"
              onClick={() => void submit(input)}
              disabled={!input.trim()}
              className="shrink-0 rounded-2xl bg-meda-primary px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-meda-primary-dark disabled:opacity-40"
            >
              {copy.send}
            </button>
          </div>
        </div>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Visuals                                                             */
/* ------------------------------------------------------------------ */

function Orb({ status }: { status: 'idle' | 'listening' | 'thinking' | 'speaking' }) {
  return (
    <span className="relative flex h-24 w-24 items-center justify-center">
      <span
        aria-hidden
        className="absolute inset-0 rounded-full bg-gradient-to-br from-meda-lavender/70 via-meda-primary-soft to-meda-accent/60 blur-[2px]"
      />
      {(status === 'listening' || status === 'speaking') && (
        <>
          <span aria-hidden className="absolute inset-0 animate-pulse-ring rounded-full bg-meda-primary/30" />
          <span
            aria-hidden
            className="absolute inset-0 animate-pulse-ring rounded-full bg-meda-accent/30"
            style={{ animationDelay: '600ms' }}
          />
        </>
      )}
      {status === 'thinking' && (
        <span aria-hidden className="absolute inset-0 animate-pulse-ring rounded-full bg-meda-lavender/50" />
      )}
      <span
        aria-hidden
        className={cn(
          'relative flex h-16 w-16 items-center justify-center rounded-full bg-white/70 shadow-soft ring-1 ring-white/70 backdrop-blur-md transition-transform duration-300 ease-premium',
          status === 'listening' && 'scale-105',
          status === 'thinking' && 'animate-float-slow',
        )}
      >
        {/* waveform / thinking dots */}
        <span className="flex h-6 items-end gap-1">
          {[0, 1, 2, 3, 4].map((i) => (
            <span
              key={i}
              className="w-1 rounded-full bg-gradient-to-t from-meda-primary to-meda-accent"
              style={{
                height: status === 'listening' || status === 'speaking' ? '100%' : '35%',
                animation:
                  status === 'thinking' || status === 'listening' || status === 'speaking'
                    ? `waveform 1s ease-in-out ${i * 120}ms infinite`
                    : undefined,
              }}
            />
          ))}
        </span>
      </span>
    </span>
  );
}
