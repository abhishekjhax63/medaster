import Link from 'next/link';
import type { Metadata } from 'next';
import { Badge, Card, SectionHeading } from '@medaster/design-system';
import { PlatformStatusStrip } from '@/components/site/PlatformStatusStrip';
import { ButtonLink } from '@/components/site/ButtonLink';
import { DemoLoginButton } from '@/components/auth/DemoLoginButton';
import { DnaBackdrop } from '@/components/three/DnaBackdrop';
import { MotionItem, MotionReveal, MotionStagger, WordReveal } from '@/components/site/Motion';
import { Faq } from '@/components/site/Faq';

export const metadata: Metadata = {
  title: 'MEDASTER — Your Health. Your Safety. One Connected Platform.',
};

const CAPABILITIES = [
  {
    href: '/dashboard/emergency',
    label: 'Emergency SOS',
    hint: 'One tap or shake',
    icon: (
      <path d="M12 3v9m0 0-3.5 3.5M12 12l3.5 3.5M5 12a7 7 0 1 0 14 0 7 7 0 0 0-14 0Z" />
    ),
  },
  {
    href: '/dashboard/bloodbank',
    label: 'Find blood',
    hint: 'Distance-ranked stock',
    icon: <path d="M12 3s6 6.4 6 10.5A6 6 0 0 1 6 13.5C6 9.4 12 3 12 3Z" />,
  },
  {
    href: '/dashboard/hospitals',
    label: 'Check beds',
    hint: 'Reported by ward',
    icon: <path d="M3 17V9m0 8h18m0 0V9a3 3 0 0 0-3-3h-6v11" />,
  },
  {
    href: '/dashboard/ai',
    label: 'Ask MEDASTER AI',
    hint: 'Plain-language answers',
    icon: <path d="M12 3a4 4 0 0 1 4 4v1a4 4 0 0 1 0 8v1a4 4 0 1 1-8 0v-1a4 4 0 0 1 0-8V7a4 4 0 0 1 4-4Z" />,
  },
];

const FEATURES = [
  {
    id: 'emergency',
    tag: 'Emergency SOS',
    title: 'Request help with a clear SOS flow',
    body: 'Mobile shake detection works while the app is active, followed by a 30-second cancellable countdown and siren. SMS delivery requires a configured provider; Demo Mode never sends real messages.',
    points: ['Foreground shake detection', '30s countdown with cancel', 'SMS status reflects provider response'],
    accent: 'from-rose-300/40 to-transparent',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" className="h-6 w-6">
        <path d="M12 3v9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        <path d="M6.5 7.5a8 8 0 1 0 11 0" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'bloodbank',
    tag: 'BloodBank',
    title: 'Find matching blood nearby, fast',
    body: 'Search facility-reported stock by blood group and component, ranked by real distance using Geoapify. Verification and freshness are shown so stale reports are not mistaken for confirmed availability.',
    points: ['8 blood groups × 5 components', 'Distance-ranked results', 'Verified freshness window'],
    accent: 'from-red-300/40 to-transparent',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" className="h-6 w-6">
        <path
          d="M12 3s6 6.4 6 10.5A6 6 0 0 1 6 13.5C6 9.4 12 3 12 3Z"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    id: 'ai',
    tag: 'MEDASTER AI',
    title: 'Understand your health, safely',
    body: 'Ask questions, scan a prescription or look up a medicine. MEDASTER AI explains in plain language and refuses to diagnose or prescribe — and escalates red-flag symptoms immediately.',
    points: ['Prescription & medicine explain', 'Plain-language answers', 'Emergency pattern detection'],
    accent: 'from-meda-primary/25 to-transparent',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" className="h-6 w-6">
        <path
          d="M12 3a4 4 0 0 1 4 4v1a4 4 0 0 1 0 8v1a4 4 0 1 1-8 0v-1a4 4 0 0 1 0-8V7a4 4 0 0 1 4-4Z"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    id: 'beds',
    tag: 'Hospital Beds',
    title: 'Check reported bed availability',
    body: 'See bed status by ward and category, with the data source and last update shown. HIS feeds require hospital integration; CCTV vision is not enabled in this deployment.',
    points: ['Ward & category breakdown', 'Manual updates or configured HIS feeds', 'Source + update-time disclosure'],
    accent: 'from-sky-300/40 to-transparent',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" className="h-6 w-6">
        <path d="M3 17V9m0 8h18m0 0V9a3 3 0 0 0-3-3h-6v11" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        <circle cx="7.5" cy="11.5" r="2" stroke="currentColor" strokeWidth="2" />
      </svg>
    ),
  },
];

