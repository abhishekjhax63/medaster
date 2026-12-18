import type { Metadata } from 'next';
import { Badge, Card, SectionHeading } from '@medaster/design-system';
import { Reveal } from '@/components/site/Reveal';
import { EMERGENCY_DISCLAIMER } from '@medaster/shared-types';
import { ContactForm } from './ContactForm';

export const metadata: Metadata = {
  title: 'Contact',
  description: 'Reach the MEDASTER team about emergency response, blood discovery, MEDASTER AI, hospital bed availability or partnerships.',
};

const CHANNELS = [
  {
    t: 'Emergency? Call first.',
    d: 'MEDASTER is not an emergency service. In a life-threatening emergency, call your local emergency number (e.g. 112 in India) immediately.',
  },
  {
    t: 'Facility onboarding',
    d: 'Hospitals and blood banks are verified by the platform operator before their data is listed. Use the form to start that process.',
  },
  {
    t: 'Data & privacy',
    d: 'Questions about how MEDASTER stores and protects your information are answered on the safety page and by email.',
  },
];

export default function ContactPage() {
  return (
    <>
      <Reveal>
        <section className="bg-meda-mesh py-20 text-meda-ink">
          <div className="meda-container max-w-3xl">
            <Badge tone="accent" className="mb-5">
              Contact
            </Badge>
            <h1 className="font-display text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">
              Talk to the <span className="italic">MEDASTER</span> team
            </h1>
            <p className="mt-6 text-lg leading-relaxed text-meda-ink-secondary">
              Whether you run a hospital, a blood bank, or simply want to understand the platform, we
              would like to hear from you.
            </p>
          </div>
        </section>
      </Reveal>

      <Reveal delay={100}>
        <section className="bg-white py-20">
          <div className="meda-container grid gap-12 lg:grid-cols-[1fr_1.1fr]">
            <div>
              <SectionHeading eyebrow="Before you write" title="A few things to know" />
              <div className="mt-8 space-y-4">
                {CHANNELS.map((c) => (
                  <Card key={c.t} className="bg-meda-surface">
                    <h3 className="text-sm font-semibold text-meda-ink">{c.t}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-meda-ink-secondary">{c.d}</p>
                  </Card>
                ))}
              </div>

              <div className="mt-8 rounded-2xl border border-amber-300 bg-amber-50 p-5">
                <p className="text-xs leading-relaxed text-amber-900/85">{EMERGENCY_DISCLAIMER}</p>
              </div>
            </div>

            <ContactForm />
          </div>
        </section>
      </Reveal>
    </>
  );
}
