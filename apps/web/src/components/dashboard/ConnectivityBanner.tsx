'use client';

import { cn } from '@medaster/design-system';
import { useLowConnectivity } from '@/lib/connectivity';

/**
 * Low Connectivity Mode (spec §11). Surfaces a gentle banner when the device is
 * offline, on a 2G-class link, or when the user has switched the mode on, and
 * lets them toggle it manually. It never fakes data — it only tells the user
 * what to expect and how to retry.
 */
export function ConnectivityBanner() {
  const { online, slow, manual, lowConnectivity, setManualMode } = useLowConnectivity();

  if (!lowConnectivity) return null;

  const tone = !online ? 'danger' : 'warning';
  const message = !online
    ? 'You are offline. Some features (maps, live updates, uploading) will not work until your connection returns.'
    : slow
      ? 'Your connection looks slow. Heavy features may take longer to load.'
      : 'Low Connectivity Mode is on — heavy features are minimised to save data.';

  return (
    <div
      className={cn(
        'flex flex-wrap items-center gap-x-3 gap-y-2 border-b px-4 py-2.5 text-xs sm:px-6',
        tone === 'danger'
          ? 'border-red-200 bg-red-50 text-red-700'
          : 'border-amber-200 bg-amber-50 text-amber-800',
      )}
      role="status"
    >
      <span className="flex items-center gap-2 font-medium">
        <span
          className={cn('h-2 w-2 rounded-full', tone === 'danger' ? 'bg-red-500' : 'bg-amber-500')}
        />
        {!online ? 'Offline' : 'Low Connectivity Mode'}
      </span>
      <span className="flex-1 min-w-[12rem]">{message}</span>
      <button
        type="button"
        onClick={() => setManualMode(!manual)}
        className="rounded-full border border-current px-3 py-1 font-semibold"
      >
        {manual ? 'Turn off' : 'Turn on'}
      </button>
    </div>
  );
}
