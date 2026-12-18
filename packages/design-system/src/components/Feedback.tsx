import type { ReactNode } from 'react';
import { cn } from '../cn.js';
import { AnimatedNumber } from './AnimatedNumber.js';

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn('animate-pulse rounded-2xl bg-meda-ink/6', className)}
    />
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      role="status"
      aria-label="Loading"
      className={cn(
        'inline-block h-5 w-5 animate-spin rounded-full border-2 border-meda-primary border-t-transparent',
        className,
      )}
    />
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-3xl border border-dashed border-meda-ink/12 bg-meda-surface/70 px-6 py-14 text-center',
        className,
      )}
    >
      {icon && (
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-meda-green-soft text-meda-green-deep">
          {icon}
        </div>
      )}
      <h3 className="text-base font-semibold text-meda-ink">{title}</h3>
      {description && <p className="mt-1.5 max-w-sm text-sm text-meda-ink-secondary">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = 'Something went wrong',
  description,
  onRetry,
  className,
}: {
  title?: string;
  description?: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-3xl border border-meda-danger/20 bg-red-50/70 px-6 py-12 text-center',
        className,
      )}
    >
      <h3 className="text-base font-semibold text-red-700">{title}</h3>
      {description && <p className="mt-1.5 max-w-md text-sm text-red-700/80">{description}</p>}
      {onRetry && (
        <button
          onClick={onRetry}
          className="mt-5 rounded-full bg-meda-ink px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-meda-navy"
        >
          Try again
        </button>
      )}
    </div>
  );
}

/** Counts a genuine numeric statistic up once it scrolls into view. */
export function StatTile({
  label,
  value,
  hint,
  tone = 'neutral',
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  tone?: 'neutral' | 'success' | 'warning' | 'danger';
}) {
  const toneClass =
    tone === 'success'
      ? 'text-meda-green-deep'
      : tone === 'warning'
        ? 'text-amber-600'
        : tone === 'danger'
          ? 'text-meda-danger'
          : 'text-meda-ink';
  const valueClass = cn('mt-1.5 text-2xl font-bold tracking-tight', toneClass);
  return (
    <div className="rounded-2xl border border-meda-ink/8 bg-white p-4 shadow-[0_1px_2px_rgba(37,35,52,0.03)]">
      <p className="text-xs font-medium uppercase tracking-wide text-meda-ink-muted">{label}</p>
      {typeof value === 'number' ? (
        <AnimatedNumber value={value} className={valueClass} />
      ) : (
        <p className={valueClass}>{value}</p>
      )}
      {hint && <p className="mt-1 text-xs text-meda-ink-muted">{hint}</p>}
    </div>
  );
}
