import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AuthShell } from '@/components/auth/AuthShell';
import { RegisterForm } from '@/components/auth/RegisterForm';

export const metadata: Metadata = { title: 'Create your account' };

export default function RegisterPage() {
  return (
    <AuthShell
      title="Create your MEDASTER account"
      subtitle="One account for emergency SOS, blood search, hospital beds and medical AI."
    >
      <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-meda-surface" />}>
        <RegisterForm />
      </Suspense>
    </AuthShell>
  );
}
