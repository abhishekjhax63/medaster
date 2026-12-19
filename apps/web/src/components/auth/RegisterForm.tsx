'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button, Input, Select } from '@medaster/design-system';
import { registerSchema } from '@medaster/validation';
import { useAuth } from '@/lib/auth';
import { PasswordInput } from './PasswordInput';

type Contact = 'email' | 'phone';

const ROLES = [
  { value: 'PATIENT', label: 'Patient / family member' },
  { value: 'DONOR', label: 'Blood donor' },
] as const;

export function RegisterForm() {
  const router = useRouter();
  const params = useSearchParams();
  const { register } = useAuth();

  const initialRole = params.get('role');
  const [contact, setContact] = useState<Contact>('email');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<string>(
    initialRole && ROLES.some((r) => r.value === initialRole) ? initialRole : 'PATIENT',
  );
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const payload = {
      fullName: fullName.trim(),
      ...(contact === 'email' ? { email: email.trim() } : { phone: phone.trim() }),
      password,
      role: role as (typeof ROLES)[number]['value'],
    };

    const parsed = registerSchema.safeParse(payload);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Please check the form');
      return;
    }

    setBusy(true);
    try {
      await register(parsed.data);
      router.replace('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create your account');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <Input
        label="Full name"
        placeholder="Aarav Sharma"
        autoComplete="name"
        value={fullName}
        onChange={(e) => setFullName(e.target.value)}
        requiredMark
      />

      <div className="flex rounded-full bg-meda-surface p-1">
        {(['email', 'phone'] as Contact[]).map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setContact(c)}
            className={`flex-1 rounded-full px-4 py-2 text-sm font-semibold transition ${
              contact === c ? 'bg-white text-meda-ink shadow-soft' : 'text-meda-ink-muted'
            }`}
          >
            {c === 'email' ? 'Use email' : 'Use phone'}
          </button>
        ))}
      </div>

      {contact === 'email' ? (
        <Input
          label="Email address"
          type="email"
          placeholder="you@example.com"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          requiredMark
        />
      ) : (
        <Input
          label="Phone number"
          type="tel"
          placeholder="+919876543210"
          autoComplete="tel"
          hint="Include the country code, e.g. +91"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          requiredMark
        />
      )}

      <PasswordInput
        label="Password"
        placeholder="At least 8 characters"
        autoComplete="new-password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        hint="Use at least 8 characters."
        requiredMark
      />

      <Select label="I am signing up as" value={role} onChange={(e) => setRole(e.target.value)}>
        {ROLES.map((r) => (
          <option key={r.value} value={r.value}>
            {r.label}
          </option>
        ))}
      </Select>

      {error && (
        <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p>
      )}

      <Button type="submit" fullWidth size="lg" loading={busy}>
        Create account
      </Button>

      <p className="text-center text-xs leading-relaxed text-meda-ink-muted">
        By creating an account you agree to use MEDASTER as an assistance platform. MEDASTER does not replace
        your local emergency number.
      </p>

      <p className="text-center text-sm text-meda-ink-muted">
        Already have an account?{' '}
        <Link href="/login" className="font-semibold text-meda-green-deep hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
