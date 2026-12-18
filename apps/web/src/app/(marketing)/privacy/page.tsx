import type { Metadata } from 'next';
import Link from 'next/link';
import { Badge, Card } from '@medaster/design-system';
import { Reveal } from '@/components/site/Reveal';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'How MEDASTER collects, uses, stores and protects personal and health-related information.',
};

const SECTIONS = [
  {
    t: '1. What this policy covers',
    d: 'This policy explains how MEDASTER handles personal information when you use the web application, the mobile application and the MEDASTER API. It covers account data, emergency profile data, location data, uploaded medical documents and emergency notification records.',
  },
  {
    t: '2. Information we collect',
    d: 'Account: name and either an email address or a phone number; passwords are stored only as a bcrypt hash. Emergency profile: your alert message, siren choice, sensor sensitivity and the emergency contacts you add. Location: used only when you grant permission, to rank nearby resources and to resolve a readable address in an alert. Medical documents: prescriptions and reports you choose to upload, stored against your own account.',
  },
  {
    t: '3. Why we use it',
    d: 'To deliver the features you enable: dispatching an alert to your contacts, finding blood and bed availability near you, and producing the explanation you asked MEDASTER AI for. We do not sell personal information, and we do not use health documents for advertising.',
  },
  {
    t: '4. Emergency notifications',
    d: 'When you trigger an alert, your name, phone number, last known location and a short alert message are shared with the emergency contacts you configured, through the configured SMS or push provider. Delivery status is recorded per recipient. We never report an alert as delivered unless the provider confirms it.',
  },
  {
    t: '5. How we protect it',
    d: 'Sensitive fields such as third-party gateway credentials and camera stream URLs are encrypted at rest with AES-256-GCM. Traffic is served over HTTPS. Access is enforced by a server-side, role-based permission matrix, and sensitive actions are written to an audit log. CCTV stream URLs are never returned to clients.',
  },
  {
    t: '6. AI processing',
    d: 'When you use MEDASTER AI, the content you submit (including an image you upload) is sent to the configured AI provider to generate a response. Do not upload information you are not comfortable sharing with that provider. AI outputs are explanations, not diagnoses, and are labelled as such.',
  },
  {
    t: '7. Retention and deletion',
    d: 'We keep information for as long as your account is active, unless a longer period is required by law. You can request deletion of your account and associated records; account deletion workflows remove or anonymise personal data subject to any legal retention obligations.',
  },
  {
    t: '8. Your rights',
    d: 'Subject to applicable law — including India\u2019s Digital Personal Data Protection (DPDP) framework — you may request access to, correction of, or deletion of your personal information, and withdraw consent for optional processing. Requests can be raised through the contact page.',
  },
  {
    t: '9. Changes',
    d: 'We may update this policy as the platform evolves. Material changes will be reflected on this page with an updated date.',
  },
];

export default function PrivacyPage() {
  return (
    <>
      <Reveal>
        <section className="bg-meda-mesh py-20 text-meda-ink">
          <div className="meda-container max-w-3xl">
            <Badge tone="accent" className="mb-5">
              Legal
            </Badge>
            <h1 className="font-display text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">Privacy Policy</h1>
            <p className="mt-6 text-base leading-relaxed text-meda-ink-muted">
              This is a template describing how the MEDASTER platform is built to handle data. It is not
              legal advice; review it with qualified counsel before a production launch.
            </p>
          </div>
        </section>
      </Reveal>

      <Reveal delay={100}>
        <section className="bg-white py-20">
          <div className="meda-container max-w-3xl">
            <div className="space-y-4">
              {SECTIONS.map((s) => (
                <Card key={s.t} className="transition duration-300 ease-premium hover:-translate-y-1 hover:shadow-lifted">
                  <h2 className="text-base font-semibold text-meda-ink">{s.t}</h2>
                  <p className="mt-2 text-sm leading-relaxed text-meda-ink-secondary">{s.d}</p>
                </Card>
              ))}
            </div>

            <p className="mt-10 text-sm text-meda-ink-secondary">
              Questions about your data?{' '}
              <Link href="/contact" className="font-semibold text-meda-green-deep hover:underline">
                Contact us
              </Link>{' '}
              or read our{' '}
              <Link href="/safety" className="font-semibold text-meda-green-deep hover:underline">
                safety &amp; privacy approach
              </Link>
              .
            </p>
          </div>
        </section>
      </Reveal>
    </>
  );
}
