import type { Metadata } from 'next';
import { Badge, Card, SectionHeading } from '@medaster/design-system';
import { Reveal } from '@/components/site/Reveal';
import { ButtonLink } from '@/components/site/ButtonLink';
import { DnaBackdrop } from '@/components/three/DnaBackdrop';
import { MotionReveal, WordReveal } from '@/components/site/Motion';

export const metadata: Metadata = {
  title: 'Features',
  description:
    'Emergency SOS, BloodBank discovery, MEDASTER AI assistance and live hospital bed availability — the four capabilities of the MEDASTER platform.',
};

const SECTIONS = [
  {
    id: 'emergency',
    eyebrow: 'Emergency SOS',
    title: 'From a shake to a dispatched alert',
    body: 'On mobile, MEDASTER listens for a deliberate shake or a hard fall. When it fires, you get a full 30 seconds to cancel — no accidental calls to your family. If you do not cancel, MEDASTER locks your location, resolves a human-readable address and dispatches SMS alerts to your emergency contacts with a map link.',
    bullets: [
      'Foreground shake detection with three sensitivity levels',
      'A full 30-second countdown, cancellable with one tap',
      'A short siren burst to attract the attention of people nearby',
      'Location locking with accuracy reported in metres',
      'Reverse-geocoded address plus a Google Maps link in every alert',
      'Honest delivery status — SENT only becomes DELIVERED when the provider confirms it',
    ],
  },
  {
    id: 'bloodbank',
    eyebrow: 'BloodBank',
    title: 'The right unit, in the right place, right now',
    body: 'Blood availability is only useful if it is current. MEDASTER ranks results by real distance from you and applies a freshness window to every record, so you never travel to a bank chasing stock that ran out hours ago.',
    bullets: [
      'All eight blood groups across five components',
      'Distance-ranked results using Geoapify geocoding and routing',
      'A visible freshness window with the last-updated time on every row',
      'Search by current location, city or postcode',
      'Raise a blood request with urgency levels and contact details',
      'Voluntary donor registry with explicit consent only',
    ],
  },
  {
    id: 'ai',
    eyebrow: 'MEDASTER AI',
    title: 'Medical guidance that knows its limits',
    body: 'MEDASTER AI answers questions in plain language, explains a prescription row by row and tells you what a medicine is generally used for. It is deliberately built to refuse diagnosis and prescribing, and to escalate anything that looks like an emergency.',
    bullets: [
      'Conversational health assistant with conversation history',
      'Prescription scanning with per-row confidence and uncertainty flags',
      'Medicine explanations — uses, side effects, precautions, storage',
      'Red-flag symptom detection that immediately surfaces emergency guidance',
      'Every medical answer carries an explicit safety disclaimer',
      'Attachments stored against the conversation for later reference',
    ],
  },
  {
    id: 'beds',
    eyebrow: 'Hospital bed availability',
    title: 'Bed status you can trust, with the source shown',
    body: 'MEDASTER shows bed availability by ward and category from manual updates or a configured hospital information system. CCTV vision is not enabled in this deployment. A visibly empty bed is never automatically reported as available — cleaning and reservation states are tracked separately.',
    bullets: [
      'Availability by ward and bed category — general, ICU, emergency, maternity and more',
      'Live feed over server-sent events so numbers update without a refresh',
      'HIS integration for authoritative counts where a hospital is connected',
      'Source and update time are shown with each reported bed state',
      'Every figure labelled with its source: HIS, CCTV, manual or demo',
      'Staff can verify or correct a bed state, and the change is recorded',
    ],
  },
];

export default function FeaturesPage() {
  return (
    <>
      <Reveal>
        <section className="relative overflow-hidden bg-meda-mesh py-20 text-meda-ink">
          <DnaBackdrop theme="light" opacity={0.7} />
          <div className="meda-container relative max-w-3xl">
            <MotionReveal>
              <Badge tone="accent" className="mb-5">
                Features
              </Badge>
            </MotionReveal>
            <h1 className="font-display text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">
              <WordReveal text="Four capabilities that work together" highlight={[4]} />
            </h1>
            <MotionReveal delay={120}>
              <p className="mt-6 text-lg leading-relaxed text-meda-ink-secondary">
                Each feature is useful on its own. Together, they cover the entire chain of a health
                emergency — from the moment it happens to the moment you have answers.
              </p>
            </MotionReveal>
          </div>
        </section>
      </Reveal>

      <div className="bg-white">
        {SECTIONS.map((section, index) => (
          <Reveal key={section.id} delay={index * 60}>
            <section
              id={section.id}
              className={index % 2 === 0 ? 'bg-white py-20' : 'bg-meda-surface py-20'}
            >
              <div className="meda-container grid gap-12 lg:grid-cols-[0.9fr_1.1fr]">
                <MotionReveal>
                  <SectionHeading eyebrow={section.eyebrow} title={<WordReveal text={section.title} />} />
                </MotionReveal>
                <div>
                  <p className="text-base leading-relaxed text-meda-ink-secondary">{section.body}</p>
                  <ul className="mt-7 grid gap-3 sm:grid-cols-2">
                    {section.bullets.map((bullet) => (
                      <li
                        key={bullet}
                        className="flex gap-3 rounded-2xl border border-meda-ink/8 bg-white p-4 text-sm leading-relaxed text-meda-ink-secondary"
                      >
                        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-meda-green-soft text-meda-green-deep">
                          <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none">
                            <path d="m5 13 4 4L19 7" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                          </svg>
                        </span>
                        {bullet}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </section>
          </Reveal>
        ))}
      </div>

      <Reveal delay={100}>
        <section className="bg-white pb-24">
          <div className="meda-container">
            <Card className="flex flex-col items-center gap-6 bg-meda-mesh p-10 text-center text-meda-ink shadow-float sm:flex-row sm:justify-between sm:text-left">
              <div>
                <h2 className="font-display text-2xl font-bold">Ready to set it up?</h2>
                <p className="mt-2 text-sm text-meda-ink-muted">
                  Create an account and complete your emergency profile in a few minutes.
                </p>
              </div>
              <ButtonLink href="/register" size="lg" variant="primary" className="shrink-0">
                Create free account
              </ButtonLink>
            </Card>
          </div>
        </section>
      </Reveal>
    </>
  );
}
