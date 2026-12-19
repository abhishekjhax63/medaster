'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { cn } from '@medaster/design-system';
import { Logo } from '@/components/Logo';
import { ButtonLink } from '@/components/site/ButtonLink';
import { DemoLoginButton } from '@/components/auth/DemoLoginButton';
import { useAuth } from '@/lib/auth';

const LINKS = [
  { href: '/', label: 'Home' },
  { href: '/about', label: 'About' },
  { href: '/features', label: 'Solutions' },
  { href: '/technology', label: 'Technology' },
  { href: '/how-it-works', label: 'How it works' },
  { href: '/contact', label: 'Contact' },
];

export function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const { isAuthenticated, ready } = useAuth();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => setOpen(false), [pathname]);

  return (
    <header className={cn('sticky top-0 z-50 w-full transition-all duration-300', scrolled ? 'pt-2' : 'pt-4')}>
      <div className="meda-container">
        <nav
          className={cn(
            'flex h-16 items-center justify-between gap-4 rounded-full border px-3 transition-all duration-300 sm:px-4',
            scrolled
              ? 'meda-glass-strong border-meda-ink/8 shadow-soft'
              : 'border-white/50 bg-white/55 backdrop-blur-md',
          )}
        >
          <Link href="/" aria-label="MEDASTER home" className="pl-1">
            <Logo />
          </Link>

          <div className="hidden items-center gap-1 lg:flex">
            {LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  'rounded-full px-4 py-2 text-sm font-medium transition-colors',
                  pathname === link.href
                    ? 'bg-meda-green-soft text-meda-green-deep'
                    : 'text-meda-ink-secondary hover:bg-meda-ink/5 hover:text-meda-ink',
                )}
              >
                {link.label}
              </Link>
            ))}
          </div>

          <div className="hidden items-center gap-2 lg:flex">
            {ready && isAuthenticated ? (
              <ButtonLink href="/dashboard" size="sm" variant="primary">
                Open dashboard
              </ButtonLink>
            ) : (
              <>
                <DemoLoginButton size="sm" variant="secondary" label="Hackathon Demo" />
                <ButtonLink href="/login" size="sm" variant="ghost">
                  Sign in
                </ButtonLink>
                <ButtonLink href="/register" size="sm" variant="primary">
                  Get started
                </ButtonLink>
              </>
            )}
          </div>

          <button
            type="button"
            aria-label="Toggle navigation"
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
            className="flex h-11 w-11 items-center justify-center rounded-full border border-meda-ink/10 bg-white/70 lg:hidden"
          >
            <span className="relative block h-3.5 w-5">
              <span
                className={cn(
                  'absolute left-0 top-0 h-0.5 w-5 rounded bg-meda-ink transition-all',
                  open && 'top-1.5 rotate-45',
                )}
              />
              <span
                className={cn(
                  'absolute left-0 top-1.5 h-0.5 w-5 rounded bg-meda-ink transition-all',
                  open && 'opacity-0',
                )}
              />
              <span
                className={cn(
                  'absolute left-0 top-3 h-0.5 w-5 rounded bg-meda-ink transition-all',
                  open && 'top-1.5 -rotate-45',
                )}
              />
            </span>
          </button>
        </nav>

        {open && (
          <div className="mt-2 overflow-hidden rounded-3xl border border-meda-ink/8 meda-glass-strong p-3 shadow-soft lg:hidden">
            <div className="flex flex-col gap-1">
              {LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className={cn(
                    'rounded-2xl px-4 py-3 text-sm font-medium transition-colors',
                    pathname === link.href
                      ? 'bg-meda-green-soft text-meda-green-deep'
                      : 'text-meda-ink-secondary hover:bg-meda-ink/5',
                  )}
                >
                  {link.label}
                </Link>
              ))}
            </div>
            <div className="mt-2 flex gap-2">
              <ButtonLink href="/login" variant="secondary" size="md" fullWidth>
                Sign in
              </ButtonLink>
              <ButtonLink href="/register" variant="primary" size="md" fullWidth>
                Get started
              </ButtonLink>
            </div>
            <DemoLoginButton variant="accent" size="md" fullWidth className="mt-2" label="Hackathon Demo Login" />
          </div>
        )}
      </div>
    </header>
  );
}
