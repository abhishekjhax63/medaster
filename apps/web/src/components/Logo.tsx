'use client';

import { useId } from 'react';
import { cn } from '@medaster/design-system';

/**
 * MEDASTER brand mark — a flat, geometric "M" monogram.
 *
 * Two rising "care" strokes meet at a centred, softly downward apex. The
 * negative space between the legs reads as an upward pulse of connection,
 * while a single small geometric plus is cut from the apex counter as the
 * healthcare / scientific-intelligence cue (one cross, integrated by negative
 * space — never floating).
 *
 * Drawn as inline SVG so it stays crisp from 16px favicons to large hero use.
 * The legacy `glow` prop is accepted for backwards compatibility and
 * intentionally ignored: the mark is flat.
 */
export function MedaMark({ className }: { className?: string; glow?: boolean }) {
  const rawId = useId();
  const apexId = `meda-apex-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  return (
    <svg
      viewBox="0 0 64 64"
      role="img"
      aria-label="MEDASTER"
      className={cn('shrink-0', className)}
    >
      <mask id={apexId} maskUnits="userSpaceOnUse" x="0" y="0" width="64" height="64">
        <rect width="64" height="64" fill="#fff" />
        <path d="M27.5 33h9M32 28.5v9" fill="none" stroke="#000" strokeWidth={4} />
      </mask>
      <path
        d="M17 50V14l15 20 15-20v36"
        fill="none"
        stroke="#C7A45D"
        strokeWidth={9.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        mask={`url(#${apexId})`}
      />
    </svg>
  );
}

export function Logo({
  className,
  tone = 'dark',
  showTagline = false,
}: {
  className?: string;
  tone?: 'dark' | 'light';
  showTagline?: boolean;
}) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <MedaMark className="h-10 w-10" />
      <span className="flex flex-col leading-none">
        <span
          className={cn(
            'text-xl font-extrabold tracking-tight',
            tone === 'light' ? 'text-white' : 'text-[#17212B]',
          )}
        >
          MEDASTER
        </span>
        {showTagline && (
          <span
            className={cn(
              'mt-1 text-[10px] font-semibold uppercase tracking-[0.18em]',
              tone === 'light' ? 'text-white/60' : 'text-meda-ink-muted',
            )}
          >
            Healthcare · Connected Intelligently
          </span>
        )}
      </span>
    </span>
  );
}
