'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import {
  Badge,
  Button,
  Card,
  ErrorState,
  Input,
  Select,
  Skeleton,
  Textarea,
  cn,
} from '@medaster/design-system';
import {
  COLLECTION_MODES,
  type CollectionMode,
  type DiagnosticBookingActionResponse,
  type DiagnosticLab,
  type DiagnosticTest,
  type ProviderTestPrice,
} from '@medaster/shared-types';
import { api, errorMessage } from '@/lib/api';
import { timeAgo } from '@/lib/format';
import { collectionModeLabel, PRICE_STATUS_LABELS, priceStatusTone } from '@/lib/labels';
import { PageHeader } from '@/components/dashboard/PageHeader';
import { ProvenanceBadge } from '@/components/dashboard/ProvenanceBadge';

/** A lab test can be returned without a published price — never invented. */
interface LabTestRow extends DiagnosticTest {
  price: ProviderTestPrice | null;
}

export default function DiagnosticLabPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id ?? '';

  const [lab, setLab] = useState<DiagnosticLab | null>(null);
  const [tests, setTests] = useState<LabTestRow[]>([]);
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [scheduledAt, setScheduledAt] = useState('');
  const [collectionMode, setCollectionMode] = useState<CollectionMode>('LAB_VISIT');
  const [addressLine, setAddressLine] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [result, setResult] = useState<DiagnosticBookingActionResponse | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.getDiagnosticLab(id);
      setLab(res.lab);
      setTests(res.tests);
      setNotice(res.notice);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  function toggle(testId: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(testId)) next.delete(testId);
      else next.add(testId);
      return next;
    });
  }

  async function onSubmit() {
    setFormError(null);
    if (selected.size === 0) {
      setFormError('Select at least one test.');
      return;
    }
    if (!scheduledAt) {
      setFormError('Choose a date and time.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.createDiagnosticBooking({
        labId: id,
        testIds: [...selected],
        scheduledAt: new Date(scheduledAt).toISOString(),
        collectionMode,
        ...(collectionMode === 'HOME_COLLECTION' && addressLine.trim()
          ? { addressLine: addressLine.trim() }
          : {}),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      });
      setResult(res);
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <>
        <Skeleton className="h-8 w-1/3" />
        <Skeleton className="mt-4 h-40" />
        <Skeleton className="mt-4 h-64" />
      </>
    );
  }

  if (error || !lab) {
    return (
      <ErrorState
        title="Could not load this lab"
        description={error ?? 'This lab could not be found.'}
        onRetry={load}
      />
    );
  }

  const address = [lab.addressLine, lab.city, lab.state, lab.postcode]
    .filter(Boolean)
    .join(', ');

  return (
    <>
      <PageHeader
        title={lab.name}
        description="Book lab tests only where a published price exists. Prices without a verified source are shown as 'not published' and are never estimated."
      />

      <Card>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-sm text-meda-ink-secondary">{address || 'Address not published'}</p>
            <p className="mt-1 text-xs text-meda-ink-muted">
              {lab.homeCollectionAvailable
                ? `Home collection available${
                    lab.homeCollectionFee !== null ? ` · fee ${lab.homeCollectionFee}` : ''
                  }`
                : 'Lab visit only'}
            </p>
            {lab.accreditations.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {lab.accreditations.map((a) => (
                  <span
                    key={a}
                    className="rounded-full border border-meda-ink/10 px-2.5 py-1 text-[11px] text-meda-ink-secondary"
                  >
                    {a}
                  </span>
                ))}
              </div>
            )}
          </div>
          <div className="text-right">
            {lab.phone ? (
              <a
                href={`tel:${lab.phone}`}
                className="text-sm font-semibold text-meda-green-deep hover:underline"
              >
                {lab.phone}
              </a>
            ) : (
              <span className="text-xs text-meda-ink-muted">Phone not published</span>
            )}
          </div>
        </div>
        <div className="mt-4 border-t border-meda-ink/8 pt-4">
          <ProvenanceBadge provenance={lab.provenance} />
        </div>
      </Card>

      <p className="mt-6 rounded-2xl bg-meda-surface px-4 py-3 text-xs leading-relaxed text-meda-ink-secondary">
        {notice}
      </p>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
        <Card>
          <h2 className="font-display text-lg font-semibold text-meda-ink">Available tests</h2>
          <p className="mt-1 text-xs text-meda-ink-muted">Select one or more tests to book.</p>
          {tests.length === 0 ? (
            <p className="mt-4 text-sm text-meda-ink-secondary">
              No tests are listed for this lab yet.
            </p>
          ) : (
            <ul className="mt-4 space-y-3">
              {tests.map((t) => {
                const amount = t.price?.amount;
                const hasAmount = typeof amount === 'number' && Number.isFinite(amount);
                const checked = selected.has(t.id);
                const meta = [
                  t.sampleType ? `Sample: ${t.sampleType}` : null,
                  t.fastingRequired ? 'Fasting required' : 'No fasting',
                  t.reportTatHours !== null ? `Report in ~${t.reportTatHours}h` : null,
                ]
                  .filter(Boolean)
                  .join(' · ');
                return (
                  <li key={t.id}>
                    <label
                      className={cn(
                        'flex cursor-pointer items-start gap-3 rounded-2xl border p-4',
                        checked ? 'border-meda-primary/40 bg-meda-green-soft/40' : 'border-meda-ink/10',
                      )}
                    >
                      <input
                        type="checkbox"
                        className="mt-1 h-4 w-4 rounded border-meda-ink/30 text-meda-primary focus:ring-meda-primary"
                        checked={checked}
                        onChange={() => toggle(t.id)}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-meda-ink">{t.name}</span>
                          {t.category ? (
                            <span className="text-xs text-meda-ink-muted">{t.category}</span>
                          ) : null}
                        </div>
                        {meta && <p className="mt-1 text-xs text-meda-ink-muted">{meta}</p>}
                        <div className="mt-2">
                          {hasAmount && t.price ? (
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-semibold text-meda-ink">
                                {t.price.currency} {amount}
                              </span>
                              <Badge tone={priceStatusTone(t.price.verificationStatus)}>
                                {PRICE_STATUS_LABELS[t.price.verificationStatus] ??
                                  t.price.verificationStatus}
                              </Badge>
                              <span className="text-[11px] text-meda-ink-muted">
                                captured {timeAgo(t.price.capturedAt)}
                              </span>
                            </div>
                          ) : (
                            <span className="text-sm italic text-meda-ink-muted">
                              Price not published
                            </span>
                          )}
                        </div>
                      </div>
                    </label>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card className="h-fit lg:sticky lg:top-24">
          <h2 className="font-display text-lg font-semibold text-meda-ink">Book a visit</h2>
          <div className="mt-5 space-y-4">
            <Input
              label="Scheduled at"
              type="datetime-local"
              value={scheduledAt}
              onChange={(e) => setScheduledAt(e.target.value)}
            />
            <Select
              label="Collection mode"
              value={collectionMode}
              onChange={(e) => setCollectionMode(e.target.value as CollectionMode)}
            >
              {COLLECTION_MODES.map((m) => (
                <option key={m} value={m}>
                  {collectionModeLabel(m)}
                </option>
              ))}
            </Select>
            {collectionMode === 'HOME_COLLECTION' && (
              <Textarea
                label="Collection address"
                value={addressLine}
                onChange={(e) => setAddressLine(e.target.value)}
                placeholder="Full address for home sample collection"
              />
            )}
            <Textarea
              label="Notes (optional)"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Anything the lab should know"
            />
            {formError && <p className="text-xs font-medium text-red-600">{formError}</p>}
            <Button fullWidth loading={submitting} onClick={onSubmit}>
              {selected.size > 0
                ? `Book ${selected.size} test${selected.size === 1 ? '' : 's'}`
                : 'Book tests'}
            </Button>
          </div>

          {result && (
            <div className="mt-5 space-y-3 border-t border-meda-ink/8 pt-5">
              <Badge tone={result.confirmedByProvider ? 'success' : 'warning'} dot>
                {result.confirmedByProvider
                  ? 'Confirmed by lab'
                  : 'Request sent — not yet confirmed by the lab'}
              </Badge>
              <p className="rounded-2xl bg-meda-surface px-4 py-3 text-xs leading-relaxed text-meda-ink-secondary">
                {result.notice}
              </p>
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-meda-ink-muted">
                  Total
                </p>
                <p className="mt-1 text-sm font-semibold text-meda-ink">
                  {result.booking.totalAmount !== null
                    ? `${result.booking.currency} ${result.booking.totalAmount}`
                    : 'Total confirmed by lab (not yet available)'}
                </p>
              </div>
            </div>
          )}
        </Card>
      </div>
    </>
  );
}
