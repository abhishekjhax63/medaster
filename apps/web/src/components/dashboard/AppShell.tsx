'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { cn, Spinner } from '@medaster/design-system';
import { Logo } from '@/components/Logo';
import { ConnectivityBanner } from '@/components/dashboard/ConnectivityBanner';
import { VoiceAssistant } from '@/components/dashboard/VoiceAssistant';
import { useAuth } from '@/lib/auth';
import { initials } from '@/lib/format';

interface NavItem {
  href: string;
  label: string;
  icon: React.ReactNode;
  roles?: string[];
}

const ICONS = {
  home: (
    <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1Z" />
  ),
  sos: <path d="M12 3v9m0 0-3.5 3.5M12 12l3.5 3.5M5 12a7 7 0 1 0 14 0 7 7 0 0 0-14 0Z" />,
  blood: <path d="M12 3s6 6.4 6 10.5A6 6 0 0 1 6 13.5C6 9.4 12 3 12 3Z" />,
  ai: <path d="M12 3a4 4 0 0 1 4 4v1a4 4 0 0 1 0 8v1a4 4 0 1 1-8 0v-1a4 4 0 0 1 0-8V7a4 4 0 0 1 4-4Z" />,
  beds: <path d="M3 17V9m0 8h18m0 0V9a3 3 0 0 0-3-3h-6v11" />,
  bell: <path d="M6 8a6 6 0 1 1 12 0c0 4 1.5 5.5 1.5 5.5h-15S6 12 6 8Zm4 9a2 2 0 0 0 4 0" />,
  user: <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm0 2c-4 0-7 2.2-7 5v1h14v-1c0-2.8-3-5-7-5Z" />,
  shield: <path d="M12 3l7 3v6c0 4.2-2.9 7.6-7 9-4.1-1.4-7-4.8-7-9V6l7-3Z" />,
  doctor: (
    <path d="M6 3v5a6 6 0 0 0 12 0V3M9 21a3 3 0 0 1 0-6h6a3 3 0 0 1 0 6M12 15v6" />
  ),
  lab: <path d="M9 3v6l-5 9a2 2 0 0 0 1.8 3h12.4A2 2 0 0 0 20 18l-5-9V3M8 3h8M7.5 14h9" />,
  calendar: <path d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1Zm0 4h16M8 3v4M16 3v4" />,
  family: <path d="M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7 1a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM3 20v-1c0-2.2 2.7-4 6-4s6 1.8 6 4v1Zm14.5 0H21v-1c0-1.6-1.4-3-3.5-3.4" />,
  map: <path d="M9 3 3 5v16l6-2m0-16 6 2m-6-2v16m6-14 6-2v16l-6 2m0-16v16m0-16-6 2" />,
  locker: <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />,
  idcard: <path d="M3 6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Zm5 5a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm-3 5h6m3-8h4m-4 3h4" />,
};

function Icon({ path, className }: { path: React.ReactNode; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn('h-5 w-5', className)}
      aria-hidden
    >
      {path}
    </svg>
  );
}

const NAV: NavItem[] = [
  { href: '/dashboard', label: 'Overview', icon: ICONS.home },
  { href: '/dashboard/emergency', label: 'Emergency SOS', icon: ICONS.sos },
  { href: '/dashboard/map', label: 'Healthcare map', icon: ICONS.map },
  { href: '/dashboard/hospitals', label: 'Hospitals & beds', icon: ICONS.beds },
  { href: '/dashboard/bloodbank', label: 'Blood Bridge', icon: ICONS.blood },
  { href: '/dashboard/doctors', label: 'Doctor Near You', icon: ICONS.doctor },
  { href: '/dashboard/diagnostics', label: 'Diagnostics', icon: ICONS.lab },
  { href: '/dashboard/bookings', label: 'Bookings', icon: ICONS.calendar },
  { href: '/dashboard/locker', label: 'Health Locker', icon: ICONS.locker },
  { href: '/dashboard/health-id', label: 'Emergency Health ID', icon: ICONS.idcard },
  { href: '/dashboard/family', label: 'Family', icon: ICONS.family },
  { href: '/dashboard/ai', label: 'MEDASTER AI', icon: ICONS.ai },
  { href: '/dashboard/notifications', label: 'Notifications', icon: ICONS.bell },
  { href: '/dashboard/profile', label: 'Profile', icon: ICONS.user },
  { href: '/dashboard/admin', label: 'Admin', icon: ICONS.shield, roles: ['PLATFORM_ADMIN'] },
];

