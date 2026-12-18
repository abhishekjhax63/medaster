'use client';

import { useCallback, useEffect, useState } from 'react';
import { Badge, Button, Card, EmptyState, Input, Select, Skeleton, cn } from '@medaster/design-system';
import {
  BED_CATEGORIES,
  BED_CATEGORY_LABELS,
  type BedAvailabilitySummary,
  type BedCategory,
  type HospitalDetailResponse,
  type HospitalSearchResultItem,
} from '@medaster/shared-types';
import { api, errorMessage } from '@/lib/api';
import { useGeolocation } from '@/lib/geo';
import { PageHeader } from '@/components/dashboard/PageHeader';
import { MapEmbed } from '@/components/MapEmbed';
import { bedCategoryLabel, formatDistance, timeAgo } from '@/lib/format';

export default function HospitalsPage() {
  const geo = useGeolocation();
  const [radiusKm, setRadiusKm] = useState(25);
  const [city, setCity] = useState('');
  const [category, setCategory] = useState<BedCategory | ''>('');
  const [requireAvailable, setRequireAvailable] = useState(false);

  const [items, setItems] = useState<HospitalSearchResultItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [liveConnected, setLiveConnected] = useState(false);

  const [detail, setDetail] = useState<HospitalDetailResponse | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const search = useCallback(
    async (useLocation: boolean) => {
      setLoading(true);
      setError(null);
      try {
        const location = useLocation ? geo.coords ?? (await geo.request()) : undefined;
        const res = await api.searchHospitals({
          radiusKm,
          ...(category ? { category } : {}),
          requireAvailable,
          ...(location ? { location } : city.trim() ? { city: city.trim() } : {}),
          pageSize: 12,
        });
        setItems(res.items);
        setTotal(res.total);
      } catch (err) {
        setError(errorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [radiusKm, category, requireAvailable, city, geo],
  );

  useEffect(() => {
    void search(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Live bed updates over SSE.
  useEffect(() => {
    const unsubscribe = api.subscribeStream(
      (event) => {
        if (String(event.type).toLowerCase().includes('bed')) {
          void search(false);
          if (detail) {
            void api.getHospital(detail.hospital.id).then(setDetail).catch(() => undefined);
          }
        }
      },
      () => setLiveConnected(false),
    );
    setLiveConnected(true);
    return unsubscribe;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detail?.hospital.id]);

  async function openDetail(id: string) {
    setDetailLoading(true);
    try {
      setDetail(await api.getHospital(id));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setDetailLoading(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Hospitals & bed availability"
        description="Bed counts show their reporting source and last update. HIS data requires a hospital connection; CCTV vision is not enabled here. An empty bed is never presumed available."
        actions={
          <Badge tone={liveConnected ? 'success' : 'neutral'} dot>
            {liveConnected ? 'Live updates on' : 'Live updates off'}
          </Badge>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <Card className="h-fit lg:sticky lg:top-24">
          <h2 className="font-display text-lg font-semibold text-meda-ink">Search hospitals</h2>

          <div className="mt-5 space-y-4">
            <Select
              label="Bed category"
              value={category}
              onChange={(e) => setCategory(e.target.value as BedCategory | '')}
            >
              <option value="">Any category</option>
              {BED_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {BED_CATEGORY_LABELS[c]}
                </option>
              ))}
            </Select>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-meda-ink">
                Radius — {radiusKm} km
              </label>
              <input
                type="range"
                min={1}
                max={200}
                value={radiusKm}
                onChange={(e) => setRadiusKm(Number(e.target.value))}
                className="w-full accent-meda-primary"
              />
            </div>

            <Input
              label="City or postcode (optional)"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Mumbai or 400058"
            />

            <label className="flex items-center gap-3 rounded-2xl border border-meda-ink/10 p-3">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-meda-ink/30 text-meda-primary focus:ring-meda-primary"
                checked={requireAvailable}
                onChange={(e) => setRequireAvailable(e.target.checked)}
              />
              <span className="text-sm text-meda-ink-secondary">
                Only show hospitals with beds available
              </span>
            </label>
          </div>

          <div className="mt-6 space-y-2">
            <Button
              fullWidth
              loading={geo.loading}
              onClick={async () => {
                await geo.request();
                await search(true);
              }}
            >
              Search near me
            </Button>
            <Button fullWidth variant="outline" loading={loading} onClick={() => search(false)}>
              Search by city
            </Button>
          </div>
          {geo.error && <p className="mt-3 text-xs text-red-600">{geo.error}</p>}
        </Card>

        <div className="space-y-6">
          <MapEmbed
            lat={geo.coords?.lat ?? items[0]?.location.lat}
            lng={geo.coords?.lng ?? items[0]?.location.lng}
            label="Search area"
            height={220}
          />

          {loading ? (
            <div className="space-y-3">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-40" />
              ))}
            </div>
          ) : error ? (
            <Card className="border-red-200 bg-red-50">
              <p className="text-sm text-red-700">{error}</p>
              <Button variant="outline" size="sm" className="mt-4" onClick={() => search(false)}>
                Try again
              </Button>
            </Card>
          ) : items.length === 0 ? (
            <Card>
              <EmptyState
                title="No hospitals found"
                description="Try a wider radius, a different city, or clear the availability filter."
              />
            </Card>
          ) : (
            <>
              <ResultsSummary items={items} total={total} />
              <ul className="space-y-3">
                {items.map((hospital) => (
                  <li key={hospital.id}>
                    <Card interactive={false}>
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-base font-semibold text-meda-ink">{hospital.name}</h3>
                            {hospital.isDemo && <Badge tone="accent">DEMO</Badge>}
                            <Badge tone={hospital.liveConnected ? 'success' : 'warning'} dot>
                              {hospital.liveConnected
                                ? 'Live bed feed'
                                : 'Live availability not connected'}
                            </Badge>
                          </div>
                          <p className="mt-2 text-sm text-meda-ink-secondary">{hospital.address.formatted}</p>
                          <p className="mt-1 text-xs text-meda-ink-muted">
                            {formatDistance(hospital.distanceMeters)} away
                            {hospital.lastSyncedAt ? ` · synced ${timeAgo(hospital.lastSyncedAt)}` : ''}
                          </p>
                        </div>

                        <div className="text-right">
                          <p className="text-2xl font-extrabold text-meda-ink">
                            {hospital.totalAvailable}
                          </p>
                          <p className="text-xs font-medium text-meda-ink-muted">beds available</p>
                        </div>
                      </div>

                      {hospital.availability.length > 0 && (
                        <div className="mt-4 grid gap-2 sm:grid-cols-2">
                          {hospital.availability.map((a) => (
                            <AvailabilityBar key={a.category} summary={a} />
                          ))}
                        </div>
                      )}

                      <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-meda-ink/8 pt-4">
                        <Button size="sm" variant="outline" onClick={() => openDetail(hospital.id)}>
                          View wards &amp; beds
                        </Button>
                        <a
                          href={`tel:${hospital.emergencyPhone ?? hospital.phone}`}
                          className="text-sm font-semibold text-meda-green-deep hover:underline"
                        >
                          Emergency: {hospital.emergencyPhone ?? hospital.phone}
                        </a>
                      </div>
                    </Card>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>

      {(detail || detailLoading) && (
        <div className="fixed inset-0 z-50 flex justify-end bg-meda-ink/40 backdrop-blur-sm">
          <div className="flex h-full w-full max-w-2xl flex-col overflow-y-auto bg-white shadow-2xl">
            {detailLoading && !detail ? (
              <div className="space-y-4 p-6">
                <Skeleton className="h-8 w-1/2" />
                <Skeleton className="h-32" />
                <Skeleton className="h-48" />
              </div>
            ) : detail ? (
              <>
                <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-meda-ink/8 bg-white/95 px-6 py-5 backdrop-blur">
                  <div>
                    <h2 className="font-display text-xl font-bold text-meda-ink">{detail.hospital.name}</h2>
                    <p className="mt-1 text-sm text-meda-ink-muted">
                      {detail.hospital.address.formatted}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDetail(null)}
                    className="rounded-full p-2 text-meda-ink-muted hover:bg-meda-ink/5 hover:text-meda-ink"
                    aria-label="Close"
                  >
                    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
                    </svg>
                  </button>
                </div>

                <div className="space-y-6 p-6">
                  <div className="grid gap-3 sm:grid-cols-3">
                    <MiniStat label="HIS integration" value={detail.integrationStatus.his} />
                    <MiniStat label="CCTV vision" value={detail.integrationStatus.cctv} />
                    <MiniStat
                      label="Live feed"
                      value={detail.liveConnected ? 'Connected' : 'Not connected'}
                    />
                  </div>

                  <p className="rounded-2xl bg-meda-surface px-4 py-3 text-xs leading-relaxed text-meda-ink-secondary">
                    {detail.notice}
                  </p>

                  <div>
                    <h3 className="text-sm font-bold uppercase tracking-wide text-meda-ink-muted">
                      Availability by category
                    </h3>
                    <div className="mt-3 overflow-hidden rounded-2xl border border-meda-ink/8">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-meda-surface text-xs uppercase tracking-wide text-meda-ink-muted">
                          <tr>
                            <th className="px-4 py-2.5 font-semibold">Category</th>
                            <th className="px-4 py-2.5 font-semibold">Available</th>
                            <th className="px-4 py-2.5 font-semibold">Capacity</th>
                            <th className="px-4 py-2.5 font-semibold">Occupied</th>
                            <th className="px-4 py-2.5 font-semibold">Source</th>
                          </tr>
                        </thead>
                        <tbody>
                          {detail.availability.map((a) => {
                            const pct = a.total > 0 ? Math.round((a.available / a.total) * 100) : 0;
                            return (
                              <tr key={a.category} className="border-t border-meda-ink/8">
                                <td className="px-4 py-2.5 font-medium text-meda-ink">
                                  {bedCategoryLabel(a.category)}
                                </td>
                                <td className="px-4 py-2.5 font-bold text-meda-green-deep">
                                  {a.available}
                                </td>
                                <td className="px-4 py-2.5">
                                  <div className="min-w-[90px]">
                                    <div className="text-xs text-meda-ink-muted">
                                      {a.available} / {a.total}
                                    </div>
                                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-meda-surface">
                                      <div
                                        className={cn(
                                          'h-full rounded-full',
                                          a.available === 0
                                            ? 'bg-meda-ink/15'
                                            : pct < 20
                                              ? 'bg-amber-400'
                                              : 'bg-meda-primary',
                                        )}
                                        style={{ width: `${a.available > 0 ? Math.max(pct, 6) : 0}%` }}
                                      />
                                    </div>
                                  </div>
                                </td>
                                <td className="px-4 py-2.5 text-meda-ink-secondary">{a.occupied}</td>
                                <td className="px-4 py-2.5">
                                  <Badge tone={a.source === 'DEMO' ? 'accent' : 'neutral'}>
                                    {a.source}
                                  </Badge>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-sm font-bold uppercase tracking-wide text-meda-ink-muted">
                      Wards
                    </h3>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {detail.wards.map((ward) => (
                        <span
                          key={ward.id}
                          className="rounded-full border border-meda-ink/10 px-3 py-1.5 text-xs text-meda-ink-secondary"
                        >
                          {ward.name} · {bedCategoryLabel(ward.category)}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div>
                    <h3 className="text-sm font-bold uppercase tracking-wide text-meda-ink-muted">
                      Bed-by-bed ({detail.beds.length})
                    </h3>
                    <div className="mt-3 grid gap-2 sm:grid-cols-2">
                      {detail.beds.map((bed) => (
                        <div
                          key={bed.id}
                          className="flex items-center justify-between rounded-2xl border border-meda-ink/8 px-4 py-3"
                        >
                          <div>
                            <p className="text-sm font-medium text-meda-ink">{bed.label}</p>
                            <p className="text-xs text-meda-ink-muted">
                              {bed.wardName ?? bedCategoryLabel(bed.category)}
                            </p>
                          </div>
                          <Badge
                            tone={
                              bed.state === 'AVAILABLE'
                                ? 'success'
                                : bed.state === 'OCCUPIED'
                                  ? 'neutral'
                                  : bed.state === 'AWAITING_CLEANING'
                                    ? 'warning'
                                    : 'info'
                            }
                          >
                            {bed.state.replace(/_/g, ' ')}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  </div>

                  <MapEmbed
                    lat={detail.hospital.location.lat}
                    lng={detail.hospital.location.lng}
                    label={detail.hospital.name}
                    height={200}
                  />
                </div>
              </>
            ) : null}
          </div>
        </div>
      )}
    </>
  );
}

function ResultsSummary({ items, total }: { items: HospitalSearchResultItem[]; total: number }) {
  const liveCount = items.filter((h) => h.liveConnected).length;
  const bedsAvailable = items.reduce((sum, h) => sum + h.totalAvailable, 0);
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <StatTile label="Hospitals found" value={String(total)} />
      <StatTile label="Beds free" value={String(bedsAvailable)} hint="as reported by facilities" />
      <StatTile
        label="Live bed feeds"
        value={`${liveCount} of ${items.length}`}
        hint="others: not connected"
      />
    </div>
  );
}

function StatTile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-2xl border border-meda-ink/8 bg-white px-4 py-3.5">
      <p className="text-xs font-medium uppercase tracking-wide text-meda-ink-muted">{label}</p>
      <p className="mt-1 font-display text-2xl font-bold text-meda-ink">{value}</p>
      {hint && <p className="mt-0.5 text-[11px] text-meda-ink-muted">{hint}</p>}
    </div>
  );
}

/**
 * One bed category with a capacity bar. The bar fill reflects only what the
 * facility reported — a red/empty bar is never presented as confirmed zero
 * capacity, and the source label always travels with the number.
 */
function AvailabilityBar({ summary }: { summary: BedAvailabilitySummary }) {
  const pct = summary.total > 0 ? Math.round((summary.available / summary.total) * 100) : 0;
  const fill =
    summary.available === 0
      ? 'bg-meda-ink/15'
      : pct < 20
        ? 'bg-amber-400'
        : 'bg-meda-primary';
  const sourceTone =
    summary.source === 'DEMO'
      ? 'accent'
      : summary.source === 'HIS' || summary.source === 'MANUAL'
        ? 'success'
        : 'neutral';
  return (
    <div className="rounded-2xl border border-meda-ink/8 px-3.5 py-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-meda-ink">
          {bedCategoryLabel(summary.category)}
        </span>
        <span className="text-xs text-meda-ink-muted">
          <span className="text-sm font-bold text-meda-ink">{summary.available}</span> / {summary.total}{' '}
          free
        </span>
      </div>
      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-meda-surface">
        <div
          className={cn('h-full rounded-full transition-all', fill)}
          style={{ width: `${summary.available > 0 ? Math.max(pct, 6) : 0}%` }}
        />
      </div>
      <div className="mt-2 flex items-center justify-between gap-2">
        <Badge tone={sourceTone}>{summary.source}</Badge>
        <span className="text-[11px] text-meda-ink-muted">
          {summary.occupied} occupied · updated {timeAgo(summary.lastUpdatedAt)}
        </span>
      </div>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  const tone =
    value === 'CONNECTED' ? 'success' : value === 'DEGRADED' ? 'warning' : value === 'ERROR' ? 'danger' : 'neutral';
  return (
    <div className="rounded-2xl bg-meda-surface px-4 py-3">
      <p className="text-xs font-medium uppercase tracking-wide text-meda-ink-muted">{label}</p>
      <div className="mt-1.5">
        <Badge tone={tone} dot>
          {value.replace(/_/g, ' ')}
        </Badge>
      </div>
    </div>
  );
}
