'use client';

import { cn } from '@medaster/design-system';

export interface MapMarker {
  lat: number;
  lng: number;
  /** Hex colour (with or without leading #) for the marker pin. */
  color?: string;
}

/**
 * Lightweight map surface. Uses the Geoapify Static Maps API when a key is
 * configured (no extra SDK needed), otherwise degrades to a labelled panel.
 * Supports a single focused marker or a set of layer markers.
 */
export function MapEmbed({
  lat,
  lng,
  zoom = 14,
  marker = true,
  label,
  className,
  height = 260,
  markers,
}: {
  lat: number | null | undefined;
  lng: number | null | undefined;
  zoom?: number;
  marker?: boolean;
  label?: string;
  className?: string;
  height?: number;
  /** When provided, these markers are drawn instead of the single `marker`. */
  markers?: MapMarker[];
}) {
  const key = process.env.NEXT_PUBLIC_MAPS_API_KEY;

  if (lat === null || lng === null || lat === undefined || lng === undefined) {
    return (
      <div
        className={cn(
          'flex flex-col items-center justify-center rounded-2xl border border-dashed border-meda-ink/15 bg-meda-surface text-center',
          className,
        )}
        style={{ height }}
      >
        <p className="text-sm font-medium text-meda-ink-secondary">No location selected</p>
        <p className="mt-1 max-w-xs text-xs text-meda-ink-muted">
          Grant location access or search a place to preview it on the map.
        </p>
      </div>
    );
  }

  if (!key) {
    const count = markers?.length ?? 0;
    return (
      <div
        className={cn(
          'flex flex-col items-center justify-center rounded-2xl border border-meda-ink/10 bg-meda-ink px-4 text-center',
          className,
        )}
        style={{ height }}
      >
        <p className="text-sm font-semibold text-white">{label ?? 'Location pinned'}</p>
        <p className="mt-1 text-xs text-white/60">
          {lat.toFixed(5)}, {lng.toFixed(5)}
        </p>
        {count > 0 && (
          <p className="mt-2 text-xs text-white/70">{count} place{count === 1 ? '' : 's'} on this map</p>
        )}
        <p className="mt-3 text-[11px] text-white/40">
          Add NEXT_PUBLIC_MAPS_API_KEY to render map tiles.
        </p>
      </div>
    );
  }

  const markerParams =
    markers && markers.length > 0
      ? markers
          .slice(0, 60)
          .map(
            (m) =>
              `&marker=lonlat:${m.lng},${m.lat};type:awesome;color:%23${(m.color ?? '#A9822F')
                .replace('#', '')
                .toUpperCase()}`,
          )
          .join('')
      : marker
        ? `&marker=lonlat:${lng},${lat};type:awesome;color:%23A9822F`
        : '';

  const src = `https://maps.geoapify.com/v1/staticmap?style=osm-bright-smooth&width=900&height=${
    height * 2
  }&center=lonlat:${lng},${lat}&zoom=${zoom}${markerParams}&apiKey=${key}`;

  return (
    <div className={cn('overflow-hidden rounded-2xl border border-meda-ink/10', className)} style={{ height }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={label ?? `Map centred on ${lat.toFixed(4)}, ${lng.toFixed(4)}`}
        className="h-full w-full object-cover"
        loading="lazy"
      />
    </div>
  );
}