const ROLE_LABELS: Record<string, string> = {
  PATIENT: 'Patient',
  DONOR: 'Donor',
  HOSPITAL_ADMIN: 'Hospital admin',
  HOSPITAL_STAFF: 'Hospital staff',
  BLOOD_BANK_ADMIN: 'Blood bank admin',
  LAB_ADMIN: 'Lab admin',
  DOCTOR: 'Doctor',
  PLATFORM_ADMIN: 'Platform admin',
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, profile, ready, isAuthenticated, isDemo, isSandbox, resetDemo, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (ready && !isAuthenticated) router.replace('/login');
  }, [ready, isAuthenticated, router]);

  useEffect(() => setMenuOpen(false), [pathname]);

  if (!ready || !isAuthenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-meda-surface bg-meda-aurora">
        <div className="flex flex-col items-center gap-3">
          <Spinner className="h-7 w-7" />
          <p className="text-sm text-meda-ink-secondary">Restoring your session…</p>
        </div>
      </div>
    );
  }

  const role = user?.role ?? 'PATIENT';
  const items = NAV.filter((item) => !item.roles || item.roles.includes(role));
  const displayName = profile?.fullName || user?.email || user?.phone || 'MEDASTER user';

  return (
    <div className="flex min-h-screen bg-meda-surface">
      {/* Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-72 shrink-0 flex-col border-r border-meda-ink/8 bg-white/90 backdrop-blur lg:flex">
        <div className="px-6 py-6">
          <Link href="/" aria-label="MEDASTER home">
            <Logo />
          </Link>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 pb-4">
          {items.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'group flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium transition-all duration-300 ease-premium',
                  active
                    ? 'bg-meda-green-soft text-meda-green-deep shadow-soft'
                    : 'text-meda-ink-secondary hover:bg-meda-ink/5 hover:text-meda-ink',
                )}
              >
                <Icon
                  path={item.icon}
                  className={active ? 'text-meda-green-deep' : 'text-meda-ink-muted group-hover:text-meda-ink'}
                />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-meda-ink/8 p-4">
          <div className="flex items-center gap-3 rounded-2xl bg-meda-surface p-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-meda-lavender to-meda-blush text-sm font-bold text-meda-ink">
              {initials(displayName)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-meda-ink">{displayName}</p>
              <p className="truncate text-xs text-meda-ink-muted">{ROLE_LABELS[role] ?? role}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={async () => {
              await logout();
              router.replace('/login');
            }}
            className="mt-3 w-full rounded-2xl px-4 py-2.5 text-left text-sm font-medium text-meda-ink-secondary transition hover:bg-meda-ink/5"
          >
            Sign out
          </button>
        </div>
      </aside>

      {/* Main */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 flex h-16 items-center justify-between gap-4 border-b border-meda-ink/8 bg-white/85 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation"
              onClick={() => setMenuOpen((v) => !v)}
              className="flex h-10 w-10 items-center justify-center rounded-2xl border border-meda-ink/10 text-meda-ink lg:hidden"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
              </svg>
            </button>
            <span className="text-sm font-semibold text-meda-ink lg:hidden">
              {items.find((i) => i.href === pathname)?.label ?? 'MEDASTER'}
            </span>
          </div>

          <div className="flex items-center gap-3">
            {isDemo && (
              <div className="flex items-center gap-2 rounded-full border border-meda-primary/40 bg-meda-primary-soft px-3 py-1.5">
                <span className="h-2 w-2 animate-pulse rounded-full bg-meda-primary" />
                <span className="hidden text-xs font-semibold text-meda-green-deep sm:inline">
                  {isSandbox ? 'Sandbox demo · sample data' : 'Demo mode'}
                </span>
                <button
                  type="button"
                  onClick={() => void resetDemo()}
                  className="text-xs font-semibold text-meda-ink-secondary underline-offset-2 transition hover:text-meda-ink hover:underline"
                >
                  Reset
                </button>
              </div>
            )}
            <div className="hidden items-center gap-3 sm:flex">
              <Link
                href="/dashboard/emergency"
                className="rounded-full bg-red-50 px-4 py-2 text-xs font-bold uppercase tracking-wide text-red-600 transition hover:bg-red-100"
              >
                Emergency
              </Link>
              <Link
                href="/dashboard/ai"
                className="text-sm font-medium text-meda-ink-secondary transition hover:text-meda-ink"
              >
                Ask MEDASTER AI
              </Link>
            </div>
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-meda-lavender to-meda-blush text-xs font-bold text-meda-ink sm:hidden">
              {initials(displayName)}
            </span>
          </div>
        </header>

        {menuOpen && (
          <div className="border-b border-meda-ink/8 bg-white px-3 py-3 lg:hidden">
            {items.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium',
                  pathname === item.href
                    ? 'bg-meda-green-soft text-meda-green-deep'
                    : 'text-meda-ink-secondary',
                )}
              >
                <Icon path={item.icon} />
                {item.label}
              </Link>
            ))}
            <button
              type="button"
              onClick={async () => {
                await logout();
                router.replace('/login');
              }}
              className="mt-1 w-full rounded-2xl px-4 py-3 text-left text-sm font-medium text-meda-ink-secondary"
            >
              Sign out
            </button>
          </div>
        )}

        <ConnectivityBanner />

        <main className="flex-1 bg-meda-aurora px-4 py-6 sm:px-6 sm:py-8">{children}</main>
      </div>

      <VoiceAssistant />
    </div>
  );
}
