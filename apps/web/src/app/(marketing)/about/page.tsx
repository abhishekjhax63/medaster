import type { Metadata } from 'next';
import { Badge, Card, SectionHeading } from '@medaster/design-system';
import { Reveal } from '@/components/site/Reveal';
import { ButtonLink } from '@/components/site/ButtonLink';
import { DnaBackdrop } from '@/components/three/DnaBackdrop';
import { MotionItem, MotionReveal, MotionStagger, WordReveal } from '@/components/site/Motion';

export const metadata: Metadata = {
  title: 'About',
  description: 'Why MEDASTER exists and the principles behind how it is built.',
};

export default function AboutPage() {
  return (
    <>
      <Reveal>
        <section className="relative overflow-hidden bg-meda-hero py-24 text-meda-ink">
          <DnaBackdrop theme="light" opacity={0.7} />
          <div className="meda-container relative max-w-3xl">
            <MotionReveal>
              <Badge tone="accent" className="mb-5">
                About MEDASTER
              </Badge>
            </MotionReveal>
            <h1 className="font-display text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">
              <WordReveal text="Healthcare should never be out of reach" highlight={[6]} />
            </h1>
            <MotionReveal delay={120}>
              <p className="mt-6 text-lg leading-relaxed text-meda-ink-secondary">
                In an emergency, the problem is rarely a shortage of help. It is that help, information
                and blood or a bed are scattered across systems that do not talk to each other. MEDASTER
                exists to close that gap.
              </p>
            </MotionReveal>
          </div>
        </section>
      </Reveal>

      <Reveal delay={100}>
        <section className="bg-white py-20">
          <div className="meda-container grid gap-14 lg:grid-cols-2">
            <div>
              <MotionReveal>
                <SectionHeading
                  eyebrow="Our approach"
                  title={<WordReveal text="Connect the pieces people already have" />}
                />
              </MotionReveal>
              <div className="mt-8 space-y-5 text-base leading-relaxed text-meda-ink-secondary">
                <p>
                  MEDASTER does not ask anyone to replace the systems they already use. A hospital keeps
                  its HIS. A blood bank keeps its register. A patient keeps their phone. MEDASTER sits
                  between them and makes the information usable at the moment it matters.
                </p>
                <p>
                  That means connecting to real sources where they exist, and being explicit where
                  they do not. If a hospital has no live feed, you see manual data with an older
                  timestamp rather than a confident number that is wrong.
                </p>
                <p>
                  And it means building for trust: an alert is only reported as delivered when a
                  provider confirms it, and an AI assistant that knows the difference between
                  explaining and diagnosing.
                </p>
              </div>
            </div>

            <MotionStagger className="grid gap-5 sm:grid-cols-2">
              {[
                { k: '4', l: 'Core capabilities' },
                { k: '6', l: 'Role-based access levels' },
                { k: '3', l: 'Platforms — web, mobile, API' },
                { k: '1', l: 'Connected record of truth' },
              ].map((s) => (
                <MotionItem key={s.l} className="h-full">
                  <Card className="flex h-full flex-col justify-center transition duration-300 ease-premium hover:-translate-y-1 hover:shadow-lifted">
                    <p className="text-4xl font-extrabold tracking-tight text-meda-green-deep">{s.k}</p>
                    <p className="mt-2 text-sm text-meda-ink-secondary">{s.l}</p>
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
              <SectionHeading
                align="center"
                eyebrow="Principles"
                title={<WordReveal text="Four rules we do not break" />}
              />
            </MotionReveal>
            <MotionStagger className="mt-14 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
              {[
                { t: 'Never fake a success', d: 'If something did not happen, we say so plainly — in the UI and in the logs.' },
                { t: 'Show the source', d: 'Every number, stock level and bed state shows where it came from and how fresh it is.' },
                { t: 'Refuse safely', d: 'The AI declines to diagnose or prescribe, and escalates red flags instead.' },
                { t: 'Collect less', d: 'We ask for the minimum data needed to make each feature work.' },
              ].map((p) => (
                <MotionItem key={p.t} className="h-full">
                  <Card className="h-full bg-white transition duration-300 ease-premium hover:-translate-y-1 hover:shadow-lifted">
                    <h3 className="text-sm font-semibold text-meda-ink">{p.t}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-meda-ink-secondary">{p.d}</p>
                  </Card>
                </MotionItem>
              ))}
            </MotionStagger>
          </div>
        </section>
      </Reveal>

      <Reveal delay={140}>
        <section className="bg-white py-20">
          <div className="meda-container flex flex-col items-center gap-6 text-center">
            <MotionReveal>
              <h2 className="max-w-2xl font-display text-3xl font-bold leading-tight text-meda-ink sm:text-4xl">
                <WordReveal text="Join the platform" />
              </h2>
            </MotionReveal>
            <p className="max-w-xl text-base text-meda-ink-secondary">
              Whether you are a patient, a hospital or a blood bank, setup starts with a single account.
            </p>
            <ButtonLink href="/register" size="lg" variant="primary">
              Create account
            </ButtonLink>
          </div>
        </section>
      </Reveal>
    </>
  );
}
