'use client';

import { useCallback, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Skeleton,
  StatTile,
  cn,
} from '@medaster/design-system';
import { api, errorMessage } from '@/lib/api';
import { useGeolocation } from '@/lib/geo';
import { formatDistance } from '@/lib/format';
import { MapEmbed, type MapMarker } from '@/components/MapEmbed';
import { PageHeader } from '@/components/dashboard/PageHeader';

type LayerKey = 'hospitals' | 'emergency' | 'blood' | 'labs' | 'doctors';

interface LayerDef {
  key: LayerKey;
  label: string;
  color: string;
  href: string;
}

const LAYERS: LayerDef[] = [
  { key: 'hospitals', label: 'Hospitals & clinics', color: '#A9822F', href: '/dashboard/hospitals' },
  { key: 'emergency', label: 'Emergency-ready', color: '#C0392B', href: '/dashboard/emergency' },
  { key: 'blood', label: 'Blood banks', color: '#7C3AED', href: '/dashboard/bloodbank' },
  { key: 'labs', label: 'Diagnostic labs', color: '#0E7490', href: '/dashboard/diagnostics' },
  { key: 'doctors', label: 'Doctors', color: '#4F46E5', href: '/dashboard/doctors' },
];

interface MapItem {
  id: string;
  layer: LayerKey;
  name: string;
  subtitle: string;
  lat: number | null;
  lng: number | null;
  distanceMeters: number | null;
  detail: string;
  href: string;
  phone: string | null;
}

const LAYER_BY_KEY: Record<LayerKey, LayerDef> = Object.fromEntries(
  LAYERS.map((l) => [l.key, l]),
) as Record<LayerKey, LayerDef>;