const STEPS = [
  {
    step: '01',
    title: 'Create your profile',
    body: 'Set your contact details, preferred alert language and up to five emergency contacts. Verify your phone number.',
  },
  {
    step: '02',
    title: 'Enable what you need',
    body: 'Turn on Emergency SOS, register as a blood donor, or connect your hospital or blood bank to the platform.',
  },
  {
    step: '03',
    title: 'Get help when it matters',
    body: 'One tap or a shake triggers dispatch. Search blood, check bed availability and ask MEDASTER AI — all in the same place.',
  },
  {
    step: '04',
    title: 'Stay informed afterwards',
    body: 'Delivery status, request updates and facility freshness are shown honestly, so you always know what actually happened.',
  },
];

const MISSION_CARDS = [
  {
    t: 'Delayed emergency assistance',
    d: 'When something happens to you alone, reaching the people who can help is the hardest first step. MEDASTER makes it a single action — a tap or a shake.',
  },
  {
    t: 'Difficulty locating available blood',
    d: 'Blood stock moves constantly, and a call to one bank tells you nothing about the next. MEDASTER shows matched, distance-ranked stock with its freshness.',
  },
  {
    t: 'Confusion around medicines and prescriptions',
    d: 'Prescriptions are written for clinicians, not patients. MEDASTER AI explains a document in plain language while refusing to diagnose or prescribe.',
  },
  {
    t: 'No timely hospital bed information',
    d: 'Hospitals cannot always say what is free right now over the phone. MEDASTER shows reported bed status by ward, with the source and update time.',
  },
];

const TECHNOLOGY = [
  {
    t: 'AI intelligence',
    d: 'A provider-independent assistant explains medical topics and documents in plain language, with safety guardrails that escalate red-flag symptoms.',
  },
  {
    t: 'Live location',
    d: 'Geoapify-backed geocoding, reverse geocoding and routing rank nearby blood banks and hospitals by real distance from you.',
  },
  {
    t: 'Emergency notifications',
    d: 'A cancellable countdown and verified SMS/push delivery through configurable gateway adapters — with honest delivery status, never assumed.',
  },
  {
    t: 'Computer vision (integration-ready)',
    d: 'A separate vision service can process authorised hospital camera feeds into bed-occupancy metadata, subject to staff verification. Not enabled by default.',
  },
  {
    t: 'Healthcare data integration',
    d: 'Signed HIS/ADT webhooks and manual updates feed bed and inventory records, each labelled with its source and last-updated time.',
  },
  {
    t: 'Real-time streaming',
    d: 'Server-sent events push verified bed and emergency updates to connected clients without polling.',
  },
];

const WHY_CHOOSE = [
  {
    t: 'Built to degrade honestly',
    d: 'Every external capability sits behind an adapter. When a provider is not configured, MEDASTER says so instead of pretending it works.',
  },
  {
    t: 'One source of truth',
    d: 'A single set of schemas validates every payload on the server, in the web app and on mobile.',
  },
  {
    t: 'Safety-first AI',
    d: 'MEDASTER AI explains and informs. It never claims to be a doctor, never diagnoses and never changes a prescribed dose.',
  },
  {
    t: 'Role-based by default',
    d: 'Six roles with a server-enforced permission matrix. A patient can never edit hospital inventory or bed data.',
  },
];

const TRUST = [
  {
    t: 'Verified medical information',
    d: 'Facilities carry a verification status. Unverified sources are never presented as confirmed, and demo records are labelled explicitly.',
  },
  {
    t: 'Facility partnerships',
    d: 'Hospitals and blood banks onboard and are verified by the platform operator before their data is listed. We do not claim partnerships that do not exist.',
  },
  {
    t: 'Data privacy',
    d: 'Sensitive fields are encrypted at rest with AES-256-GCM, documents are stored in private object storage, and CCTV stream URLs are never returned to clients.',
  },
  {
    t: 'Reliable integrations',
    d: 'Gateway credentials and signed webhooks keep third-party systems in sync, with retries, delivery logs and integration-health monitoring.',
  },
];

