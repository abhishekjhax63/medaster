'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button, type ButtonSize, type ButtonVariant } from '@medaster/design-system';
import { useAuth } from '@/lib/auth';
import { MedaMark } from '@/components/Logo';

export interface DemoLoginButtonProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  className?: string;
  label?: string;
}

/**
 * One-click Hackathon Demo Login.
 *
 * Authenticates the isolated demo patient in a single click — no email,
 * password or OTP — then routes straight to the patient dashboard. While the
 * session is being created it shows a short, on-brand loading veil built from
 * the MEDASTER mark. Failures (e.g. demo mode disabled, or the API
 * unreachable) are surfaced honestly instead of silently doing nothing.
 */
export function DemoLoginButton({
  variant = 'primary',
  size = 'lg',
  fullWidth,
  className,
  label = 'Hackathon Demo Login',
}: DemoLoginButtonProps) {
  const router = useRouter();
  const { demoLogin } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function startDemo() {
    setError(null);
    setBusy(true);
    try {
      await demoLogin();
      router.replace('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start the demo session.');
      setBusy(false);
    }
  }

  return (
    <>
      <Button
        type="button"
        variant={variant}
        size={size}
        fullWidth={fullWidth}
        className={className}
        loading={busy}
        onClick={startDemo}
      >
        {busy ? 'Preparing demo…' : label}
      </Button>

      {busy && (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-0 z-[110] flex flex-col items-center justify-center gap-6 bg-[radial-gradient(120%_120%_at_20%_12%,#FAF7F0_0%,#F7F0DF_42%,#F6EEE2_74%,#E6E2F2_100%)]/95 backdrop-blur-sm"
        >
          <span className="sr-only">Preparing your demo environment…</span>
          <MedaMark className="h-20 w-20 animate-pulse" />
          <span className="flex flex-col items-center">
            <span className="text-2xl font-extrabold tracking-tight text-[#17212B]">MEDASTER</span>
            <span className="mt-2 text-[11px] font-semibold uppercase tracking-[0.28em] text-meda-ink-muted">
              Preparing your demo
            </span>
          </span>
          <span className="meda-splash-track" aria-hidden>
            <span className="meda-splash-bar" />
          </span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="fixed inset-x-4 bottom-6 z-[110] mx-auto max-w-md rounded-2xl border border-red-200 bg-white/95 px-4 py-3 text-sm font-medium text-red-700 shadow-lifted backdrop-blur"
        >
          {error}
        </div>
      )}
    </>
  );
}
