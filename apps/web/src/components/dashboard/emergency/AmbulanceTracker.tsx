'use client';

import { useEffect, useState } from 'react';
import type { GeoPoint, NearbyFacilityResponse } from '@medaster/shared-types';
import { Badge } from '@medaster/design-system';
import { api } from '@/lib/api';
import { formatDistance } from '@/lib/format';

interface NearestFacility {
  name: string;
  kind: string;
  location: GeoPoint;
  distanceMeters: number | null;
}

/**
 * Live-location "ambulance en route" visualisation shown immediately after a
 * real SOS dispatch. It fetches the nearest real facility from the map
 * directory and animates an ambulance travelling from that facility to the
 * user's coordinates. When no directory is available it still shows the route
 * from the user's location, clearly labelled.
 *
 * It is illustrative of real geography (the endpoints are real coordinates) —
 * it does not represent a real vehicle that MEDASTER has dispatched.
 */
export function AmbulanceTracker({
  userPoint,
  resolvedAddress,
}: {
  userPoint: GeoPoint;
  resolvedAddress?: string | null;
}) {
  const [nearest, setNearest] = useState<NearestFacility | null>(null);
  const [loading, setLoading] = useState(true);
  const [configured, setConfigured] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api
      .nearbyHospitals({ lat: userPoint.lat, lng: userPoint.lng, radiusKm: 190, limit: 3 })
      .then((res: NearbyFacilityResponse) => {
        if (cancelled) return;
        setConfigured(res.configured);
        const first = res.items[0];
        setNearest(
          first
            ? {
                name: first.name,
                kind: first.kind.toLowerCase(),
                location: first.location,
                distanceMeters: first.distanceMeters,
              }
            : null,
        );
      })
      .catch(() => {
        if (!cancelled) setNearest(null);
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [userPoint.lat, userPoint.lng]);

  const km = nearest?.distanceMeters ? nearest.distanceMeters / 1000 : null;
  // Rough, clearly-labelled estimate only (assumes ~40 km/h urban average).
  const etaMinutes = km !== null ? Math.max(1, Math.round((km / 40) * 60)) : null;

  return (
    <div className="mt-5 overflow-hidden rounded-3xl border border-meda-ink/8">
      <div className="relative h-44 bg-gradient-to-br from-meda-lavender via-meda-powder to-meda-blush">
        {/* faint map grid */}
        <div
          aria-hidden
          className="absolute inset-0 opacity-40"
          style={{
            backgroundImage:
              'linear-gradient(rgba(37,35,52,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(37,35,52,0.06) 1px, transparent 1px)',
            backgroundSize: '34px 34px',
          }}
        />

        {/* the road */}
        <div
          aria-hidden
          className="absolute left-8 right-8 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-white/70 shadow-inner"
        />
        <div
          aria-hidden
          className="absolute left-8 right-8 top-1/2 h-1.5 -translate-y-1/2 meda-ambulance-dash"
        />

        {/* nearest facility pin (left) */}
        <div className="absolute left-6 top-1/2 -translate-y-1/2 flex flex-col items-center">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-lg shadow-soft ring-1 ring-meda-ink/10">
            🏥
          </span>
          <span className="mt-1 max-w-[110px] truncate text-[10px] font-semibold text-meda-ink">
            {loading ? 'Finding nearest…' : nearest?.name ?? 'Emergency unit'}
          </span>
        </div>

        {/* user pin (right) */}
        <div className="absolute right-6 top-1/2 -translate-y-1/2 flex flex-col items-center">
          <span className="relative flex h-9 w-9 items-center justify-center">
            <span aria-hidden className="absolute inset-0 animate-pulse-ring rounded-full bg-red-500/40" />
            <span className="relative flex h-9 w-9 items-center justify-center rounded-full bg-red-600 text-white shadow-[0_8px_20px_rgba(220,38,38,0.5)]">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden>
                <path d="M12 2a7 7 0 0 0-7 7c0 5.25 7 13 7 13s7-7.75 7-13a7 7 0 0 0-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5Z" />
              </svg>
            </span>
          </span>
          <span className="mt-1 text-[10px] font-bold uppercase tracking-wide text-red-700">You</span>
        </div>

        {/* the ambulance travelling from facility → user */}
        <div aria-hidden className="meda-ambulance-run absolute top-1/2 z-10 -translate-y-1/2">
          <span className="meda-ambulance-bob block text-[26px] drop-shadow-[0_4px_10px_rgba(37,35,52,0.35)]">
            🚑
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 bg-white px-4 py-3">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-sm font-semibold text-meda-ink">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-meda-primary opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-meda-primary" />
            </span>
            Nearest unit responding
          </p>
          <p className="mt-1 truncate text-xs text-meda-ink-muted">
            {loading
              ? 'Locating the closest facility to you…'
              : nearest
                ? `${nearest.name} (${nearest.kind}) · ${formatDistance(nearest.distanceMeters)} away${
                    resolvedAddress ? ` · to ${resolvedAddress}` : ''
                  }`
                : 'Route shown from your live location. No facility directory is connected.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {etaMinutes !== null && <Badge tone="accent">~{etaMinutes} min est.</Badge>}
          <Badge tone="info">Illustrative route</Badge>
        </div>
      </div>

      {!loading && !configured && (
        <p className="border-t border-meda-ink/8 bg-amber-50 px-4 py-2.5 text-[11px] text-amber-800">
          No map directory is connected, so the nearest real hospital could not be looked up. Connect
          a location provider (LOCATION_PROVIDER + LOCATION_API_KEY) to show the closest facility.
        </p>
      )}

      <p className="border-t border-meda-ink/8 px-4 py-2 text-[11px] text-meda-ink-muted">
        This animation illustrates the route from the nearest real facility to your live location. It
        is not a confirmation that a vehicle has been dispatched. Call your local emergency number
        (112 in India) for an actual ambulance.
      </p>
    </div>
  );
}