export default function UnifiedMapPage() {
  const geo = useGeolocation();

  const [active, setActive] = useState<LayerKey[]>(['hospitals']);
  const [radiusKm, setRadiusKm] = useState(25);
  const [city, setCity] = useState('');

  const [items, setItems] = useState<MapItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [view, setView] = useState<'list' | 'map'>('map');
  const [center, setCenter] = useState<{ lat: number; lng: number } | null>(null);

  const toggleLayer = (key: LayerKey) =>
    setActive((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));

  const load = useCallback(
    async (useLocation: boolean) => {
      if (active.length === 0) {
        setError('Select at least one layer to load.');
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const location = useLocation ? geo.coords ?? (await geo.request()) : geo.coords ?? undefined;
        const point = location ?? null;
        if (point) setCenter(point);
        else if (city.trim()) setCenter(null);

        const layer = { ...(point ? { lat: point.lat, lng: point.lng } : {}), ...(!point && city.trim() ? { city: city.trim() } : {}), radiusKm };

        const tasks: Promise<MapItem[]>[] = [];
        const wanted = new Set(active);

        if (wanted.has('hospitals') || wanted.has('emergency')) {
          tasks.push(
            api
              .searchHospitals({ ...(point ? { location: point } : city.trim() ? { city: city.trim() } : {}), radiusKm, pageSize: 40 })
              .then((res) =>
                res.items.flatMap<MapItem>((h) => {
                  const out: MapItem[] = [];
                  const base = {
                    id: `hosp-${h.id}`,
                    name: h.name,
                    subtitle: [h.address?.city, h.address?.state].filter(Boolean).join(', ') || 'Address not published',
                    lat: h.location?.lat ?? null,
                    lng: h.location?.lng ?? null,
                    distanceMeters: h.distanceMeters ?? null,
                    href: '/dashboard/hospitals',
                  };
                  if (wanted.has('hospitals')) {
                    out.push({ ...base, layer: 'hospitals', detail: 'Hospital / clinic', phone: h.phone ?? null });
                  }
                  if (wanted.has('emergency') && h.emergencyPhone) {
                    out.push({
                      ...base,
                      id: `er-${h.id}`,
                      layer: 'emergency',
                      detail: 'Emergency department',
                      phone: h.emergencyPhone,
                    });
                  }
                  return out;
                }),
              )
              .catch(() => []),
          );
        }

        if (wanted.has('blood')) {
          tasks.push(
            api
              .listBloodBanks({ ...(point ? { location: point } : {}), ...(city.trim() ? { city: city.trim() } : {}) })
              .then((banks) =>
                banks.map<MapItem>((b) => ({
                  id: `blood-${b.id}`,
                  layer: 'blood',
                  name: b.name,
                  subtitle: [b.address?.city, b.address?.state].filter(Boolean).join(', ') || 'Address not published',
                  lat: b.location?.lat ?? null,
                  lng: b.location?.lng ?? null,
                  distanceMeters: null,
                  detail: b.licenseNumber ? `Licence ${b.licenseNumber}` : 'Blood bank',
                  href: '/dashboard/bloodbank',
                  phone: b.phone ?? null,
                })),
              )
              .catch(() => []),
          );
        }

        if (wanted.has('labs')) {
          tasks.push(
            api
              .searchDiagnostics({ ...layer, pageSize: 40 })
              .then((res) =>
                res.labs.map<MapItem>((lab) => ({
                  id: `lab-${lab.id}`,
                  layer: 'labs',
                  name: lab.name,
                  subtitle: [lab.city, lab.state].filter(Boolean).join(', ') || 'Location not published',
                  lat: lab.location?.lat ?? null,
                  lng: lab.location?.lng ?? null,
                  distanceMeters: lab.distanceMeters ?? null,
                  detail: `${lab.testCount} tests listed`,
                  href: `/dashboard/diagnostics/${lab.id}`,
                  phone: lab.phone ?? null,
                })),
              )
              .catch(() => []),
          );
        }

        if (wanted.has('doctors')) {
          tasks.push(
            api
              .searchDoctors({ ...layer, pageSize: 40 })
              .then((res) =>
                res.items.map<MapItem>((d) => ({
                  id: `doc-${d.id}`,
                  layer: 'doctors',
                  name: d.fullName,
                  subtitle: [d.specialities?.[0], d.clinicName, d.city].filter(Boolean).join(' · ') || 'Speciality not published',
                  lat: d.location?.lat ?? null,
                  lng: d.location?.lng ?? null,
                  distanceMeters: d.distanceMeters ?? null,
                  detail: d.consultationFee !== null ? `Consultation ${d.currency} ${d.consultationFee}` : 'Fee not published',
                  href: `/dashboard/doctors/${d.id}`,
                  phone: d.phone ?? null,
                })),
              )
              .catch(() => []),
          );
        }

        const settled = await Promise.all(tasks);
        const merged = settled.flat();
        merged.sort((a, b) => {
          if (a.distanceMeters === null && b.distanceMeters === null) return 0;
          if (a.distanceMeters === null) return 1;
          if (b.distanceMeters === null) return -1;
          return a.distanceMeters - b.distanceMeters;
        });
        setItems(merged);
        setSelectedId(merged[0]?.id ?? null);
        setView(merged.length > 0 ? 'map' : 'list');
      } catch (err) {
        setError(errorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [active, radiusKm, city, geo],
  );

  const withCoords = useMemo(() => items.filter((i) => i.lat !== null && i.lng !== null), [items]);

  const selected = useMemo(
    () => items.find((i) => i.id === selectedId) ?? null,
    [items, selectedId],
  );

  const markers = useMemo<MapMarker[]>(
    () =>
      withCoords.map((i) => ({
        lat: i.lat as number,
        lng: i.lng as number,
        color: LAYER_BY_KEY[i.layer].color,
      })),
    [withCoords],
  );

  const mapCenter = selected?.lat != null && selected?.lng != null
    ? { lat: selected.lat, lng: selected.lng }
    : center ?? (withCoords[0] ? { lat: withCoords[0].lat as number, lng: withCoords[0].lng as number } : null);

  const counts = useMemo(() => {
    const map = new Map<LayerKey, number>();
    for (const i of items) map.set(i.layer, (map.get(i.layer) ?? 0) + 1);
    return map;
  }, [items]);

  return (
    <>
      <PageHeader
        title="Unified healthcare map"
        description="One map for every nearby service — hospitals, emergency-ready facilities, blood banks, diagnostic labs and doctors. Toggle layers, compare distance and open any place. Only real listings are shown; nothing is invented."
      />

      <Card className="mb-6">
        <div className="flex flex-wrap gap-2">
          {LAYERS.map((l) => {
            const on = active.includes(l.key);
            return (
              <button
                key={l.key}
                type="button"
                onClick={() => toggleLayer(l.key)}
                className={cn(
                  'flex items-center gap-2 rounded-full border px-3.5 py-2 text-sm font-medium transition',
                  on ? 'border-meda-primary/50 bg-meda-green-soft text-meda-ink' : 'border-meda-ink/12 text-meda-ink-secondary',
                )}
              >
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: l.color }} />
                {l.label}
              </button>
            );
          })}
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_180px_auto] sm:items-end">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-meda-ink">City (optional)</span>
            <input
              className="w-full rounded-2xl border border-meda-ink/12 px-4 py-2.5 text-sm"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="e.g. Patna"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-meda-ink">Radius — {radiusKm} km</span>
            <input
              type="range"
              min={1}
              max={100}
              value={radiusKm}
              onChange={(e) => setRadiusKm(Number(e.target.value))}
              className="w-full accent-meda-primary"
            />
          </label>
          <div className="flex gap-2">
            <Button
              loading={loading || geo.loading}
              onClick={async () => {
                await geo.request();
                await load(true);
              }}
            >
              Use my location
            </Button>
            <Button variant="outline" loading={loading} onClick={() => void load(false)}>
              Load map
            </Button>
          </div>
        </div>
        {geo.error && <p className="mt-2 text-xs text-red-600">{geo.error}</p>}
      </Card>

      {loading ? (
        <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
          <Skeleton className="h-[420px]" />
          <Skeleton className="h-[420px]" />
        </div>
      ) : error ? (
        <ErrorState title="Could not load the map" description={error} />
      ) : items.length === 0 ? (
        <Card>
          <EmptyState
            title="No places loaded yet"
            description="Choose the layers you care about (hospitals, emergency, blood banks, labs, doctors) then press “Load map”."
          />
        </Card>
      ) : (
        <>
          <div className="mb-4 grid gap-3 sm:grid-cols-4">
            <StatTile label="Places on map" value={items.length} />
            <StatTile label="Hospitals" value={(counts.get('hospitals') ?? 0) + (counts.get('emergency') ?? 0)} />
            <StatTile label="Blood banks" value={counts.get('blood') ?? 0} />
            <StatTile label="Doctors & labs" value={(counts.get('doctors') ?? 0) + (counts.get('labs') ?? 0)} />
          </div>

          <div className="mb-3 flex items-center justify-between">
            <p className="text-sm text-meda-ink-secondary">
              {withCoords.length} of {items.length} places have a published location.
            </p>
            <div className="flex rounded-full border border-meda-ink/12 p-1">
              {(['map', 'list'] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setView(v)}
                  className={cn(
                    'rounded-full px-4 py-1.5 text-sm font-medium capitalize transition',
                    view === v ? 'bg-meda-ink text-white' : 'text-meda-ink-secondary',
                  )}
                >
                  {v}
                </button>
              ))}
            </div>
          </div>

          {view === 'map' ? (
            <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
              <div>
                <MapEmbed
                  lat={mapCenter?.lat}
                  lng={mapCenter?.lng}
                  zoom={12}
                  height={460}
                  markers={markers}
                  label={selected?.name ?? 'Nearby services'}
                />
                <div className="mt-3 flex flex-wrap gap-3">
                  {LAYERS.filter((l) => counts.get(l.key)).map((l) => (
                    <span key={l.key} className="flex items-center gap-1.5 text-xs text-meda-ink-secondary">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: l.color }} />
                      {l.label}
                    </span>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                {selected ? (
                  <PlaceCard item={selected} onSelect={setSelectedId} highlight />
                ) : (
                  <Card>
                    <p className="text-sm text-meda-ink-secondary">Select a place from the list.</p>
                  </Card>
                )}
                <div className="max-h-[360px] space-y-2 overflow-y-auto pr-1">
                  {items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedId(item.id)}
                      className={cn(
                        'w-full rounded-2xl border px-4 py-3 text-left transition',
                        item.id === selectedId
                          ? 'border-meda-primary/50 bg-meda-green-soft'
                          : 'border-meda-ink/10 hover:border-meda-primary/40',
                      )}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: LAYER_BY_KEY[item.layer].color }}
                        />
                        <span className="truncate text-sm font-medium text-meda-ink">{item.name}</span>
                      </div>
                      <p className="mt-1 pl-[18px] text-xs text-meda-ink-muted">
                        {LAYER_BY_KEY[item.layer].label} · {formatDistance(item.distanceMeters)}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {items.map((item) => (
                <PlaceCard key={item.id} item={item} onSelect={setSelectedId} highlight={item.id === selectedId} />
              ))}
            </div>
          )}
        </>
      )}
    </>
  );
}

