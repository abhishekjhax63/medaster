'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';

type State = 'checking' | 'online' | 'offline';

/**
 * Honest deployment status for the auth pages. If the backend API cannot be
 * reached (e.g. no API origin is configured for this deployment), we say so
 * plainly instead of letting sign-in fail with a vague message.
 */
export function ServiceStatusNotice() {
  const [state, setState] = useState<State>('checking');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await api.status();
        if (!cancelled) setState('online');
      } catch {
        if (!cancelled) setState('offline');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (state !== 'offline') return null;

  return (
    <div
      role="status"
      className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-900"
    >
      <p className="font-semibold">The MEDASTER backend service is not reachable from this deployment.</p>
      <p className="mt-1">
        Real sign-in and registration need a deployed API — set{' '}
        <code className="rounded bg-white/70 px-1 py-0.5 font-mono text-[11px]">API_ORIGIN</code> in the hosting
        environment. You can still explore the <strong>Hackathon Demo</strong> below; it runs entirely in your
        browser on clearly-labelled sample data.
      </p>
    </div>
  );
}
