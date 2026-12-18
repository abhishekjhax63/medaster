import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AuthShell } from '@/components/auth/AuthShell';
import { LoginForm } from '@/components/auth/LoginForm';

export const metadata: Metadata = { title: 'Log in' };

export default function LoginPage() {
  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to reach your emergency profile, blood search, beds and MEDASTER AI."
    >
      <Suspense fallback={<div className="h-72 animate-pulse rounded-3xl bg-meda-surface" />}>
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