function PlaceCard({
  item,
  onSelect,
  highlight,
}: {
  item: MapItem;
  onSelect: (id: string) => void;
  highlight?: boolean;
}) {
  const layer = LAYER_BY_KEY[item.layer];
  return (
    <Card interactive={false} className={cn(highlight && 'border-meda-primary/40')}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: layer.color }} />
            <h3 className="truncate text-base font-semibold text-meda-ink">{item.name}</h3>
          </div>
          <p className="mt-1 text-sm text-meda-ink-secondary">{item.subtitle}</p>
          <p className="mt-1 text-xs text-meda-ink-muted">
            {item.detail} · {formatDistance(item.distanceMeters)} away
          </p>
        </div>
        <Badge tone="neutral">{layer.label}</Badge>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-meda-ink/8 pt-4">
        <Link
          href={item.href}
          className="text-sm font-semibold text-meda-green-deep hover:underline"
          onClick={() => onSelect(item.id)}
        >
          Open module →
        </Link>
        {item.phone && (
          <a
            href={`tel:${item.phone}`}
            className="ml-auto text-sm font-medium text-meda-ink-secondary hover:text-meda-ink"
          >
            Call {item.phone}
          </a>
        )}
        {item.lat === null && <span className="text-xs text-meda-ink-muted">No map pin</span>}
      </div>
    </Card>
  );
}
