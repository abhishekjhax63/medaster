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
 * Premium glossy button surfaces. Each variant is built from three stacked
 * lighting cues — a top-lit gradient, an inset bevel (bright top edge + dark
 * bottom edge) and a coloured ambient drop shadow — which together read as a
 * solid 3D pill. Every variant also carries a looping light-sweep (see
 * `ButtonOverlays`) so the surfaces feel alive across the whole product.
 */
const variants: Record<ButtonVariant, string> = {
  primary:
    'bg-[linear-gradient(180deg,#EAD79A_0%,#C9A44C_18%,#A9822F_58%,#7C5D1C_100%)] text-white font-semibold ' +
    'shadow-[inset_0_1px_0_rgba(255,255,255,0.85),inset_0_-2px_6px_rgba(84,60,10,0.5),0_2px_0_rgba(120,90,24,0.9),0_14px_34px_-10px_rgba(169,130,47,0.7)] ' +
    'hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.95),inset_0_-2px_6px_rgba(84,60,10,0.45),0_2px_0_rgba(120,90,24,0.9),0_20px_48px_-10px_rgba(169,130,47,0.8)]',
  secondary:
    'bg-[linear-gradient(180deg,#FFFFFF_0%,#F1EEFF_50%,#DCE9FF_100%)] text-meda-ink font-semibold ' +
    'shadow-[inset_0_1px_0_rgba(255,255,255,0.95),inset_0_-2px_6px_rgba(120,110,190,0.28),0_2px_0_rgba(206,204,232,0.9),0_14px_34px_-14px_rgba(120,110,190,0.55)] ' +
    'hover:shadow-[inset_0_1px_0_rgba(255,255,255,1),inset_0_-2px_6px_rgba(120,110,190,0.24),0_2px_0_rgba(206,204,232,0.9),0_20px_48px_-14px_rgba(120,110,190,0.6)]',
  accent:
    'bg-[linear-gradient(180deg,#FFF4D6_0%,#EBD79A_45%,#D3B871_100%)] text-meda-ink font-bold ' +
    'shadow-[inset_0_1px_0_rgba(255,255,255,0.95),inset_0_-2px_6px_rgba(150,120,50,0.35),0_2px_0_rgba(190,164,96,0.9),0_14px_34px_-12px_rgba(228,206,143,0.85)] ' +
    'hover:shadow-[inset_0_1px_0_rgba(255,255,255,1),inset_0_-2px_6px_rgba(150,120,50,0.3),0_2px_0_rgba(190,164,96,0.9),0_20px_48px_-12px_rgba(228,206,143,0.9)]',
  danger:
    'bg-[linear-gradient(180deg,#FF8A8E_0%,#EC5158_45%,#C02A31_100%)] text-white font-semibold ' +
    'shadow-[inset_0_1px_0_rgba(255,255,255,0.7),inset_0_-2px_6px_rgba(120,16,20,0.5),0_2px_0_rgba(150,28,33,0.9),0_14px_34px_-10px_rgba(229,72,77,0.65)] ' +
    'hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.8),inset_0_-2px_6px_rgba(120,16,20,0.45),0_2px_0_rgba(150,28,33,0.9),0_20px_48px_-10px_rgba(229,72,77,0.7)]',
  sos: 'bg-[linear-gradient(180deg,#FF7A7F_0%,#E02B2B_45%,#9E1414_100%)] text-white font-bold uppercase tracking-wide ' +
    'shadow-[inset_0_1px_0_rgba(255,255,255,0.6),inset_0_-2px_7px_rgba(90,10,10,0.55),0_2px_0_rgba(140,20,20,0.9),0_20px_52px_rgba(220,38,38,0.6)] ' +
    'hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.7),inset_0_-2px_7px_rgba(90,10,10,0.5),0_2px_0_rgba(140,20,20,0.9),0_24px_62px_rgba(220,38,38,0.66)]',
  ai: 'bg-[linear-gradient(125deg,#EFEBFF_0%,#DDEBFF_46%,#FBE3EE_100%)] text-meda-ink font-semibold ' +
    'shadow-[inset_0_1px_0_rgba(255,255,255,0.95),inset_0_-2px_6px_rgba(120,110,190,0.24),0_2px_0_rgba(210,206,236,0.9),0_14px_34px_-14px_rgba(120,110,190,0.5)] ' +
    'hover:shadow-[inset_0_1px_0_rgba(255,255,255,1),inset_0_-2px_6px_rgba(120,110,190,0.2),0_2px_0_rgba(210,206,236,0.9),0_20px_48px_-14px_rgba(120,110,190,0.55)]',
  outline:
    'bg-white/80 text-meda-ink border border-meda-ink/12 backdrop-blur shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_8px_22px_-12px_rgba(30,33,38,0.25)] hover:border-meda-primary hover:text-meda-green-deep hover:shadow-[inset_0_1px_0_rgba(255,255,255,1),0_12px_30px_-12px_rgba(169,130,47,0.4)]',
  ghost: 'bg-transparent text-meda-ink hover:bg-meda-ink/5',
};

const sizes: Record<ButtonSize, string> = {
  sm: 'h-9 px-4 text-sm',
  md: 'h-11 px-5 text-sm',
  lg: 'h-13 px-7 text-base',
};

/**
 * The 3D surface cues shared by every button: a top gloss cap, a bottom rim
 * light (so the pill reads as rounded in 3D) and a looping light-sweep that
 * continues while the button rests — plus an extra-fast sweep on hover.
 */
export function ButtonOverlays({ variant, plain }: { variant: ButtonVariant; plain?: boolean }) {
  const isFlat = variant === 'ghost' || variant === 'outline';
  const showSurfaces = !plain && !isFlat;
  return (
    <>
      {showSurfaces && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-[5%] top-[6%] h-[46%] rounded-full bg-gradient-to-b from-white/75 via-white/25 to-transparent opacity-90"
        />
      )}
      {showSurfaces && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-[10%] bottom-[5%] h-[30%] rounded-full bg-gradient-to-t from-white/30 to-transparent opacity-80"
        />
      )}
      {!plain && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-full"
        >
          <span className="absolute inset-y-0 left-0 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/60 to-transparent animate-shine-sweep" />
        </span>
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
    'hover:-translate-y-[3px] active:translate-y-[1px] active:scale-[0.97]',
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
