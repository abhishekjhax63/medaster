import Link from 'next/link';
import { Logo } from '@/components/Logo';
import { DemoLoginButton } from '@/components/auth/DemoLoginButton';
import { ServiceStatusNotice } from '@/components/auth/ServiceStatusNotice';
import { EMERGENCY_DISCLAIMER } from '@medaster/shared-types';

/** Split-screen shell used by the login and register pages. */
export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      {/* Brand panel — atmospheric pastel */}
      <aside className="relative hidden overflow-hidden bg-meda-hero lg:flex lg:flex-col lg:justify-between">
        <div aria-hidden className="pointer-events-none absolute -left-16 top-24 h-56 w-56 rounded-full bg-white/50 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute bottom-10 right-0 h-64 w-64 rounded-full bg-meda-blush/70 blur-3xl" />

        <div className="relative p-12">
          <Link href="/" aria-label="MEDASTER home">
            <Logo showTagline />
          </Link>
        </div>

        <div className="relative max-w-md p-12">
          <h2 className="font-display text-4xl font-semibold leading-[1.1] tracking-tight text-meda-ink">
            Your health, your safety, <span className="italic text-meda-green-deep">one</span> connected
            platform.
          </h2>
          <p className="mt-5 text-sm leading-relaxed text-meda-ink-secondary">
            Emergency SOS, real-time blood availability, hospital bed status and an AI medical
            assistant — together, in one account.
          </p>

          <ul className="mt-9 space-y-3">
            {[
              'A 30-second cancellable SOS with SMS alerts to your contacts',
              'Blood search that respects how fresh the stock actually is',
              'Bed availability labelled with its real source',
              'An AI assistant that never diagnoses or prescribes',
            ].map((item) => (
              <li key={item} className="flex gap-3 text-sm text-meda-ink-secondary">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/80 text-meda-green-deep ring-1 ring-meda-green-deep/15">
                  <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none">
                    <path d="m5 13 4 4L19 7" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                  </svg>
                </span>
                {item}
              </li>
            ))}
          </ul>
        </div>

        <p className="relative max-w-md p-12 pt-0 text-[11px] leading-relaxed text-meda-ink-muted">
          {EMERGENCY_DISCLAIMER}
        </p>
      </aside>

      {/* Form panel */}
      <main className="flex items-center justify-center bg-white px-5 py-12 sm:px-10">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <Link href="/" aria-label="MEDASTER home">
              <Logo />
            </Link>
          </div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-meda-ink sm:text-4xl">
            {title}
          </h1>
          <p className="mt-2 text-sm text-meda-ink-secondary">{subtitle}</p>
          <div className="mt-8">
            <ServiceStatusNotice />
            {children}
          </div>

          <div className="mt-8 rounded-3xl border border-dashed border-meda-primary/40 bg-meda-surface/60 p-5">
            <div className="flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-meda-ink-muted">
              <span className="h-px flex-1 bg-meda-ink/10" />
              Judges &amp; reviewers
              <span className="h-px flex-1 bg-meda-ink/10" />
            </div>
            <p className="mt-3 text-xs leading-relaxed text-meda-ink-secondary">
              Skip sign-up and enter the isolated <strong className="font-semibold text-meda-ink">Hackathon
              Demo</strong> environment — clearly-labelled sample data only, no real patient records and no
              real alerts.
            </p>
            <DemoLoginButton fullWidth size="md" className="mt-4" />
          </div>

          {footer && <div className="mt-6 text-sm text-meda-ink-secondary">{footer}</div>}
        </div>
      </main>
    </div>
  );
}
