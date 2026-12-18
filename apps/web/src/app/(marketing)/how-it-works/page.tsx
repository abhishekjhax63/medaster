import type { Metadata } from 'next';
import { Badge, Card, SectionHeading } from '@medaster/design-system';
import { Reveal } from '@/components/site/Reveal';
import { ButtonLink } from '@/components/site/ButtonLink';
import { DnaBackdrop } from '@/components/three/DnaBackdrop';
import { MotionItem, MotionReveal, MotionStagger, WordReveal } from '@/components/site/Motion';

export const metadata: Metadata = {
  title: 'How it works',
  description: 'How MEDASTER turns a profile into a working emergency response across mobile, web and the backend.',
};

const PATIENT_STEPS = [
  {
    title: 'Register and verify',
    body: 'Create your account with an email or phone number, then verify it with a one-time code.',
  },
  {
    title: 'Complete your emergency profile',
    body: 'Add your name, alert language, a custom alert message and up to five emergency contacts. You must grant location permission to enable SOS.',
  },
  {
    title: 'Choose your siren and sensitivity',
    body: 'Pick the sound that will play on trigger and how sensitive shake detection should be.',
  },
  {
    title: 'Run a test',
    body: 'Send a test alert to see exactly what your contacts would receive — including your address and map link — without contacting anyone.',
  },
  {
    title: 'Carry on with your day',
    body: 'MEDASTER runs quietly in the background. If something happens, the countdown gives you time to cancel.',
  },
];

const STAFF_STEPS = [
  {
    title: 'Register your facility',
    body: 'Facility onboarding and verification are handled by the MEDASTER platform operator before production listings are enabled.',
  },
  {
    title: 'Connect your systems',
    body: 'Hospitals can send signed HIS updates. CCTV configuration only accepts detections from a separately deployed vision service; camera inference is not included here.',
  },
  {
    title: 'Keep data current',
    body: 'Inventory and bed states can be updated manually, over the API, or automatically from integrations.',
  },
  {
    title: 'Publish only what is real',
    body: 'Blood stock shows its freshness window; bed reports show their last update. Confirm availability with the facility before travelling. Demo data is always labelled.',
  },
];

export default function HowItWorksPage() {
  return (
    <>
      <Reveal>
        <section className="relative overflow-hidden bg-meda-mesh py-20 text-meda-ink">
          <DnaBackdrop theme="light" opacity={0.7} />
          <div className="meda-container relative max-w-3xl">
            <MotionReveal>
              <Badge tone="accent" className="mb-5">
                How it works
              </Badge>
            </MotionReveal>
            <h1 className="font-display text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">
              <WordReveal text="From sign-up to a working safety net" highlight={[5]} />
            </h1>
            <MotionReveal delay={120}>
              <p className="mt-6 text-lg leading-relaxed text-meda-ink-secondary">
                MEDASTER makes setup and status visible; response time depends on device connectivity and configured providers.
              </p>
            </MotionReveal>
          </div>
        </section>
      </Reveal>

      <Reveal delay={100}>
        <section className="bg-white py-20">
          <div className="meda-container">
            <MotionReveal>
              <SectionHeading eyebrow="For patients & families" title={<WordReveal text="Five minutes, once" />} />
            </MotionReveal>
            <MotionStagger className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {PATIENT_STEPS.map((step, i) => (
                <MotionItem key={step.title} className="h-full">
                  <Card className="h-full transition duration-300 ease-premium hover:-translate-y-1 hover:shadow-lifted">
                    <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-meda-green-soft text-sm font-bold text-meda-green-deep">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <h3 className="mt-5 text-lg font-semibold text-meda-ink">{step.title}</h3>
                    <p className="mt-3 text-sm leading-relaxed text-meda-ink-secondary">{step.body}</p>
                  </Card>
                </MotionItem>
              ))}
            </MotionStagger>
          </div>
        </section>
      </Reveal>

      <Reveal delay={120}>
        <section className="bg-meda-surface py-20">
          <div className="meda-container">
            <MotionReveal>
              <SectionHeading eyebrow="For hospitals & blood banks" title={<WordReveal text="Publish data that people can rely on" />} />
            </MotionReveal>
            <MotionStagger className="mt-12 grid gap-6 md:grid-cols-2">
              {STAFF_STEPS.map((step, i) => (
                <MotionItem key={step.title} className="h-full">
                  <Card className="flex h-full gap-5 bg-white transition duration-300 ease-premium hover:-translate-y-1 hover:shadow-lifted">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-meda-lavender to-meda-blush text-sm font-bold text-meda-ink">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <div>
                      <h3 className="text-base font-semibold text-meda-ink">{step.title}</h3>
                      <p className="mt-2 text-sm leading-relaxed text-meda-ink-secondary">{step.body}</p>
                    </div>
                  </Card>
                </MotionItem>
              ))}
            </MotionStagger>
          </div>
        </section>
      </Reveal>

      <Reveal delay={140}>
        <section className="bg-white py-20">
          <div className="meda-container grid gap-12 lg:grid-cols-2">
            <MotionReveal>
              <SectionHeading
                eyebrow="Under the hood"
                title={<WordReveal text="Built to degrade honestly, never silently" />}
                description="Every integration in MEDASTER is an adapter. If a provider is not configured, the platform says so instead of pretending the capability exists."
              />
            </MotionReveal>
            <div className="space-y-4">
              {[
                {
                  t: 'Provider-independent by design',
                  d: 'Location, AI, SMS, push and storage each sit behind an adapter. Swapping a provider is a configuration change, not a rewrite.',
                },
                {
                  t: 'Demo mode is isolated',
                  d: 'Demo records are labelled and never mixed with real data. Demo alerts are simulated and never sent to real phone numbers.',
                },
                {
                  t: 'One source of truth for validation',
                  d: 'A single set of schemas validates every payload on the server, in the web app and on mobile.',
                },
                {
                  t: 'Live updates without polling',
                  d: 'Bed availability and emergency events stream to connected clients over server-sent events.',
                },
              ].map((item) => (
                <div key={item.t} className="rounded-3xl border border-meda-ink/8 bg-white p-6 shadow-soft transition duration-300 ease-premium hover:-translate-y-1 hover:shadow-lifted">
                  <h3 className="text-sm font-semibold text-meda-ink">{item.t}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-meda-ink-secondary">{item.d}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </Reveal>

      <Reveal delay={160}>
        <section className="bg-meda-mesh py-20 text-meda-ink">
          <div className="meda-container flex flex-col items-center gap-6 text-center">
            <MotionReveal>
              <h2 className="max-w-2xl font-display text-3xl font-bold leading-tight sm:text-4xl">
                <WordReveal text="Start with the free patient account" />
              </h2>
            </MotionReveal>
            <ButtonLink href="/register" size="lg" variant="primary">
              Get started free
            </ButtonLink>
          </div>
        </section>
      </Reveal>
    </>
  );
}
