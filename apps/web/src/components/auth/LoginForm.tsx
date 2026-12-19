'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button, Input } from '@medaster/design-system';
import { loginSchema } from '@medaster/validation';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/api';
import { PasswordInput } from './PasswordInput';

type Mode = 'password' | 'otp' | 'reset';

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const { login, verifyOtp } = useAuth();

  const [mode, setMode] = useState<Mode>('password');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [devCode, setDevCode] = useState<string | null>(null);

  const [resetSent, setResetSent] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [resetDone, setResetDone] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const reason = params.get('reason');

  function switchMode(next: Mode) {
    setMode(next);
    setError(null);
    setOtpSent(false);
    setResetSent(false);
    setResetDone(false);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (mode === 'password') {
      const parsed = loginSchema.safeParse({ identifier, password });
      if (!parsed.success) {
        setError(parsed.error.issues[0]?.message ?? 'Check your details');
        return;
      }
      setBusy(true);
      try {
        await login(parsed.data);
        router.replace('/dashboard');
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to sign in');
      } finally {
        setBusy(false);
      }
      return;
    }

    if (mode === 'reset') {
      if (!identifier.trim()) {
        setError('Enter the email or phone for your account.');
        return;
      }
      if (!resetSent) {
        setBusy(true);
        try {
          const res = await api.requestPasswordReset({ identifier: identifier.trim() });
          setResetSent(true);
          setDevCode(res.devCode ?? null);
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Could not start password reset');
        } finally {
          setBusy(false);
        }
        return;
      }
      if (newPassword.length < 8) {
        setError('Choose a password of at least 8 characters.');
        return;
      }
      setBusy(true);
      try {
        await api.confirmPasswordReset({
          identifier: identifier.trim(),
          code: otp.trim(),
          newPassword,
        });
        setResetDone(true);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not reset your password');
      } finally {
        setBusy(false);
      }
      return;
    }

    if (!otpSent) {
      setBusy(true);
      try {
        const res = await api.requestOtp({ identifier: identifier.trim(), purpose: 'LOGIN' });
        if (!res.sent && !res.devCode) {
          throw new Error('No OTP delivery provider is configured for this address. Use password sign-in or contact the platform administrator.');
        }
        setOtpSent(true);
        setDevCode(res.devCode ?? null);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not send the code');
      } finally {
        setBusy(false);
      }
      return;
    }

    setBusy(true);
    try {
      await verifyOtp({ identifier: identifier.trim(), code: otp.trim(), purpose: 'LOGIN' });
      router.replace('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid code');
    } finally {
      setBusy(false);
    }
  }

  if (mode === 'reset' && resetDone) {
    return (
      <div className="space-y-4">
        <div className="rounded-2xl border border-meda-primary/30 bg-meda-green-soft px-4 py-3 text-sm text-meda-green-deep">
          Your password has been updated. Sign in with your new password.
        </div>
        <Button type="button" fullWidth size="lg" onClick={() => switchMode('password')}>
          Back to sign in
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {reason === 'session-expired' && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Your session expired. Please sign in again.
        </div>
      )}

      {mode !== 'reset' && (
        <div className="flex rounded-full bg-meda-surface p-1">
          {(['password', 'otp'] as Mode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => switchMode(m)}
              className={`flex-1 rounded-full px-4 py-2 text-sm font-semibold transition ${
                mode === m ? 'bg-white text-meda-ink shadow-soft' : 'text-meda-ink-muted'
              }`}
            >
              {m === 'password' ? 'Password' : 'One-time code'}
            </button>
          ))}
        </div>
      )}

      {mode === 'reset' && (
        <div className="rounded-2xl bg-meda-surface px-4 py-3 text-sm text-meda-ink-secondary">
          Enter the email or phone on your account and we will send a reset code.
        </div>
      )}

      <Input
        label="Email or phone"
        placeholder="you@example.com or +919876543210"
        autoComplete="username"
        value={identifier}
        onChange={(e) => setIdentifier(e.target.value)}
        requiredMark
      />

      {mode === 'password' ? (
        <>
          <PasswordInput
            label="Password"
            autoComplete="current-password"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            requiredMark
          />
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => switchMode('reset')}
              className="text-xs font-semibold text-meda-green-deep hover:underline"
            >
              Forgot password?
            </button>
          </div>
        </>
      ) : mode === 'reset' && resetSent ? (
        <>
          <Input
            label="Reset code"
            inputMode="numeric"
            placeholder="6-digit code"
            value={otp}
            onChange={(e) => setOtp(e.target.value)}
            requiredMark
          />
          <PasswordInput
            label="New password"
            autoComplete="new-password"
            placeholder="At least 8 characters"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            requiredMark
          />
          {devCode && (
            <p className="rounded-2xl bg-meda-green-soft px-4 py-3 text-xs text-meda-green-deep">
              Demo environment — your reset code is <span className="font-bold">{devCode}</span>
            </p>
          )}
        </>
      ) : mode === 'otp' && otpSent ? (
        <>
          <Input
            label="One-time code"
            inputMode="numeric"
            placeholder="6-digit code"
            value={otp}
            onChange={(e) => setOtp(e.target.value)}
            requiredMark
          />
          {devCode && (
            <p className="rounded-2xl bg-meda-green-soft px-4 py-3 text-xs text-meda-green-deep">
              Demo environment — your code is <span className="font-bold">{devCode}</span>
            </p>
          )}
        </>
      ) : null}

      {error && (
        <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p>
      )}

      <Button type="submit" fullWidth size="lg" loading={busy}>
        {mode === 'password'
          ? 'Sign in'
          : mode === 'reset'
            ? resetSent
              ? 'Reset password'
              : 'Send reset code'
            : otpSent
              ? 'Verify and sign in'
              : 'Send me a code'}
      </Button>

      {mode === 'reset' ? (
        <p className="text-center text-sm text-meda-ink-muted">
          Remembered it?{' '}
          <button
            type="button"
            onClick={() => switchMode('password')}
            className="font-semibold text-meda-green-deep hover:underline"
          >
            Back to sign in
          </button>
        </p>
      ) : (
        <p className="text-center text-sm text-meda-ink-muted">
          New to MEDASTER?{' '}
          <Link href="/register" className="font-semibold text-meda-green-deep hover:underline">
            Create an account
          </Link>
        </p>
      )}
    </form>
  );
}
