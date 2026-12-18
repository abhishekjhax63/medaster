import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../cn.js';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  interactive?: boolean;
  padded?: boolean;
  /** Adds a subtle CSS-3D perspective lift on hover. Use sparingly. */
  tilt?: boolean;
  /** Adds a diagonal light reflection that sweeps on hover. Defaults to `true`. */
  shine?: boolean;
}

export function Card({
  className,
  interactive,
  padded = true,
  tilt,
  shine = true,
  children,
  ...rest
}: CardProps) {
  return (
    <div
      className={cn(
        'group relative isolate rounded-3xl border border-meda-ink/8 bg-white',
        'shadow-[0_1px_2px_rgba(37,35,52,0.04),0_8px_24px_rgba(37,35,52,0.06)]',
        padded && 'p-6',
        interactive &&
          'transition-all duration-300 ease-premium hover:-translate-y-1 hover:shadow-[0_18px_50px_rgba(37,35,52,0.12)] hover:border-meda-primary/30',
        tilt && 'meda-3d meda-3d-card',
        className,
      )}
      {...rest}
    >
      {shine && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10 overflow-hidden rounded-[inherit]"
        >
          <span className="absolute inset-y-0 -left-1/2 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/50 to-transparent opacity-0 transition-all duration-700 ease-premium group-hover:translate-x-[300%] group-hover:opacity-100" />
        </span>
      )}
      {children}
    </div>
  );
}

export function CardHeader({ className, children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('mb-4 flex items-start justify-between gap-3', className)} {...rest}>
      {children}
    </div>
  );
}

export function CardTitle({ className, children, ...rest }: HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3 className={cn('text-lg font-semibold tracking-tight text-meda-ink', className)} {...rest}>
      {children}
    </h3>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  align = 'left',
  display = false,
  tone = 'light',
  className,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  align?: 'left' | 'center';
  /** Renders the title in the editorial display serif. */
  display?: boolean;
  /** `dark` for cinematic bands layered over the DNA backdrop. */
  tone?: 'light' | 'dark';
  className?: string;
}) {
  const dark = tone === 'dark';
  return (
    <div className={cn('max-w-2xl', align === 'center' && 'mx-auto text-center', className)}>
      {eyebrow && (
        <span
          className={cn(
            'mb-4 inline-block rounded-full border px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] backdrop-blur',
            dark
              ? 'border-white/15 bg-white/10 text-white/80'
              : 'border-meda-ink/8 bg-white/70 text-meda-green-deep shadow-[0_6px_18px_-8px_rgba(37,35,52,0.25)]',
          )}
        >
          {eyebrow}
        </span>
      )}
      <h2
        className={cn(
          'leading-[1.1] tracking-tight',
          dark ? 'text-white' : 'text-meda-ink',
          display ? 'meda-display text-4xl sm:text-5xl' : 'text-3xl font-bold sm:text-4xl',
        )}
      >
        {title}
      </h2>
      {description && (
        <p className={cn('mt-5 text-base leading-relaxed', dark ? 'text-white/70' : 'text-meda-ink-secondary')}>
          {description}
        </p>
      )}
    </div>
  );
}
