import type { Metadata } from 'next';
import Link from 'next/link';
import { Badge, Card } from '@medaster/design-system';
import { Reveal } from '@/components/site/Reveal';
import { EMERGENCY_DISCLAIMER } from '@medaster/shared-types';

export const metadata: Metadata = {
  title: 'Terms of Use',
  description: 'The terms that govern use of the MEDASTER platform, including the emergency disclaimer and acceptable use.',
};

const SECTIONS = [
  {
    t: '1. Acceptance',
    d: 'By creating an account or using the MEDASTER platform, you agree to these terms. If you do not agree, do not use the platform.',
  },
  {
    t: '2. Not an emergency service',
    d: EMERGENCY_DISCLAIMER,
  },
  {
    t: '3. Medical information, not medical advice',
    d: 'MEDASTER AI provides general health education and explanations in plain language. It is not a doctor, does not diagnose a condition, does not prescribe medication and does not change a dose you have been given. Always consult a qualified medical professional before acting on any information from the platform.',
  },
  {
    t: '4. Accuracy of availability data',
    d: 'Blood and bed availability depends on the source. Facilities that have connected a system publish live data; others publish manual updates with a timestamp. Availability can change at any moment. Confirm with the facility before travelling or relying on a figure.',
  },
  {
    t: '5. Your responsibilities',
    d: 'Provide accurate information, keep your account credentials secure, only add emergency contacts who consent to being contacted, and register as a blood donor only with your own consent. Do not use the platform to send false emergency alerts.',
  },
  {
    t: '6. Acceptable use',
    d: 'Do not attempt to access data you are not authorised to see, interfere with the platform, scrape it at scale, or use it for unlawful purposes. Access is governed by role-based permissions enforced on the server.',
  },
  {
    t: '7. Third-party integrations',
    d: 'Some capabilities depend on third-party providers (maps, AI, SMS, push, storage). Their availability and accuracy are outside our control, and the interface will indicate when a capability is not connected.',
  },
  {
    t: '8. Limitation of liability',
    d: 'The platform is provided on an "as is" basis. To the maximum extent permitted by law, MEDASTER is not liable for indirect or consequential loss arising from use of the platform, including reliance on availability data or on AI-generated explanations.',
  },
  {
    t: '9. Changes',
    d: 'We may update these terms as the platform evolves. Continued use after a change constitutes acceptance of the updated terms.',
  },
];

export default function TermsPage() {
  return (
    <>
      <Reveal>
        <section className="bg-meda-mesh py-20 text-meda-ink">
          <div className="meda-container max-w-3xl">
            <Badge tone="accent" className="mb-5">
              Legal
            </Badge>
            <h1 className="font-display text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">Terms of Use</h1>
            <p className="mt-6 text-base leading-relaxed text-meda-ink-muted">
              A template describing the terms under which the MEDASTER platform is offered. It is not
              legal advice; review it with qualified counsel before a production launch.
            </p>
          </div>
        </section>
      </Reveal>

      <Reveal delay={100}>
        <section className="bg-white py-20">
          <div className="meda-container max-w-3xl">
            <div className="rounded-3xl border border-amber-300 bg-amber-50 p-6">
              <h2 className="text-sm font-bold uppercase tracking-wide text-amber-900">Emergency disclaimer</h2>
              <p className="mt-3 text-sm leading-relaxed text-amber-900/85">{EMERGENCY_DISCLAIMER}</p>
            </div>

            <div className="mt-10 space-y-4">
              {SECTIONS.map((s) => (
                <Card key={s.t} className="transition duration-300 ease-premium hover:-translate-y-1 hover:shadow-lifted">
                  <h2 className="text-base font-semibold text-meda-ink">{s.t}</h2>
                  <p className="mt-2 text-sm leading-relaxed text-meda-ink-secondary">{s.d}</p>
                </Card>
              ))}
            </div>

            <p className="mt-10 text-sm text-meda-ink-secondary">
              See also our{' '}
              <Link href="/privacy" className="font-semibold text-meda-green-deep hover:underline">
                Privacy Policy
              </Link>
              .
            </p>
          </div>
        </section>
      </Reveal>
    </>
  );
}
