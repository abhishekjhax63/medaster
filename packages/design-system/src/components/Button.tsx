import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { cn } from '../cn.js';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'ghost'
  | 'accent'
  | 'danger'
  | 'outline'
  | 'sos'
  | 'ai';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
  /** Removes the gloss + light-sweep overlays (for dense toolbars / tables). */
  plain?: boolean;
}

/**
 * Premium glossy button surfaces. Each variant carries its own gradient
 * lighting; all share a gloss highlight and a light sweep on hover so every
 * button across MEDASTER feels like part of one product.
 */
const variants: Record<ButtonVariant, string> = {
  primary:
    'bg-[linear-gradient(180deg,#C9A44C_0%,#A9822F_55%,#8A6A22_100%)] text-white font-semibold shadow-[0_10px_30px_-8px_rgba(169,130,47,0.55)] hover:shadow-[0_18px_46px_-10px_rgba(169,130,47,0.6)]',
  secondary:
    'bg-[linear-gradient(180deg,#FFFFFF_0%,#EDE9FF_52%,#DDEBFF_100%)] text-meda-ink font-semibold border border-white/70 shadow-[0_10px_30px_-12px_rgba(120,110,190,0.45)] hover:shadow-[0_18px_46px_-14px_rgba(120,110,190,0.5)]',
  accent:
    'bg-[linear-gradient(180deg,#F3E4BE_0%,#E4CE8F_55%,#D3B871_100%)] text-meda-ink font-bold shadow-[0_10px_30px_-10px_rgba(228,206,143,0.7)]',
  danger:
    'bg-[linear-gradient(180deg,#F0555A_0%,#E5484D_55%,#C93A3F_100%)] text-white font-semibold shadow-[0_10px_30px_-8px_rgba(229,72,77,0.5)] hover:shadow-[0_18px_46px_-10px_rgba(229,72,77,0.55)]',
  sos: 'bg-[linear-gradient(180deg,#F0555A_0%,#DC2626_60%,#B91C1C_100%)] text-white font-bold uppercase tracking-wide shadow-[0_18px_50px_rgba(220,38,38,0.5)] hover:shadow-[0_22px_60px_rgba(220,38,38,0.55)]',
  ai: 'bg-[linear-gradient(120deg,#E9E5FF_0%,#DDEBFF_50%,#F8E1EC_100%)] text-meda-ink border border-white/70 font-semibold shadow-[0_10px_30px_-12px_rgba(120,110,190,0.4)] hover:shadow-[0_18px_46px_-14px_rgba(120,110,190,0.45)]',
  outline:
    'bg-white/70 text-meda-ink border border-meda-ink/12 backdrop-blur hover:border-meda-primary hover:text-meda-green-deep hover:shadow-soft',
  ghost: 'bg-transparent text-meda-ink hover:bg-meda-ink/5',
};

const sizes: Record<ButtonSize, string> = {
  sm: 'h-9 px-4 text-sm',
  md: 'h-11 px-5 text-sm',
  lg: 'h-13 px-7 text-base',
};

/** Overlay spans shared by every button surface (gloss + light sweep). */
export function ButtonOverlays({ variant, plain }: { variant: ButtonVariant; plain?: boolean }) {
  const showGloss = !plain && variant !== 'ghost' && variant !== 'outline';
  return (
    <>
      {showGloss && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-1/2 rounded-t-full bg-gradient-to-b from-white/35 to-transparent opacity-80"
        />
      )}
      {!plain && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-0 -left-1/3 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/45 to-transparent transition-transform duration-700 ease-premium group-hover:translate-x-[440%]"
        />
      )}
    </>
  );
}

/**
 * Returns the full class string for a button surface. Use this on `<Link>` (or
 * any anchor) so link CTAs match `<Button>` exactly — the single source of
 * truth for every button style across MEDASTER.
 */
export function buttonClasses({
  variant = 'primary',
  size = 'md',
  plain,
  fullWidth,
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  plain?: boolean;
  fullWidth?: boolean;
  className?: string;
} = {}): string {
  return cn(
    'group relative isolate inline-flex select-none items-center justify-center gap-2 overflow-hidden rounded-full transition-all duration-300 ease-premium',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meda-primary focus-visible:ring-offset-2',
    'hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.97]',
    'disabled:opacity-50 disabled:pointer-events-none',
    variants[variant],
    sizes[size],
    fullWidth && 'w-full',
    className,
  );
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    className,
    variant = 'primary',
    size = 'md',
    loading,
    fullWidth,
    plain,
    children,
    disabled,
    ...rest
  },
  ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={buttonClasses({ variant, size, plain, fullWidth, className })}
      {...rest}
    >
      <ButtonOverlays variant={variant} plain={plain} />
      <span className="relative z-10 inline-flex items-center gap-2">
        {loading && (
          <span
            aria-hidden
            className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
          />
        )}
        {children}
      </span>
    </button>
  );
});
