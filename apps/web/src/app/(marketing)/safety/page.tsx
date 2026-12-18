import type { Metadata } from 'next';
import { Badge, Card, SectionHeading } from '@medaster/design-system';
import { Reveal } from '@/components/site/Reveal';
import { ButtonLink } from '@/components/site/ButtonLink';
import { DnaBackdrop } from '@/components/three/DnaBackdrop';
import { MotionItem, MotionReveal, MotionStagger, WordReveal } from '@/components/site/Motion';
import { EMERGENCY_DISCLAIMER } from '@medaster/shared-types';

export const metadata: Metadata = {
  title: 'Safety & privacy',
  description: 'How MEDASTER handles emergency delivery honesty, medical safety, data protection and access control.',
};

const PILLARS = [
  {
    t: 'Honest delivery status',
    d: 'An alert moves from PENDING to SENT only when the gateway accepts it, and to DELIVERED only when the provider confirms receipt. MEDASTER never reports a message as delivered on the basis of optimism. When no gateway is configured, the platform reports the alert as simulated and says so on screen.',
  },
  {
    t: 'Demo data can never be mistaken for real',
    d: 'Demo records carry an explicit flag and a DEMO label. Demo mode never dispatches to real phone numbers, and demo facilities are never blended into genuine results.',
  },
  {
    t: 'Medical safety, by design',
    d: 'MEDASTER AI is instructed never to diagnose a condition or prescribe a treatment. It explains, informs and always surfaces an emergency route when symptoms look urgent. Every medical response carries a disclaimer, and red-flag symptoms escalate immediately.',
  },
  {
    t: 'Inventory and bed freshness',
    d: 'Blood stock and bed states carry a timestamp and a source. Anything outside the freshness window stops being shown as live, and bed figures are always labelled HIS, CCTV, manual or demo.',
  },
  {
    t: 'Credentials stay encrypted',
    d: 'Third-party gateway credentials and CCTV stream URLs are encrypted at rest with AES-256-GCM. Stream URLs are never returned to clients — only a boolean confirming that one is configured.',
  },
  {
    t: 'Access control you can audit',
    d: 'Six roles with a server-enforced permission matrix. Sensitive actions are written to an audit log with the actor, the entity and the request context.',
  },
];

export default function SafetyPage() {
  return (
    <>
      <Reveal>
        <section className="relative overflow-hidden bg-meda-mesh py-20 text-meda-ink">
          <DnaBackdrop theme="light" opacity={0.7} />
          <div className="meda-container relative max-w-3xl">
            <MotionReveal>
              <Badge tone="accent" className="mb-5">
                Safety &amp; privacy
              </Badge>
            </MotionReveal>
            <h1 className="font-display text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">
              <WordReveal text="Trust is a feature, not a marketing line" highlight={[3]} />
            </h1>
            <MotionReveal delay={120}>
              <p className="mt-6 text-lg leading-relaxed text-meda-ink-secondary">
                These are the commitments MEDASTER actually implements in code — not aspirations on a slide.
              </p>
            </MotionReveal>
          </div>
        </section>
      </Reveal>

      <Reveal delay={100}>
        <section className="bg-white py-20">
          <div className="meda-container">
            <div className="rounded-3xl border border-amber-300 bg-amber-50 p-6">
              <h2 className="text-sm font-bold uppercase tracking-wide text-amber-900">
                Important — what MEDASTER is not
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-amber-900/85">{EMERGENCY_DISCLAIMER}</p>
            </div>

            <MotionStagger className="mt-14 grid gap-6 md:grid-cols-2">
              {PILLARS.map((p) => (
                <MotionItem key={p.t} className="h-full">
                  <Card className="h-full transition duration-300 ease-premium hover:-translate-y-1 hover:shadow-lifted">
                    <h3 className="text-base font-semibold text-meda-ink">{p.t}</h3>
                    <p className="mt-3 text-sm leading-relaxed text-meda-ink-secondary">{p.d}</p>
                  </Card>
                </MotionItem>
              ))}
            </MotionStagger>
          </div>
        </section>
      </Reveal>

      <Reveal delay={120}>
        <section className="bg-meda-surface py-20">
          <div className="meda-container grid gap-12 lg:grid-cols-2">
            <MotionReveal>
              <SectionHeading
                eyebrow="Your data"
                title={<WordReveal text="What we collect and why" />}
                description="MEDASTER collects the minimum required to deliver each feature. Nothing more."
              />
            </MotionReveal>
            <div className="space-y-4">
              {[
                { t: 'Account', d: 'Name, and an email address or phone number. Passwords are stored only as a bcrypt hash.' },
                { t: 'Emergency profile', d: 'Your alert message, siren choice, sensitivity, and the contacts you add. Contacts are only ever messaged when you trigger an alert.' },
                { t: 'Location', d: 'Used to rank nearby blood banks and hospitals, resolve your address in an alert, and show your position on a map. Location is only captured when you grant permission.' },
                { t: 'Medical documents', d: 'Prescriptions and reports you upload are stored against your own account and used only to produce the explanation you asked for.' },
              ].map((row) => (
                <div key={row.t} className="rounded-3xl border border-meda-ink/8 bg-white p-6 transition duration-300 ease-premium hover:-translate-y-1 hover:shadow-lifted">
                  <h3 className="text-sm font-semibold text-meda-ink">{row.t}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-meda-ink-secondary">{row.d}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </Reveal>

      <Reveal delay={140}>
        <section className="bg-white py-20">
          <div className="meda-container flex flex-col items-center gap-6 text-center">
            <MotionReveal>
              <h2 className="max-w-2xl font-display text-3xl font-bold leading-tight text-meda-ink sm:text-4xl">
                <WordReveal text="Questions about how MEDASTER handles your data?" />
              </h2>
            </MotionReveal>
            <p className="max-w-xl text-base text-meda-ink-secondary">
              Reach out through your account settings and we will respond directly.
            </p>
            <ButtonLink href="/about" size="lg" variant="primary">
              Learn about MEDASTER
            </ButtonLink>
          </div>
        </section>
      </Reveal>
    </>
  );
}
