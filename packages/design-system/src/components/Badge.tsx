import type { HTMLAttributes } from 'react';
import { cn } from '../cn.js';

export type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'accent' | 'navy';

const tones: Record<BadgeTone, string> = {
  neutral: 'bg-meda-surface text-meda-ink-secondary border border-meda-ink/6',
  success: 'bg-meda-green-soft text-meda-green-deep border border-meda-primary/20',
  warning: 'bg-amber-100 text-amber-800 border border-amber-200',
  danger: 'bg-red-100 text-red-700 border border-red-200',
  info: 'bg-meda-powder text-blue-700 border border-blue-200',
  accent: 'bg-meda-accent-soft text-meda-ink border border-meda-accent/40',
  navy: 'bg-meda-ink text-white border border-transparent',
};

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  dot?: boolean;
}

export function Badge({ className, tone = 'neutral', dot, children, ...rest }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold',
        tones[tone],
        className,
      )}
      {...rest}
    >
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}