const FAQ_ITEMS = [
  {
    q: 'Is MEDASTER a replacement for emergency services?',
    a: 'No. MEDASTER is an assistance platform, not an emergency service. In a life-threatening emergency always call your local emergency number (e.g. 112 in India) directly. MEDASTER helps you notify your own contacts and locate resources alongside that.',
  },
  {
    q: 'How does the Emergency SOS button work?',
    a: 'When you trigger an alert, MEDASTER starts a 30-second, cancellable countdown with a siren. If you do not cancel, it locks your latest location, resolves a readable address and dispatches alerts to your emergency contacts. Delivery is reported only when the SMS or push provider confirms it.',
  },
  {
    q: 'Can MEDASTER detect a shake while my phone is locked?',
    a: 'A browser cannot monitor motion while the phone is locked or the app is suspended. On mobile, shake detection runs while the app is active, and a manual SOS fallback is always available on every platform. We do not claim unrestricted continuous monitoring.',
  },
  {
    q: 'Is the blood and bed information live?',
    a: 'It depends on the source. Facilities that have connected a system publish live data; others publish manual updates with a timestamp. Stale stock is never shown as live, and if a hospital is not connected you will see "Live availability not connected — contact the hospital to confirm".',
  },
  {
    q: 'Does MEDASTER AI give medical advice?',
    a: 'MEDASTER AI provides general health education and explains prescriptions and medicines in plain language. It does not diagnose, prescribe or change your medication. Every medical response carries a disclaimer and urges you to consult a qualified professional.',
  },
  {
    q: 'How do you separate demo data from real data?',
    a: 'Demo and production modes are kept strictly apart. Demo records are labelled, demo facilities are never blended into genuine results, and demo alerts are simulated and never sent to real phone numbers.',
  },
];

