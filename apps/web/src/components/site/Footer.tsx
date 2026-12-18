import Link from 'next/link';
import { Logo } from '@/components/Logo';
import { EMERGENCY_DISCLAIMER } from '@medaster/shared-types';

const COLUMNS = [
  {
    title: 'Product',
    links: [
      { href: '/features', label: 'Features' },
      { href: '/how-it-works', label: 'How it works' },
      { href: '/technology', label: 'Technology' },
      { href: '/safety', label: 'Safety & privacy' },
      { href: '/dashboard', label: 'Dashboard' },
    ],
  },
  {
    title: 'Solutions',
    links: [
      { href: '/features#emergency', label: 'Emergency SOS' },
      { href: '/features#bloodbank', label: 'BloodBank' },
      { href: '/features#ai', label: 'MEDASTER AI' },
      { href: '/features#beds', label: 'Hospital beds' },
    ],
  },
  {
    title: 'Company',
    links: [
      { href: '/about', label: 'About MEDASTER' },
      { href: '/contact', label: 'Contact' },
      { href: '/register', label: 'Create account' },
      { href: '/login', label: 'Sign in' },
    ],
  },
  {
    title: 'Legal',
    links: [
      { href: '/privacy', label: 'Privacy Policy' },
      { href: '/terms', label: 'Terms of Use' },
      { href: '/safety', label: 'Emergency disclaimer' },
    ],
  },
];

/** Social links render only when configured — no placeholder destinations. */
const SOCIALS = [
  { env: process.env.NEXT_PUBLIC_SOCIAL_LINKEDIN, label: 'LinkedIn' },
  { env: process.env.NEXT_PUBLIC_SOCIAL_X, label: 'X' },
  { env: process.env.NEXT_PUBLIC_SOCIAL_INSTAGRAM, label: 'Instagram' },
  { env: process.env.NEXT_PUBLIC_SOCIAL_YOUTUBE, label: 'YouTube' },
].filter((s): s is { env: string; label: string } => Boolean(s.env));

export function Footer() {
  return (
    <footer className="relative overflow-hidden border-t border-meda-ink/8 bg-meda-aurora">
      <div className="meda-container py-16">
        <div className="grid gap-12 lg:grid-cols-[1.4fr_repeat(4,1fr)]">
          <div>
            <Logo showTagline />
            <p className="mt-5 max-w-xs text-sm leading-relaxed text-meda-ink-secondary">
              One connected platform for emergency response, blood availability, hospital bed
              visibility and intelligent medical guidance.
            </p>

            {SOCIALS.length > 0 && (
              <ul className="mt-6 flex flex-wrap gap-3">
                {SOCIALS.map((social) => (
                  <li key={social.label}>
                    <a
                      href={social.env}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs font-medium text-meda-ink-secondary transition-colors hover:text-meda-green-deep"
                    >
                      {social.label}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {COLUMNS.map((col) => (
            <div key={col.title}>
              <h4 className="text-xs font-semibold uppercase tracking-[0.18em] text-meda-ink-muted">
                {col.title}
              </h4>
              <ul className="mt-5 space-y-3">
                {col.links.map((link) => (
                  <li key={link.href + link.label}>
                    <Link
                      href={link.href}
                      className="text-sm text-meda-ink-secondary transition-colors hover:text-meda-green-deep"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-14 rounded-3xl border border-amber-300/60 bg-amber-50/80 p-5">
          <p className="text-xs leading-relaxed text-amber-900/90">
            <span className="font-semibold uppercase tracking-wide">Important — </span>
            {EMERGENCY_DISCLAIMER}
          </p>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-4 border-t border-meda-ink/8 pt-8 sm:flex-row sm:items-center">
          <p className="text-xs text-meda-ink-muted">
            © {new Date().getFullYear()} MEDASTER. Built as a healthcare access platform, not a
            replacement for emergency services.
          </p>
          <p className="text-xs text-meda-ink-muted">
            Location intelligence by{' '}
            <a
              href="https://www.geoapify.com/"
              target="_blank"
              rel="noreferrer"
              className="font-medium text-meda-green-deep hover:underline"
            >
              Geoapify
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
