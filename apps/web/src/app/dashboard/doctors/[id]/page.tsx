'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  CardTitle,
  ErrorState,
  Input,
  Select,
  Skeleton,
  Textarea,
} from '@medaster/design-system';
import {
  APPOINTMENT_MODES,
  type Appointment,
  type AppointmentActionResponse,
  type AppointmentMode,
  type DoctorDetailResponse,
} from '@medaster/shared-types';
import { api, errorMessage } from '@/lib/api';
import { formatDateTime, timeAgo } from '@/lib/format';
import {
  APPOINTMENT_STATUS_LABELS,
  appointmentModeLabel,
  appointmentStatusTone,
  verificationLabel,
} from '@/lib/labels';
import { PageHeader } from '@/components/dashboard/PageHeader';
import { ProvenanceBadge } from '@/components/dashboard/ProvenanceBadge';

const DAY_LABELS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

export default function DoctorDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;

  const [detail, setDetail] = useState<DoctorDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const [scheduledAt, setScheduledAt] = useState('');
  const [mode, setMode] = useState<AppointmentMode>('IN_PERSON');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [bookingResult, setBookingResult] = useState<AppointmentActionResponse | null>(null);
  const [bookingError, setBookingError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      setDetail(await api.getDoctor(id));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!id) return;
    let active = true;
    (async () => {
      try {
        const all = await api.listAppointments();
        if (active) setAppointments(all.filter((a) => a.doctorId === id));
      } catch {
        // Non-fatal: the booking form still works if the list cannot be loaded.
      }
    })();
    return () => {
      active = false;
    };
  }, [id]);

  async function submitBooking() {
    if (!detail || !id) return;
    if (!scheduledAt) {
      setBookingError('Choose a date and time for the appointment.');
      return;
    }
    setSubmitting(true);
    setBookingError(null);
    setBookingResult(null);
    try {
      const res = await api.createAppointment({
        doctorId: detail.doctor.id,
        scheduledAt: new Date(scheduledAt).toISOString(),
        mode,
        ...(reason.trim() ? { reason: reason.trim() } : {}),
      });
      setBookingResult(res);
      setAppointments((prev) => [res.appointment, ...prev]);
      setReason('');
      setScheduledAt('');
    } catch (err) {
      setBookingError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function cancelAppointment(appointmentId: string) {
    setCancellingId(appointmentId);
    setBookingError(null);
    try {
      const updated = await api.updateAppointmentStatus(appointmentId, { status: 'CANCELLED' });
      setAppointments((prev) => prev.map((a) => (a.id === appointmentId ? updated : a)));
    } catch (err) {
      setBookingError(errorMessage(err));
    } finally {
      setCancellingId(null);
    }
  }

  if (loading) {
    return (
      <>
        <Skeleton className="h-9 w-64" />
        <div className="mt-6 space-y-4">
          <Skeleton className="h-48" />
          <Skeleton className="h-64" />
        </div>
      </>
    );
  }

  if (error || !detail) {
    return (
      <ErrorState
        title="Could not load this doctor"
        description={error ?? 'The doctor record was not found.'}
        onRetry={() => void load()}
      />
    );
  }

  const { doctor, availability, notice } = detail;
  const address = [doctor.addressLine, doctor.city, doctor.state, doctor.postcode]
    .filter(Boolean)
    .join(', ');
  const clinicLine = [doctor.clinicName, address].filter(Boolean).join(' — ');

  return (
    <>
      <PageHeader
        title={doctor.fullName}
        description="Registration source and verification status are shown for this record. A requested appointment is not confirmed until the clinic accepts it."
      />

      <div className="mb-6">
        <p className="rounded-2xl bg-meda-surface px-4 py-3 text-xs leading-relaxed text-meda-ink-secondary">
          {notice}
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <Card>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  {doctor.isAcceptingAppointments && (
                    <Badge tone="success" dot>
                      Accepting appointments
                    </Badge>
                  )}
                  <Badge tone={doctor.registrationVerified ? 'success' : 'neutral'}>
                    {doctor.registrationVerified
                      ? 'Registration verified'
                      : 'Registration unverified'}
                  </Badge>
                  <Badge
                    tone={
                      doctor.verificationStatus === 'VERIFIED' ||
                      doctor.verificationStatus === 'PARTNER_CONFIRMED'
                        ? 'success'
                        : doctor.verificationStatus === 'REJECTED'
                          ? 'danger'
                          : 'neutral'
                    }
                  >
                    {verificationLabel(doctor.verificationStatus)}
                  </Badge>
                </div>

                {doctor.specialities.length > 0 && (
                  <p className="mt-3 text-sm font-medium text-meda-ink-secondary">
                    {doctor.specialities.join(' · ')}
                  </p>
                )}

                {clinicLine && <p className="mt-2 text-sm text-meda-ink-secondary">{clinicLine}</p>}

                <p className="mt-1 text-xs text-meda-ink-muted">
                  {doctor.yearsExperience !== null
                    ? `${doctor.yearsExperience} yrs experience`
                    : 'Experience not listed'}
                  {doctor.languages.length > 0 ? ` · Speaks ${doctor.languages.join(', ')}` : ''}
                </p>
              </div>

              <div className="text-right">
                <p className="text-2xl font-extrabold text-meda-ink">
                  {doctor.consultationFee !== null ? `₹${doctor.consultationFee}` : 'Fee on request'}
                </p>
                <p className="text-xs font-medium text-meda-ink-muted">consultation fee</p>
              </div>
            </div>

            {doctor.phone && (
              <a
                href={`tel:${doctor.phone}`}
                className="mt-4 inline-block text-sm font-semibold text-meda-green-deep hover:underline"
              >
                Call {doctor.phone}
              </a>
            )}

            <div className="mt-4 border-t border-meda-ink/8 pt-4">
              <ProvenanceBadge provenance={doctor.provenance} />
            </div>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Weekly availability</CardTitle>
            </CardHeader>
            {availability.length === 0 ? (
              <p className="text-sm text-meda-ink-secondary">
                This doctor has not published any availability slots.
              </p>
            ) : (
              <ul className="space-y-2">
                {availability.map((slot) => (
                  <li
                    key={slot.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-meda-ink/8 px-4 py-3"
                  >
                    <div>
                      <p className="text-sm font-medium text-meda-ink">
                        {DAY_LABELS[slot.dayOfWeek] ?? `Day ${slot.dayOfWeek}`}
                      </p>
                      <p className="text-xs text-meda-ink-muted">
                        {slot.startTime}–{slot.endTime} · {appointmentModeLabel(slot.mode)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-meda-ink-secondary">
                        {slot.capacity !== null ? `Capacity ${slot.capacity}` : 'Capacity not listed'}
                      </p>
                      <p className="text-[11px] text-meda-ink-muted">
                        {slot.source}
                        {slot.lastConfirmedAt ? ` · confirmed ${timeAgo(slot.lastConfirmedAt)}` : ''}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="h-fit lg:sticky lg:top-24">
            <CardHeader>
              <CardTitle>Book an appointment</CardTitle>
            </CardHeader>

            <div className="space-y-4">
              <Input
                label="Date & time"
                type="datetime-local"
                value={scheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
              />

              <Select
                label="Mode"
                value={mode}
                onChange={(e) => setMode(e.target.value as AppointmentMode)}
              >
                {APPOINTMENT_MODES.map((m) => (
                  <option key={m} value={m}>
                    {appointmentModeLabel(m)}
                  </option>
                ))}
              </Select>

              <Textarea
                label="Reason (optional)"
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Briefly describe your symptoms or reason for the visit"
              />

              <Button fullWidth loading={submitting} onClick={() => void submitBooking()}>
                Request appointment
              </Button>

              {bookingError && <p className="text-xs text-red-600">{bookingError}</p>}

              {bookingResult && (
                <div className="rounded-2xl border border-meda-ink/8 bg-meda-surface p-4">
                  <Badge tone={bookingResult.confirmedByProvider ? 'success' : 'warning'} dot>
                    {bookingResult.confirmedByProvider
                      ? 'Confirmed by provider'
                      : 'Request sent — not yet confirmed by the clinic'}
                  </Badge>
                  <p className="mt-2 text-xs leading-relaxed text-meda-ink-secondary">
                    {bookingResult.notice}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <Badge tone={appointmentStatusTone(bookingResult.appointment.status)}>
                      {APPOINTMENT_STATUS_LABELS[bookingResult.appointment.status]}
                    </Badge>
                    <span className="text-xs text-meda-ink-muted">
                      {formatDateTime(bookingResult.appointment.scheduledAt)}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Your appointments with {doctor.fullName}</CardTitle>
            </CardHeader>
            {appointments.length === 0 ? (
              <p className="text-sm text-meda-ink-secondary">
                You have no appointments with this doctor yet.
              </p>
            ) : (
              <ul className="space-y-2">
                {appointments.map((appointment) => (
                  <li
                    key={appointment.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-meda-ink/8 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone={appointmentStatusTone(appointment.status)}>
                          {APPOINTMENT_STATUS_LABELS[appointment.status]}
                        </Badge>
                        <span className="text-sm text-meda-ink">
                          {formatDateTime(appointment.scheduledAt)}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-meda-ink-muted">
                        {appointmentModeLabel(appointment.mode)}
                        {appointment.reason ? ` · ${appointment.reason}` : ''}
                      </p>
                    </div>
                    {appointment.status !== 'CANCELLED' && (
                      <Button
                        size="sm"
                        variant="outline"
                        loading={cancellingId === appointment.id}
                        onClick={() => void cancelAppointment(appointment.id)}
                      >
                        Cancel
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
