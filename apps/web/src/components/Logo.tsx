import Image from 'next/image';
import { cn } from '@medaster/design-system';

/**
 * MEDASTER brand mark — the glossy champagne-gold "M" emblem with a heartbeat
 * pulse and a medical cross. The source artwork is a circular emblem; it is
 * cropped into a circle and lit by a soft breathing halo so it reads as a
 * premium 3D badge at any size.
 */
export function MedaMark({
  className,
  glow = true,
}: {
  className?: string;
  glow?: boolean;
}) {
  return (
    <span className={cn('relative isolate inline-flex items-center justify-center', className)}>
      {glow && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-full bg-[radial-gradient(circle_at_50%_50%,rgba(201,164,76,0.6),transparent_68%)] blur-md animate-brand-glow"
        />
      )}
      <span className="relative h-full w-full overflow-hidden rounded-full ring-1 ring-meda-primary/25 shadow-[0_10px_26px_-8px_rgba(169,130,47,0.6),inset_0_1px_0_rgba(255,255,255,0.5)]">
        <Image
          src="/logo-medaster.png"
          alt="MEDASTER"
          fill
          sizes="128px"
          priority
          className="scale-[1.22] object-cover"
        />
      </span>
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
