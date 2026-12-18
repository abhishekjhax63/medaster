'use client';

import { useEffect, useState } from 'react';
import { cn } from '@medaster/design-system';
import { MedaMark } from '@/components/Logo';

/** Keep the splash up long enough to read, but never stall the site. */
const MIN_VISIBLE_MS = 600;
const MAX_VISIBLE_MS = 1600;
const EXIT_MS = 500;

/**
 * Full-screen branded splash shown while the site boots. It is rendered on the
 * server too, so the first paint is already branded (no flash of the site).
 * Once the window has loaded it fades out and removes itself from the DOM.
 */
export function Preloader() {
  const [visible, setVisible] = useState(true);
  const [removed, setRemoved] = useState(false);

  useEffect(() => {
    const startedAt = Date.now();
    let hideTimer: number | undefined;
    let removeTimer: number | undefined;

    const finish = () => {
      const remaining = Math.max(0, MIN_VISIBLE_MS - (Date.now() - startedAt));
      hideTimer = window.setTimeout(() => {
        setVisible(false);
        removeTimer = window.setTimeout(() => setRemoved(true), EXIT_MS);
      }, remaining);
    };

    const failsafe = window.setTimeout(finish, MAX_VISIBLE_MS);
    if (document.readyState === 'complete') {
      finish();
    } else {
      window.addEventListener('load', finish, { once: true });
    }

    return () => {
      window.clearTimeout(hideTimer);
      window.clearTimeout(removeTimer);
      window.clearTimeout(failsafe);
      window.removeEventListener('load', finish);
    };
  }, []);

  // Lock scrolling behind the splash so the page does not shift while it shows.
  useEffect(() => {
    document.body.style.overflow = visible ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [visible]);

  if (removed) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'fixed inset-0 z-[100] flex items-center justify-center overflow-hidden transition-opacity duration-500 ease-out',
        visible ? 'opacity-100' : 'pointer-events-none opacity-0',
      )}
      style={{
        background:
          'radial-gradient(120% 120% at 20% 12%, #FAF7F0 0%, #F7F0DF 42%, #F6EEE2 74%, #E6E2F2 100%)',
      }}
    >
      <span className="sr-only">Loading MEDASTER…</span>

      <span
        aria-hidden
        className="pointer-events-none absolute -left-24 top-8 h-72 w-72 rounded-full bg-[#F7F0DF] opacity-70 blur-3xl"
      />
      <span
        aria-hidden
        className="pointer-events-none absolute -right-20 bottom-0 h-80 w-80 rounded-full bg-[#E6E2F2] opacity-70 blur-3xl"
      />

      <div className="meda-splash-enter relative flex flex-col items-center gap-6 px-6 text-center">
        <span className="relative">
          <span
            aria-hidden
            className="absolute inset-0 -z-10 scale-150 rounded-full bg-[#A9822F] opacity-20 blur-2xl"
          />
          <MedaMark className="h-[84px] w-[84px]" />
        </span>

        <span className="flex flex-col items-center">
          <span className="text-3xl font-extrabold tracking-tight text-meda-ink">MEDASTER</span>
          <span className="mt-2 text-[11px] font-semibold uppercase tracking-[0.28em] text-meda-ink-muted">
            Healthcare · Connected Intelligently
          </span>
        </span>

        <span className="meda-splash-track" aria-hidden>
          <span className="meda-splash-bar" />
        </span>
      </div>
    </div>
  );
}
