'use client';

import { useEffect, useState } from 'react';
import type { PlatformStatus } from '@medaster/shared-types';
import { Badge } from '@medaster/design-system';
import { api } from '@/lib/api';
import { integrationLabel, integrationTone } from '@/lib/format';

const INTEGRATIONS: { key: keyof PlatformStatus['integrations']; label: string }[] = [
  { key: 'location', label: 'Location' },
  { key: 'ai', label: 'MEDASTER AI' },
  { key: 'sms', label: 'SMS alerts' },
  { key: 'storage', label: 'Storage' },
  { key: 'redis', label: 'Queue' },
];

/**
 * Live capability strip — reads the real integration status from the API so the
 * site never claims a capability that is not actually wired up.
 */
export function PlatformStatusStrip() {
  const [status, setStatus] = useState<PlatformStatus | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api
      .status()
      .then((s) => !cancelled && setStatus(s))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, []);

  if (failed) {
    return (
      <div className="rounded-3xl border border-meda-ink/8 bg-white/70 px-6 py-5 text-center text-sm text-meda-ink-secondary shadow-soft backdrop-blur">
        Live platform status is unavailable right now.
      </div>
    );
  }

  return (
    <div className="rounded-3xl border border-meda-ink/8 bg-white/80 p-6 shadow-soft backdrop-blur">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-meda-ink-muted">
          Live platform capability
        </p>
        {status && (
          <Badge tone={status.mode === 'demo' ? 'accent' : 'success'} dot>
            {status.mode === 'demo' ? 'Demo mode' : 'Production mode'}
          </Badge>
        )}
      </div>
      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {INTEGRATIONS.map(({ key, label }) => {
          const value = status?.integrations[key];
          return (
            <div key={key} className="rounded-2xl border border-meda-ink/8 bg-white/70 px-4 py-3">
              <p className="text-xs font-medium text-meda-ink-muted">{label}</p>
              <div className="mt-1.5">
                {value ? (
                  <Badge tone={integrationTone(value)} dot>
                    {integrationLabel(value)}
                  </Badge>
                ) : (
                  <span className="inline-block h-6 w-20 animate-pulse rounded-full bg-meda-ink/10" />
                )}
              </div>
            </div>
          );
        })}
      </div>
      {status && (
        <p className="mt-4 text-xs text-meda-ink-muted">
          Providers — location: {status.providers.location} · ai: {status.providers.ai} · sms:{' '}
          {status.providers.sms} · storage: {status.providers.storage}
        </p>
      )}
    </div>
  );
}
