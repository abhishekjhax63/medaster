import type { Metadata } from 'next';
import { Badge, Card, SectionHeading } from '@medaster/design-system';
import { Reveal } from '@/components/site/Reveal';
import { ButtonLink } from '@/components/site/ButtonLink';
import { DnaBackdrop } from '@/components/three/DnaBackdrop';
import { MotionItem, MotionReveal, MotionStagger, WordReveal } from '@/components/site/Motion';

export const metadata: Metadata = {
  title: 'Technology',
  description: 'The MEDASTER architecture: AI intelligence, live location, emergency notifications, computer vision and healthcare data integration — each behind a replaceable adapter.',
};

const PILLARS = [
  {
    t: 'AI intelligence',
    d: 'A provider-independent assistant (OpenAI, Gemini or a built-in mock) explains medical topics, prescriptions and medicines in plain language. A safety layer detects red-flag symptoms, escalates them to emergency guidance, and blocks diagnosis or prescribing. Swapping providers is configuration, not a rewrite.',
    points: ['Provider adapter: openai | gemini | mock', 'Red-flag escalations and disclaimers', 'Structured prescription extraction with per-row confidence'],
  },
  {
    t: 'Live location',
    d: 'Geocoding, reverse geocoding and routing run behind a location adapter so the provider can change without touching feature code. Distance is computed from real coordinates, and every radius filter is honest about what it measured.',
    points: ['Provider adapter: geoapify | google | none', 'Distance-ranked, radius-filtered results', 'Reverse geocoding for readable alert addresses'],
  },
  {
    t: 'Emergency notifications',
    d: 'Alert delivery is designed around honesty. Every message moves through PENDING → SENT → DELIVERED only on provider confirmation, with retries, per-contact delivery logs and duplicate-alert suppression. Credentials never reach the browser.',
    points: ['Gateway adapters: twilio | msg91 | fast2sms | console', 'Retry handling with delivery status', 'Simulated, never "sent", when no gateway is configured'],
  },
  {
    t: 'Computer vision (integration-ready)',
    d: 'Hospital bed occupancy can be inferred from authorised camera feeds by a separately deployed vision service. Detections carry a confidence score, must clear a threshold, and are queued for staff verification before they are trusted. Camera stream URLs are encrypted and never returned to clients.',
    points: ['Ingest endpoint with confidence validation', 'Human-in-the-loop staff verification', 'No facial recognition'],
  },
  {
    t: 'Healthcare data integration',
    d: 'Hospitals can push authoritative bed and admission updates over signed HIS/ADT webhooks, or use manual updates. Every bed state carries its source (HIS, CCTV, manual, demo) and a last-updated timestamp.',
    points: ['HMAC-signed webhook ingest', 'Source + timestamp on every record', 'Integration health monitoring'],
  },
  {
    t: 'Real-time streaming',
    d: 'Verified bed and emergency updates stream to connected clients over server-sent events with heartbeats, so dashboards update without polling or a refresh.',
    points: ['Server-sent events with heartbeat', 'Event hub for bed, emergency and request updates', 'No polling loops'],
  },
];

const STACK = [
  { k: 'Web', v: 'Next.js + TypeScript + Tailwind' },
  { k: 'Mobile', v: 'React Native (Expo Router)' },
  { k: 'API', v: 'Node.js + Express, modular by domain' },
  { k: 'Database', v: 'PostgreSQL + PostGIS (SQLite for local dev)' },
  { k: 'Jobs', v: 'Redis + BullMQ with in-process fallback' },
  { k: 'Realtime', v: 'Server-sent events' },
  { k: 'Security', v: 'AES-256-GCM at rest, RBAC, audit logs' },
  { k: 'Shared', v: 'Typed API client, validation and types' },
];

export default function TechnologyPage() {
  return (
    <>
      <Reveal>
        <section className="relative overflow-hidden bg-meda-hero py-20 text-meda-ink">
          <DnaBackdrop theme="light" opacity={0.7} />
          <div className="meda-container relative max-w-3xl">
            <MotionReveal>
              <Badge tone="accent" className="mb-5">
                Technology
              </Badge>
            </MotionReveal>
            <h1 className="font-display text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">
              <WordReveal text="Modular by design, honest by default" highlight={[3]} />
            </h1>
            <MotionReveal delay={120}>
              <p className="mt-6 text-lg leading-relaxed text-meda-ink-secondary">
                Every external capability in MEDASTER sits behind a replaceable adapter. When a provider is
                configured, the feature works. When it is not, the platform says so plainly.
              </p>
            </MotionReveal>
          </div>
        </section>
      </Reveal>

      <Reveal delay={100}>
        <section className="bg-white py-20">
          <MotionStagger className="meda-container grid gap-6 md:grid-cols-2">
            {PILLARS.map((p) => (
              <MotionItem key={p.t} className="h-full">
                <Card className="h-full transition duration-300 ease-premium hover:-translate-y-1 hover:shadow-lifted">
                  <h2 className="text-lg font-semibold text-meda-ink">{p.t}</h2>
                  <p className="mt-3 text-sm leading-relaxed text-meda-ink-secondary">{p.d}</p>
                  <ul className="mt-5 space-y-2">
                    {p.points.map((point) => (
                      <li key={point} className="flex items-start gap-2 text-sm text-meda-ink-secondary">
                        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-meda-green-soft text-meda-green-deep">
                          <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none">
                            <path d="m5 13 4 4L19 7" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                          </svg>
                        </span>
                        {point}
                      </li>
                    ))}
                  </ul>
                </Card>
              </MotionItem>
            ))}
          </MotionStagger>
        </section>
      </Reveal>

      <Reveal delay={120}>
        <section className="bg-meda-surface py-20">
          <div className="meda-container">
            <MotionReveal>
              <SectionHeading eyebrow="Stack" title={<WordReveal text="What MEDASTER is built with" />} />
            </MotionReveal>
            <dl className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {STACK.map((s) => (
                <div key={s.k} className="rounded-2xl border border-meda-ink/8 bg-white p-5 transition duration-300 ease-premium hover:-translate-y-1 hover:shadow-lifted">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-meda-ink-muted">{s.k}</dt>
                  <dd className="mt-2 text-sm font-medium text-meda-ink">{s.v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      </Reveal>

      <Reveal delay={140}>
        <section className="bg-meda-mesh py-20 text-meda-ink">
          <div className="meda-container flex flex-col items-center gap-6 text-center">
            <MotionReveal>
              <h2 className="max-w-2xl font-display text-3xl font-bold leading-tight sm:text-4xl">
                <WordReveal text="See the technology in the product" />
              </h2>
            </MotionReveal>
            <p className="max-w-xl text-base text-meda-ink-muted">
              Explore the four capabilities that sit on top of this architecture.
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <ButtonLink href="/features" size="lg" variant="primary">
                Explore capabilities
              </ButtonLink>
              <ButtonLink href="/contact" size="lg" variant="outline">
                Talk to us
              </ButtonLink>
            </div>
          </div>
        </section>
      </Reveal>
    </>
  );
}
