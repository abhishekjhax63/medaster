'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Badge, Button, Card, Input, Spinner, cn } from '@medaster/design-system';
import type { PublicEmergencyHealthId } from '@medaster/shared-types';
import { api, errorMessage } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { Logo } from '@/components/Logo';

type State =
  | { kind: 'loading' }
  | { kind: 'found'; record: PublicEmergencyHealthId }
  | { kind: 'pin'; incorrect: boolean }
  | { kind: 'unavailable'; message: string }
  | { kind: 'error'; message: string };

export default function HealthIdResolvePage() {
  const params = useParams<{ token: string }>();
  const token = params?.token ?? '';

  const [state, setState] = useState<State>({ kind: 'loading' });
  const [pin, setPin] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const resolve = useCallback(
    async (withPin?: string) => {
      if (!token) {
        setState({ kind: 'unavailable', message: 'This link is missing its Health ID token.' });
        return;
      }
      if (withPin) setSubmitting(true);
      else setState({ kind: 'loading' });
      try {
        const res = await api.resolveHealthId(token, withPin);
        if (res.found && res.record) {
          setState({ kind: 'found', record: res.record });
          return;
        }
        if (res.reason === 'PIN_REQUIRED' || res.reason === 'PIN_INCORRECT') {
          setState({ kind: 'pin', incorrect: res.reason === 'PIN_INCORRECT' });
          return;
        }
        setState({
          kind: 'unavailable',
          message:
            res.reason === 'EXPIRED'
              ? 'This Emergency Health ID has expired.'
              : res.reason === 'INACTIVE'
                ? 'This Emergency Health ID is not currently active.'
                : 'No active Emergency Health ID matches this link.',
        });
      } catch (err) {
        setState({ kind: 'error', message: errorMessage(err) });
      } finally {
        setSubmitting(false);
      }
    },
    [token],
  );

  useEffect(() => {
    void resolve();
  }, [resolve]);

  return (
    <div className="min-h-screen bg-meda-surface bg-meda-aurora px-4 py-10 sm:py-16">
      <div className="mx-auto w-full max-w-2xl">
        <div className="mb-6 flex items-center justify-center">
          <Logo />
        </div>

        <div className="mb-4 rounded-2xl border border-meda-ink/10 bg-white/70 px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-meda-ink-secondary">
          Emergency Health ID
        </div>

        {state.kind === 'loading' && (
          <Card className="flex flex-col items-center gap-3 py-14">
            <Spinner className="h-7 w-7" />
            <p className="text-sm text-meda-ink-secondary">Resolving emergency summary…</p>
          </Card>
        )}

        {state.kind === 'pin' && (
          <Card>
            <h1 className="font-display text-xl font-semibold text-meda-ink">PIN required</h1>
            <p className="mt-2 text-sm text-meda-ink-secondary">
              This Emergency Health ID is protected. Enter the PIN shown on the patient&apos;s card to
              view the medical summary.
            </p>
            <div className="mt-5 space-y-4">
              <Input
                label="Access PIN"
                value={pin}
                inputMode="numeric"
                autoFocus
                onChange={(e) => setPin(e.target.value)}
                placeholder="4–8 digits"
              />
              {state.incorrect && <p className="text-xs text-red-600">Incorrect PIN. Please try again.</p>}
              <Button
                fullWidth
                loading={submitting}
                disabled={!pin.trim()}
                onClick={() => void resolve(pin.trim())}
              >
                View medical summary
              </Button>
            </div>
          </Card>
        )}

        {state.kind === 'unavailable' && (
          <Card className="text-center">
            <h1 className="font-display text-xl font-semibold text-meda-ink">Health ID unavailable</h1>
            <p className="mt-2 text-sm text-meda-ink-secondary">{state.message}</p>
            <p className="mt-4 text-xs text-meda-ink-muted">
              In a life-threatening emergency, always call your local emergency number (112 in India)
              directly.
            </p>
          </Card>
        )}

        {state.kind === 'error' && (
          <Card className="text-center">
            <h1 className="font-display text-xl font-semibold text-meda-ink">Could not resolve</h1>
            <p className="mt-2 text-sm text-meda-ink-secondary">{state.message}</p>
            <div className="mt-5">
              <Button onClick={() => void resolve()}>Try again</Button>
            </div>
          </Card>
        )}

        {state.kind === 'found' && <HealthIdCard record={state.record} />}
      </div>
    </div>
  );
}

function HealthIdCard({ record }: { record: PublicEmergencyHealthId }) {
  return (
    <Card className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-meda-ink-muted">
            Patient
          </p>
          <h1 className="font-display text-2xl font-bold text-meda-ink">
            {record.displayName ?? 'Not provided'}
          </h1>
        </div>
        <Badge tone="danger">Emergency summary</Badge>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Blood group" value={record.bloodGroup ?? '—'} highlight />
        <Field label="Organ donor" value={record.organDonor ? 'Yes' : 'No'} />
        <Field
          label="Allergies"
          value={record.allergies.length ? record.allergies.join(', ') : 'None recorded'}
        />
        <Field
          label="Chronic conditions"
          value={record.conditions.length ? record.conditions.join(', ') : 'None recorded'}
        />
        <Field
          label="Current medications"
          value={record.medications.length ? record.medications.join(', ') : 'None recorded'}
        />
        <Field label="Last updated" value={formatDateTime(record.updatedAt)} />
      </div>

      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-meda-ink-muted">
          Emergency contacts
        </p>
        {record.contacts.length === 0 ? (
          <p className="mt-2 text-sm text-meda-ink-secondary">No contacts shared.</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {record.contacts.map((c, i) => (
              <li
                key={`${c.phone}-${i}`}
                className="flex items-center justify-between gap-4 rounded-2xl bg-meda-surface px-4 py-3"
              >
                <span className="text-sm font-medium text-meda-ink">
                  {c.name}
                  {c.relationship ? (
                    <span className="text-meda-ink-muted"> · {c.relationship}</span>
                  ) : null}
                </span>
                <a href={`tel:${c.phone}`} className="text-sm font-semibold text-meda-green-deep">
                  {c.phone}
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>

      <p className={cn('rounded-2xl bg-meda-surface px-4 py-3 text-xs leading-relaxed text-meda-ink-muted')}>
        {record.notice}
      </p>
    </Card>
  );
}

function Field({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className="rounded-2xl border border-meda-ink/10 px-4 py-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-meda-ink-muted">{label}</p>
      <p className={cn('mt-1 text-sm', highlight ? 'text-lg font-bold text-meda-ink' : 'text-meda-ink-secondary')}>
        {value}
      </p>
    </div>
  );
}
