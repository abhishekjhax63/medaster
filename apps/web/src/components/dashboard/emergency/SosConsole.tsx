'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Badge, Button, Card } from '@medaster/design-system';
import {
  EMERGENCY_COUNTDOWN_SECONDS,
  type EmergencyProfile,
  type EmergencyTriggerResult,
} from '@medaster/shared-types';
import { api, errorMessage } from '@/lib/api';
import { MapEmbed } from '@/components/MapEmbed';
import { AmbulanceTracker } from '@/components/dashboard/emergency/AmbulanceTracker';
import { blip, siren } from '@/lib/siren';
import { emergencyTone } from '@/lib/format';

type Phase = 'idle' | 'countdown' | 'dispatching' | 'result';

export function SosConsole({
  profile,
  onEventCreated,
}: {
  profile: EmergencyProfile;
  onEventCreated: () => void;
}) {
  const [phase, setPhase] = useState<Phase>('idle');
  const [remaining, setRemaining] = useState(EMERGENCY_COUNTDOWN_SECONDS);
  const [result, setResult] = useState<EmergencyTriggerResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isTest, setIsTest] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => () => {
    clearTimer();
    siren.stop();
  }, [clearTimer]);

  const dispatch = useCallback(
    async (test: boolean) => {
      setPhase('dispatching');
      setError(null);
      try {
        const origin = await captureLocation();
        let resolvedAddress: string | undefined;
        if (origin) {
          try {
            const geo = await api.reverseGeocode({ lat: origin.lat, lng: origin.lng });
            resolvedAddress = geo.formatted;
          } catch {
            /* the alert still goes out with raw coordinates */
          }
        }
        const res = await api.triggerEmergency({
          triggerType: test ? 'TEST' : 'MANUAL_SOS',
          location: origin ?? undefined,
          resolvedAddress,
          sensorMeta: { source: 'web-console' },
        });
        setResult(res);
        setPhase('result');
        onEventCreated();
      } catch (err) {
        setError(errorMessage(err));
        setPhase('idle');
      }
    },
    [onEventCreated],
  );

  const startCountdown = useCallback(
    (test: boolean) => {
      setIsTest(test);
      setResult(null);
      setError(null);
      setRemaining(EMERGENCY_COUNTDOWN_SECONDS);
      setPhase('countdown');
      siren.start(profile.sirenId);

      let left = EMERGENCY_COUNTDOWN_SECONDS;
      timerRef.current = setInterval(() => {
        left -= 1;
        setRemaining(left);
        if (left <= 5 && left > 0) blip(1040, 90);
        if (left <= 0) {
          clearTimer();
          siren.stop();
          void dispatch(test);
        }
      }, 1000);
    },
    [clearTimer, dispatch, profile.sirenId],
  );

  const cancel = useCallback(() => {
    clearTimer();
    siren.stop();
    blip(520, 140);
    setPhase('idle');
    setRemaining(EMERGENCY_COUNTDOWN_SECONDS);
  }, [clearTimer]);

  const suppressed = profile.testModeEnabled;

  return (
    <div className="space-y-6">
      <Card className="overflow-hidden">
        <div className="flex flex-col items-center py-6 text-center">
          {phase === 'idle' && (
            <>
              <div className="relative">
                <span className="absolute inset-0 -z-10 animate-pulse-ring rounded-full bg-red-500/25" />
                <button
                  type="button"
                  onClick={() => startCountdown(false)}
                  className="flex h-44 w-44 flex-col items-center justify-center gap-1 rounded-full bg-red-600 text-white shadow-[0_18px_50px_rgba(220,38,38,0.45)] transition active:scale-95"
                >
                  <span className="text-3xl font-extrabold tracking-tight">SOS</span>
                  <span className="text-xs font-semibold uppercase tracking-widest text-white/80">
                    Tap to alert
                  </span>
                </button>
              </div>
              <p className="mt-6 max-w-md text-sm text-meda-ink-muted">
                A {EMERGENCY_COUNTDOWN_SECONDS}-second countdown starts with the siren. You can cancel
                any time before it ends.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-5"
                onClick={() => startCountdown(true)}
              >
                Send a test alert
              </Button>
              {suppressed && (
                <p className="mt-4 rounded-2xl bg-amber-50 px-4 py-3 text-xs font-medium text-amber-800">
                  Test mode is on — real alerts will not contact your emergency contacts.
                </p>
              )}
            </>
          )}

          {phase === 'countdown' && (
            <>
              <div className="relative flex h-44 w-44 items-center justify-center">
                <svg viewBox="0 0 120 120" className="absolute h-44 w-44 -rotate-90">
                  <circle cx="60" cy="60" r="54" fill="none" stroke="rgba(9,28,39,0.08)" strokeWidth="8" />
                  <circle
                    cx="60"
                    cy="60"
                    r="54"
                    fill="none"
                    stroke="#E5484D"
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={2 * Math.PI * 54}
                    strokeDashoffset={2 * Math.PI * 54 * (1 - remaining / EMERGENCY_COUNTDOWN_SECONDS)}
                    className="transition-[stroke-dashoffset] duration-1000 ease-linear"
                  />
                </svg>
                <div className="text-center">
                  <p className="text-6xl font-extrabold tracking-tight text-red-600">{remaining}</p>
                  <p className="mt-1 text-xs font-semibold uppercase tracking-widest text-meda-ink-muted">
                    {isTest ? 'Test alert' : 'Alerting'} in
                  </p>
                </div>
              </div>
              <Button type="button" variant="secondary" size="lg" className="mt-6" onClick={cancel}>
                Cancel alert
              </Button>
              <p className="mt-3 text-xs text-meda-ink-muted">
                Siren is playing. Cancelling stops it immediately.
              </p>
            </>
          )}

          {phase === 'dispatching' && (
            <div className="py-10">
              <div className="mx-auto h-12 w-12 animate-spin rounded-full border-4 border-red-500 border-t-transparent" />
              <p className="mt-5 text-sm font-medium text-meda-ink">Locking your location and dispatching…</p>
            </div>
          )}

          {phase === 'result' && result && (
            <div className="w-full text-left">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-lg font-semibold text-meda-ink">
                  {result.event.isTest
                    ? 'Test alert recorded'
                    : result.event.status === 'SIMULATED'
                      ? 'Alert simulated'
                      : result.dispatchStarted
                        ? 'Alert dispatch requested'
                        : 'Alert event recorded'}
                </h3>
                <Badge tone={emergencyTone(result.event.status)} dot>
                  {result.event.status.replace(/_/g, ' ')}
                </Badge>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <Info label="Contacts targeted" value={String(result.contactsTargeted)} />
                <Info label="Provider accepted alert" value={result.dispatchStarted ? 'Yes' : 'No'} />
                <Info
                  label="Mode"
                  value={result.demoMode ? 'Simulated (demo)' : result.dispatchStarted ? 'Provider accepted' : 'Not dispatched'}
                />
              </div>

              {result.event.resolvedAddress && (
                <p className="mt-4 text-sm text-meda-ink-secondary">
                  <span className="font-semibold text-meda-ink">Location: </span>
                  {result.event.resolvedAddress}
                </p>
              )}

              {result.demoMode && (
                <p className="mt-4 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
                  {result.event.isTest
                    ? 'Test alert — your contacts were not contacted. The preview below shows exactly what they would receive.'
                    : 'No live SMS gateway is configured, so nothing was sent. The preview below shows exactly what your contacts would receive once SMS_PROVIDER and SMS_API_KEY are set.'}
                </p>
              )}

              {!result.event.isTest && result.event.location && (
                <AmbulanceTracker
                  userPoint={result.event.location}
                  resolvedAddress={result.event.resolvedAddress}
                />
              )}

              {result.deliveryPreview && result.deliveryPreview.length > 0 && (
                <div className="mt-5">
                  <p className="text-xs font-bold uppercase tracking-wide text-meda-ink-muted">
                    Delivery preview
                  </p>
                  <ul className="mt-3 space-y-3">
                    {result.deliveryPreview.map((preview, i) => (
                      <li key={i} className="rounded-2xl border border-meda-ink/10 p-4">
                        <p className="text-sm font-semibold text-meda-ink">{preview.recipient}</p>
                        <p className="mt-1 text-sm leading-relaxed text-meda-ink-secondary">
                          {preview.message}
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {result.event.notifications?.length > 0 && (
                <ul className="mt-5 space-y-2">
                  {result.event.notifications.map((n) => (
                    <li key={n.id} className="rounded-2xl bg-meda-surface px-4 py-3 text-sm">
                      <div className="flex items-center justify-between">
                        <span className="text-meda-ink-secondary">{n.recipient}</span>
                        <Badge tone={n.status === 'DELIVERED' ? 'success' : n.status === 'FAILED' ? 'danger' : 'accent'}>
                          {n.status}
                        </Badge>
                      </div>
                      {n.status === 'FAILED' && n.error && (
                        <p className="mt-2 rounded-xl bg-red-50 px-3 py-2 text-xs leading-relaxed text-red-700">
                          {n.error}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              )}

              {result.event.mapLink && (
                <a
                  href={result.event.mapLink}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-4 inline-flex text-sm font-semibold text-meda-green-deep hover:underline"
                >
                  Open the shared location link →
                </a>
              )}

              {result.event.location && (
                <div className="mt-5">
                  <MapEmbed
                    lat={result.event.location.lat}
                    lng={result.event.location.lng}
                    label={result.event.resolvedAddress ?? 'Alert location'}
                    height={220}
                  />
                </div>
              )}

              <Button
                type="button"
                variant="outline"
                className="mt-6"
                onClick={() => {
                  setResult(null);
                  setPhase('idle');
                }}
              >
                Back to SOS
              </Button>
            </div>
          )}

          {error && (
            <p className="mt-5 w-full rounded-2xl bg-red-50 px-4 py-3 text-left text-sm font-medium text-red-700">
              {error}
            </p>
          )}
        </div>
      </Card>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-meda-surface px-4 py-3">
      <p className="text-xs font-medium uppercase tracking-wide text-meda-ink-muted">{label}</p>
      <p className="mt-1 text-sm font-semibold text-meda-ink">{value}</p>
    </div>
  );
}

function captureLocation(): Promise<{ lat: number; lng: number } | null> {
  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      resolve(null);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 },
    );
  });
}
