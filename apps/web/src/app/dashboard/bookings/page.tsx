'use client';

import { useCallback, useEffect, useState } from 'react';
import { Badge, Button, Card, EmptyState, ErrorState, Skeleton } from '@medaster/design-system';
import type { DiagnosticBooking } from '@medaster/shared-types';
import { MedasterApiError, api, errorMessage } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import {
  DIAGNOSTIC_BOOKING_STATUS_LABELS,
  collectionModeLabel,
  diagnosticBookingStatusTone,
} from '@/lib/labels';
import { PageHeader } from '@/components/dashboard/PageHeader';

type ReportView =
  | { state: 'loading' }
  | { state: 'summary'; summary: string }
  | { state: 'file' }
  | { state: 'missing' }
  | { state: 'error'; message: string };

export default function BookingsPage() {
  const [bookings, setBookings] = useState<DiagnosticBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [reports, setReports] = useState<Record<string, ReportView>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setBookings(await api.listDiagnosticBookings());
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function cancel(id: string) {
    setBusyId(id);
    try {
      const updated = await api.updateDiagnosticBookingStatus(id, { status: 'CANCELLED' });
      setBookings((prev) => prev.map((b) => (b.id === id ? updated : b)));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  async function viewReport(id: string) {
    setReports((prev) => ({ ...prev, [id]: { state: 'loading' } }));
    try {
      const report = await api.getDiagnosticReport(id);
      if (report.summary) {
        setReports((prev) => ({
          ...prev,
          [id]: { state: 'summary', summary: JSON.stringify(report.summary, null, 2) },
        }));
      } else if (report.fileDocumentId) {
        setReports((prev) => ({ ...prev, [id]: { state: 'file' } }));
      } else {
        setReports((prev) => ({ ...prev, [id]: { state: 'missing' } }));
      }
    } catch (err) {
      if (err instanceof MedasterApiError && err.status === 404) {
        setReports((prev) => ({ ...prev, [id]: { state: 'missing' } }));
      } else {
        setReports((prev) => ({
          ...prev,
          [id]: { state: 'error', message: errorMessage(err) },
        }));
      }
    }
  }

  return (
    <>
      <PageHeader
        title="My diagnostic bookings"
        description="Your lab and home-collection bookings. A total is only shown once the lab confirms it, and item prices appear only when the lab has published them."
      />

      {loading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-40" />
          ))}
        </div>
      ) : error ? (
        <ErrorState title="Could not load your bookings" description={error} onRetry={load} />
      ) : bookings.length === 0 ? (
        <Card>
          <EmptyState
            title="No diagnostic bookings yet"
            description="Book a test from the Smart Diagnostic Finder to see it here."
          />
        </Card>
      ) : (
        <ul className="space-y-4">
          {bookings.map((b) => {
            const canCancel = b.status !== 'CANCELLED' && b.status !== 'REPORT_READY';
            const report = reports[b.id];
            return (
              <li key={b.id}>
                <Card interactive={false}>
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-semibold text-meda-ink">{b.labName}</h3>
                        <Badge tone={diagnosticBookingStatusTone(b.status)}>
                          {DIAGNOSTIC_BOOKING_STATUS_LABELS[b.status]}
                        </Badge>
                      </div>
                      <p className="mt-2 text-sm text-meda-ink-secondary">
                        {formatDateTime(b.scheduledAt)} · {collectionModeLabel(b.collectionMode)}
                      </p>
                      {b.addressLine ? (
                        <p className="mt-1 text-xs text-meda-ink-muted">{b.addressLine}</p>
                      ) : null}
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-medium uppercase tracking-wide text-meda-ink-muted">
                        Total
                      </p>
                      <p className="mt-1 text-sm font-semibold text-meda-ink">
                        {b.totalAmount !== null
                          ? `${b.currency} ${b.totalAmount}`
                          : 'Confirmed by lab (not yet available)'}
                      </p>
                    </div>
                  </div>

                  {b.items.length > 0 && (
                    <ul className="mt-4 divide-y divide-meda-ink/8 border-t border-meda-ink/8">
                      {b.items.map((item) => (
                        <li
                          key={`${b.id}-${item.testId}`}
                          className="flex items-center justify-between gap-3 py-2 text-sm"
                        >
                          <span className="text-meda-ink-secondary">{item.testName}</span>
                          <span className="font-medium text-meda-ink">
                            {item.amount !== null ? `${item.currency} ${item.amount}` : 'price pending'}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-meda-ink/8 pt-4">
                    {canCancel && (
                      <Button
                        size="sm"
                        variant="outline"
                        loading={busyId === b.id}
                        onClick={() => cancel(b.id)}
                      >
                        Cancel
                      </Button>
                    )}
                    {b.status === 'REPORT_READY' && (
                      <Button
                        size="sm"
                        variant="secondary"
                        loading={report?.state === 'loading'}
                        onClick={() => viewReport(b.id)}
                      >
                        View report
                      </Button>
                    )}
                  </div>

                  {report && report.state !== 'loading' && (
                    <div className="mt-4 rounded-2xl border border-meda-ink/8 bg-meda-surface/60 p-4">
                      {report.state === 'summary' ? (
                        <pre className="overflow-x-auto whitespace-pre-wrap break-words text-xs text-meda-ink">
                          {report.summary}
                        </pre>
                      ) : report.state === 'file' ? (
                        <p className="text-sm text-meda-ink-secondary">
                          A report file was attached by the lab.
                        </p>
                      ) : report.state === 'missing' ? (
                        <p className="text-sm text-meda-ink-secondary">Report not published yet.</p>
                      ) : (
                        <p className="text-sm text-red-700">
                          {report.message ?? 'Could not load the report.'}
                        </p>
                      )}
                    </div>
                  )}
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
