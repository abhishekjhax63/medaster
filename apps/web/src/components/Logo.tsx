import { cn } from '@medaster/design-system';

/**
 * MEDASTER brand mark — a monogram "M" whose central valley doubles as a
 * heartbeat pulse, set in a squircle tile with a champagne-gold gradient and a
 * soft gloss. Rendered inline as SVG so it stays crisp at any size.
 */
export function MedaMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'relative inline-flex items-center justify-center rounded-[13px]',
        'shadow-[0_10px_26px_-8px_rgba(169,130,47,0.7)] ring-1 ring-white/60',
        className,
      )}
    >
      <svg viewBox="0 0 48 48" className="h-full w-full" fill="none" aria-hidden>
        <defs>
          <linearGradient id="medaMarkFill" x1="5" y1="3" x2="43" y2="45" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#E4CE8F" />
            <stop offset="0.52" stopColor="#A9822F" />
            <stop offset="1" stopColor="#7A5C1C" />
          </linearGradient>
          <linearGradient id="medaMarkGloss" x1="24" y1="2" x2="24" y2="26" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.42" />
            <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>
        </defs>
        <rect x="1" y="1" width="46" height="46" rx="15" fill="url(#medaMarkFill)" />
        <rect x="1" y="1" width="46" height="46" rx="15" fill="url(#medaMarkGloss)" />
        <path
          d="M13 34V15.5l7 7 2.5-3.5 2 7 2-7 2.5 3.5 6-7V34"
          stroke="#FFFFFF"
          strokeWidth="3.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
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
  const textColor = tone === 'light' ? 'text-white' : 'text-meda-ink';
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <MedaMark className="h-10 w-10" />
      <span className="flex flex-col leading-none">
        <span className={cn('text-xl font-extrabold tracking-tight', textColor)}>MEDASTER</span>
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