export default function LandingPage() {
  return (
    <>
      {/* Hero — cinematic DNA with the headline and CTAs beside it */}
      <section className="relative overflow-hidden bg-[radial-gradient(125%_120%_at_72%_-10%,#123448_0%,#091C27_48%,#050B12_100%)]">
        <DnaBackdrop theme="dark" opacity={0.95} align="right" />

        <div className="meda-container relative py-20 lg:py-28">
          <div className="grid items-center gap-10 lg:grid-cols-[1.05fr_0.95fr]">
            <div className="max-w-xl text-center lg:text-left">
              <MotionReveal>
                <span className="mb-6 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold text-white/85 backdrop-blur">
                  Healthcare technology · Emergency · Blood · Beds · AI
                </span>
              </MotionReveal>
              <h1 className="meda-display text-4xl leading-[1.05] text-white sm:text-5xl lg:text-[4rem]">
                <WordReveal
                  text="Healthcare, reimagined for everyone."
                  highlight={[1]}
                  accentClassName="meda-display-italic text-meda-primary"
                />
              </h1>
              <MotionReveal delay={120}>
                <p className="mx-auto mt-6 max-w-xl text-lg leading-relaxed text-white/75 lg:mx-0">
                  One intelligent platform connecting emergency assistance, medical insights, doctors,
                  hospitals, blood banks and diagnostic services.
                </p>
              </MotionReveal>

              <MotionReveal delay={200}>
                <div className="mt-9 flex flex-wrap justify-center gap-3 lg:justify-start">
                  <ButtonLink href="/register" size="lg" variant="primary">
                    Get started free
                  </ButtonLink>
                  <DemoLoginButton size="lg" variant="accent" label="Hackathon Demo Login" />
                  <ButtonLink href="/features" size="lg" variant="secondary">
                    Explore MEDASTER
                  </ButtonLink>
                </div>
              </MotionReveal>
            </div>

            {/* The photorealistic DNA occupies this column (DnaBackdrop align="right"). */}
            <div aria-hidden className="hidden min-h-[26rem] lg:block" />
          </div>

          {/* Assistant / capability panel */}
          <MotionReveal delay={140} className="mx-auto mt-14 max-w-4xl">
            <div className="rounded-4xl border border-white/70 bg-white/80 p-3 shadow-float backdrop-blur-xl">
              <div className="rounded-3xl bg-white/90 p-6 text-left">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs font-semibold uppercase tracking-[0.16em] text-meda-ink-muted">
                    Where would you like to start?
                  </span>
                  <span className="flex items-center gap-2 rounded-full bg-meda-green-soft px-3 py-1 text-xs font-semibold text-meda-green-deep">
                    <span className="h-1.5 w-1.5 rounded-full bg-meda-primary" />
                    MEDASTER assistant
                  </span>
                </div>

                <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {CAPABILITIES.map((cap) => (
                    <Link
                      key={cap.href}
                      href={cap.href}
                      className="group flex flex-col gap-3 rounded-3xl border border-meda-ink/8 bg-meda-surface/60 p-4 transition-all duration-300 ease-premium hover:-translate-y-1 hover:border-meda-primary/40 hover:bg-white hover:shadow-lifted"
                    >
                      <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white text-meda-green-deep shadow-soft ring-1 ring-meda-ink/5">
                        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                          {cap.icon}
                        </svg>
                      </span>
                      <span>
                        <span className="block text-sm font-semibold text-meda-ink">{cap.label}</span>
                        <span className="mt-0.5 block text-xs text-meda-ink-muted">{cap.hint}</span>
                      </span>
                    </Link>
                  ))}
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-3 rounded-2xl border border-meda-ink/8 bg-meda-surface/60 px-4 py-3">
                  <span className="text-xs font-semibold text-meda-green-deep">Illustrative preview</span>
                  <span className="text-xs leading-relaxed text-meda-ink-secondary">
                    Demo Mode labels sample data and never sends real alerts. Sign in to see your own
                    live statuses.
                  </span>
                </div>
              </div>
            </div>
          </MotionReveal>

          <div className="relative mx-auto mt-14 max-w-4xl text-left">
            <PlatformStatusStrip />
          </div>
        </div>

        {/* Blend the cinematic hero into the pastel page below */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-b from-transparent to-meda-surface"
        />
      </section>

      {/* Our Mission */}
      <section className="bg-meda-surface py-24">
        <div className="meda-container">
          <MotionReveal>
            <SectionHeading
              display
              eyebrow="Our mission"
              title={<WordReveal text="The gap MEDASTER exists to close" highlight={[1]} />}
              description="In an emergency, the problem is rarely a shortage of help. It is that help, information, blood and beds are scattered across systems that do not talk to each other. MEDASTER connects them."
            />
          </MotionReveal>
          <MotionStagger className="mt-16 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {MISSION_CARDS.map((item) => (
              <MotionItem key={item.t} className="h-full">
                <Card className="flex h-full flex-col" tilt>
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-meda-green-soft text-meda-green-deep">
                    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none">
                      <path d="M12 9v4m0 4h.01M10.3 4l-6.9 12A2 2 0 0 0 5.2 19h13.6a2 2 0 0 0 1.7-3l-6.9-12a2 2 0 0 0-3.4 0Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                    </svg>
                  </span>
                  <h3 className="mt-5 text-base font-semibold text-meda-ink">{item.t}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-meda-ink-secondary">{item.d}</p>
                </Card>
              </MotionItem>
            ))}
          </MotionStagger>
        </div>
      </section>

      {/* Solutions */}
      <section id="features" className="bg-white py-24">
        <div className="meda-container">
          <MotionReveal>
            <SectionHeading
              align="center"
              display
              eyebrow="Four capabilities, one platform"
              title={<WordReveal text="Everything that matters in a health emergency" highlight={[3]} />}
              description="MEDASTER brings emergency response, blood availability, hospital bed visibility and AI medical guidance together — so you are not switching apps when every second counts."
            />
          </MotionReveal>

          <MotionStagger className="mt-16 grid gap-6 md:grid-cols-2">
            {FEATURES.map((feature) => (
              <MotionItem key={feature.id} className="h-full">
                <Card interactive tilt className="relative h-full overflow-hidden">
                  <div
                    className={`pointer-events-none absolute inset-x-0 -top-24 h-40 bg-gradient-to-b ${feature.accent}`}
                    aria-hidden
                  />
                  <div className="relative">
                    <div className="flex items-center gap-3">
                      <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-meda-ink text-meda-primary">
                        {feature.icon}
                      </span>
                      <Badge tone="neutral">{feature.tag}</Badge>
                    </div>
                    <h3 className="mt-5 text-xl font-bold tracking-tight text-meda-ink">
                      {feature.title}
                    </h3>
                    <p className="mt-3 text-sm leading-relaxed text-meda-ink-secondary">{feature.body}</p>
                    <ul className="mt-5 space-y-2">
                      {feature.points.map((point) => (
                        <li key={point} className="flex items-center gap-2 text-sm text-meda-ink-secondary">
                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-meda-green-soft text-meda-green-deep">
                            <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none">
                              <path d="m5 13 4 4L19 7" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                            </svg>
                          </span>
                          {point}
                        </li>
                      ))}
                    </ul>
                    <Link
                      href={`/features#${feature.id}`}
                      className="mt-6 inline-flex text-sm font-semibold text-meda-green-deep transition-colors hover:text-meda-primary-dark"
                    >
                      Learn more →
                    </Link>
                  </div>
                </Card>
              </MotionItem>
            ))}
          </MotionStagger>
        </div>
      </section>

      {/* How it works */}
      <section className="bg-meda-surface py-24">
        <div className="meda-container">
          <MotionReveal>
            <SectionHeading
              display
              eyebrow="How it works"
              title={<WordReveal text="Set up once. Rely on it always." highlight={[4, 5]} />}
              description="A five-minute setup that you will never have to think about again — until the moment it matters."
            />
          </MotionReveal>
          <MotionStagger className="mt-16 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step) => (
              <MotionItem key={step.step} className="h-full">
                <Card className="h-full" tilt>
                  <span className="meda-display text-3xl text-meda-green-deep">{step.step}</span>
                  <h3 className="mt-4 text-lg font-semibold text-meda-ink">{step.title}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-meda-ink-secondary">{step.body}</p>
                </Card>
              </MotionItem>
            ))}
          </MotionStagger>
        </div>
      </section>

      {/* Technology — cinematic DNA band */}
      <section
        id="technology"
        className="relative overflow-hidden bg-[radial-gradient(120%_120%_at_50%_0%,#123448_0%,#091C27_55%,#050B12_100%)] py-24"
      >
        <DnaBackdrop theme="dark" opacity={0.85} />
        <div className="meda-container relative">
          <MotionReveal>
            <SectionHeading
              align="center"
              display
              tone="dark"
              eyebrow="Technology"
              title={
                <WordReveal
                  text="A platform built on real integrations"
                  highlight={[4]}
                  accentClassName="meda-display-italic text-meda-primary"
                />
              }
              description="MEDASTER's technology is intentionally modular. Each capability is an adapter that can be configured, replaced or left unconnected — and the interface always tells you which is which."
            />
          </MotionReveal>
          <MotionStagger className="mt-16 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {TECHNOLOGY.map((item) => (
              <MotionItem key={item.t} className="h-full">
                <Card interactive className="h-full">
                  <h3 className="text-base font-semibold text-meda-ink">{item.t}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-meda-ink-secondary">{item.d}</p>
                </Card>
              </MotionItem>
            ))}
          </MotionStagger>
        </div>
      </section>

      {/* Why choose MEDASTER */}
      <section className="bg-meda-surface py-24">
        <div className="meda-container">
          <MotionReveal>
            <SectionHeading
              display
              eyebrow="Why MEDASTER"
              title={<WordReveal text="Reliable precisely because it is honest" highlight={[2]} />}
              description="A healthcare platform is only as useful as the trust people place in it. That trust is built on never overstating what the system can do."
            />
          </MotionReveal>
          <MotionStagger className="mt-16 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {WHY_CHOOSE.map((item) => (
              <MotionItem key={item.t} className="h-full">
                <Card className="h-full" tilt>
                  <h3 className="text-sm font-semibold text-meda-ink">{item.t}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-meda-ink-secondary">{item.d}</p>
                </Card>
              </MotionItem>
            ))}
          </MotionStagger>
        </div>
      </section>

      {/* Safety */}
      <section className="bg-meda-mesh py-24">
        <div className="meda-container grid gap-14 lg:grid-cols-2">
          <MotionReveal>
            <Badge tone="success" className="mb-5">
              Safety first
            </Badge>
            <h2 className="meda-display text-3xl leading-tight text-meda-ink sm:text-4xl">
              We never pretend something was sent when it was not
            </h2>
            <p className="mt-5 max-w-lg text-base leading-relaxed text-meda-ink-secondary">
              Emergency delivery is only reported as delivered when the SMS or push provider
              confirms it. In demo mode, alerts are clearly simulated and never sent to real
              numbers.
            </p>
            <ButtonLink href="/safety" variant="outline" size="md" className="mt-8">
              Read our safety &amp; privacy approach
            </ButtonLink>
          </MotionReveal>
          <MotionStagger className="grid gap-4 sm:grid-cols-2">
            {[
              { t: 'No fake delivery', d: 'Statuses are PENDING → SENT → DELIVERED only on provider confirmation.' },
              { t: 'No diagnosis', d: 'MEDASTER AI explains and informs; it never diagnoses or prescribes.' },
              { t: 'Encrypted secrets', d: 'Gateway credentials and camera URLs are stored with AES-256-GCM.' },
              { t: 'Role-based access', d: 'Six roles with a server-enforced permission matrix.' },
            ].map((item) => (
              <MotionItem key={item.t} className="h-full">
                <div className="h-full rounded-3xl border border-white/70 bg-white/70 p-6 shadow-soft backdrop-blur transition-all duration-300 ease-premium hover:-translate-y-1 hover:shadow-lifted">
                  <h3 className="text-sm font-semibold text-meda-green-deep">{item.t}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-meda-ink-secondary">{item.d}</p>
                </div>
              </MotionItem>
            ))}
          </MotionStagger>
        </div>
      </section>

      {/* Trust & infrastructure */}
      <section className="bg-white py-24">
        <div className="meda-container">
          <MotionReveal>
            <SectionHeading
              align="center"
              display
              eyebrow="Trust & infrastructure"
              title={<WordReveal text="Verified information, protected data" highlight={[3]} />}
              description="MEDASTER is infrastructure for healthcare access. That means verified sources, careful data handling and integrations that keep third-party systems in sync — without inventing partnerships or certifications."
            />
          </MotionReveal>
          <MotionStagger className="mt-16 grid gap-6 md:grid-cols-2">
            {TRUST.map((item) => (
              <MotionItem key={item.t} className="h-full">
                <Card className="h-full" tilt>
                  <h3 className="text-base font-semibold text-meda-ink">{item.t}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-meda-ink-secondary">{item.d}</p>
                </Card>
              </MotionItem>
            ))}
          </MotionStagger>
        </div>
      </section>

      {/* Audience */}
      <section className="bg-meda-surface py-24">
        <div className="meda-container">
          <MotionReveal>
            <SectionHeading
              align="center"
              display
              eyebrow="Built for everyone in the chain"
              title={<WordReveal text="One platform, three points of view" highlight={[3]} />}
            />
          </MotionReveal>
          <MotionStagger className="mt-16 grid gap-6 md:grid-cols-3">
            {[
              {
                t: 'For patients & families',
                d: 'Emergency SOS, blood discovery, AI guidance and bed availability in one place.',
                href: '/register',
                cta: 'Create a patient account',
              },
              {
                t: 'For hospitals',
                d: 'Publish ward and bed status manually or connect a hospital information system, and manage staff.',
                href: '/register?role=HOSPITAL_ADMIN',
                cta: 'Register your hospital',
              },
              {
                t: 'For blood banks',
                d: 'Keep inventory current so donors and patients find the right unit at the right time.',
                href: '/register?role=BLOOD_BANK_ADMIN',
                cta: 'Register your blood bank',
              },
            ].map((card) => (
              <MotionItem key={card.t} className="h-full">
                <Card interactive className="flex h-full flex-col">
                  <h3 className="text-lg font-semibold text-meda-ink">{card.t}</h3>
                  <p className="mt-3 flex-1 text-sm leading-relaxed text-meda-ink-secondary">{card.d}</p>
                  <Link
                    href={card.href}
                    className="mt-6 inline-flex text-sm font-semibold text-meda-green-deep hover:underline"
                  >
                    {card.cta} →
                  </Link>
                </Card>
              </MotionItem>
            ))}
          </MotionStagger>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="bg-white py-24">
        <div className="meda-container grid gap-12 lg:grid-cols-[0.8fr_1.2fr]">
          <MotionReveal>
            <SectionHeading
              display
              eyebrow="FAQ"
              title={<WordReveal text="Answers before you sign up" highlight={[1]} />}
              description="If something here is unclear, our contact page reaches a real inbox — no automated promises."
            />
          </MotionReveal>
          <MotionReveal delay={100}>
            <Faq items={FAQ_ITEMS} />
          </MotionReveal>
        </div>
      </section>

      {/* Final CTA */}
      <section className="bg-meda-mesh py-24">
        <div className="meda-container">
          <MotionReveal>
            <div className="rounded-4xl border border-white/70 bg-white/85 px-8 py-14 text-center shadow-float backdrop-blur">
              <h2 className="meda-display mx-auto max-w-2xl text-3xl leading-tight text-meda-ink sm:text-4xl">
                Be ready before you ever need it
              </h2>
              <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-meda-ink-secondary">
                Set up your emergency profile in minutes. It costs nothing and takes one less worry off
                your mind.
              </p>
              <div className="mt-9 flex flex-wrap justify-center gap-3">
                <ButtonLink href="/register" size="lg" variant="primary">
                  Get started free
                </ButtonLink>
                <ButtonLink href="/how-it-works" size="lg" variant="secondary">
                  See how it works
                </ButtonLink>
              </div>
            </div>
          </MotionReveal>
        </div>
      </section>
    </>
  );
}
