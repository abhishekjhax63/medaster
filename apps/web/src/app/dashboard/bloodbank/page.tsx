'use client';

import { useCallback, useEffect, useState } from 'react';
import { Badge, Button, buttonClasses, Card, EmptyState, Input, Select, Skeleton } from '@medaster/design-system';
import {
  BLOOD_COMPONENTS,
  BLOOD_COMPONENT_LABELS,
  BLOOD_GROUPS,
  BLOOD_REQUEST_STATUSES,
  type BloodComponent,
  type BloodGroup,
  type BloodRequest,
  type BloodRequestStatus,
  type BloodSearchResponse,
  type GeoPoint,
  type NearbyFacilityResponse,
} from '@medaster/shared-types';
import { api, errorMessage } from '@/lib/api';
import { useGeolocation } from '@/lib/geo';
import { useAsync } from '@/lib/useAsync';
import { PageHeader } from '@/components/dashboard/PageHeader';
import { MapEmbed } from '@/components/MapEmbed';
import { BloodRequestForm } from '@/components/dashboard/bloodbank/BloodRequestForm';
import { DonorForm } from '@/components/dashboard/bloodbank/DonorForm';
import {
  bloodComponentLabel,
  bloodGroupLabel,
  formatDistance,
  stockTone,
  timeAgo,
} from '@/lib/format';

type Tab = 'search' | 'requests' | 'donate';

export default function BloodBankPage() {
  const geo = useGeolocation();
  const [tab, setTab] = useState<Tab>('search');

  const [bloodGroup, setBloodGroup] = useState<BloodGroup>('O+');
  const [component, setComponent] = useState<BloodComponent | ''>('');
  const [radiusKm, setRadiusKm] = useState(190);
  const [city, setCity] = useState('');
  const [results, setResults] = useState<BloodSearchResponse | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [showRequestForm, setShowRequestForm] = useState(false);

  // Real, map-sourced directory of hospitals near the user (never live stock).
  const [nearby, setNearby] = useState<NearbyFacilityResponse | null>(null);
  const [nearbyLoading, setNearbyLoading] = useState(false);

  const myRequests = useAsync(() => api.listMyBloodRequests(), []);

  const loadNearby = useCallback(
    async (point: GeoPoint, km: number) => {
      setNearbyLoading(true);
      try {
        setNearby(await api.nearbyHospitals({ lat: point.lat, lng: point.lng, radiusKm: km, limit: 40 }));
      } catch {
        setNearby(null);
      } finally {
        setNearbyLoading(false);
      }
    },
    [],
  );

  const runSearch = useCallback(
    async (useLocation: boolean) => {
      setSearching(true);
      setSearchError(null);
      try {
        const location = useLocation ? geo.coords ?? (await geo.request()) : undefined;
        const res = await api.searchBlood({
          bloodGroup,
          ...(component ? { component } : {}),
          radiusKm,
          ...(location ? { location } : city.trim() ? { city: city.trim() } : {}),
          pageSize: 20,
        });
        setResults(res);
        // When we know where the user is, also fetch the real nearby-hospital directory.
        if (location) void loadNearby(location, radiusKm);
      } catch (err) {
        setSearchError(errorMessage(err));
      } finally {
        setSearching(false);
      }
    },
    [bloodGroup, component, radiusKm, city, geo, loadNearby],
  );

  // Ask for live location on first load so results are automatically nearby.
  useEffect(() => {
    void runSearch(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function updateRequestStatus(id: string, status: BloodRequestStatus) {
    void api
      .updateBloodRequestStatus(id, { status })
      .then(() => myRequests.reload())
      .catch(() => undefined);
  }

  return (
    <>
      <PageHeader
        title="BloodBank"
        description="Find facility-reported blood stock near you and raise a request. Results show verification and freshness so you can confirm directly with the facility."
        actions={
          <Button variant="primary" size="sm" onClick={() => setShowRequestForm((v) => !v)}>
            {showRequestForm ? 'Hide request form' : 'Raise a blood request'}
          </Button>
        }
      />

      <div className="mb-7 flex gap-1 rounded-full bg-meda-surface p-1 shadow-sm sm:inline-flex">
        {(
          [
            ['search', 'Find blood'],
            ['requests', 'My requests'],
            ['donate', 'Become a donor'],
          ] as [Tab, string][]
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => setTab(value)}
            className={`flex-1 rounded-full px-5 py-2 text-sm font-semibold transition sm:flex-none ${
              tab === value ? 'bg-white text-meda-ink shadow-soft' : 'text-meda-ink-muted hover:text-meda-ink'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {showRequestForm && (
        <div className="mb-6">
          <BloodRequestForm
            onClose={() => setShowRequestForm(false)}
            onCreated={() => {
              setShowRequestForm(false);
              void myRequests.reload();
              setTab('requests');
            }}
          />
        </div>
      )}

      {tab === 'search' && (
        <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
          <Card className="h-fit lg:sticky lg:top-24">
            <h2 className="font-display text-lg font-semibold text-meda-ink">Search criteria</h2>

            <div className="mt-5">
              <p className="mb-2 text-sm font-medium text-meda-ink">Blood group</p>
              <div className="grid grid-cols-4 gap-2">
                {BLOOD_GROUPS.map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setBloodGroup(g)}
                    className={`rounded-xl border py-2.5 text-sm font-bold transition ${
                      bloodGroup === g
                        ? 'border-meda-primary/40 bg-meda-green-soft text-meda-green-deep'
                        : 'border-meda-ink/10 text-meda-ink-secondary hover:border-meda-primary/40'
                    }`}
                  >
                    {bloodGroupLabel(g)}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-5 space-y-4">
              <Select
                label="Component"
                value={component}
                onChange={(e) => setComponent(e.target.value as BloodComponent | '')}
              >
                <option value="">Any component</option>
                {BLOOD_COMPONENTS.map((c) => (
                  <option key={c} value={c}>
                    {BLOOD_COMPONENT_LABELS[c]}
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
                placeholder="Mumbai or 400053"
                hint="Used when you search without your current location."
              />
            </div>

            <div className="mt-6 space-y-2">
              <Button
                fullWidth
                loading={geo.loading}
                onClick={async () => {
                  await geo.request();
                  await runSearch(true);
                }}
              >
                Use my location
              </Button>
              <Button
                fullWidth
                variant="outline"
                loading={searching}
                onClick={() => runSearch(false)}
              >
                Search by city
              </Button>
              <Button
                fullWidth
                variant="outline"
                loading={nearbyLoading}
                onClick={async () => {
                  const point = geo.coords ?? (await geo.request());
                  if (point) await loadNearby(point, radiusKm);
                }}
              >
                Hospitals within {radiusKm} km
              </Button>
            </div>

            {geo.error && <p className="mt-3 text-xs text-red-600">{geo.error}</p>}
          </Card>

          <div className="space-y-6">
            <MapEmbed
              lat={geo.coords?.lat ?? results?.items[0]?.location.lat}
              lng={geo.coords?.lng ?? results?.items[0]?.location.lng}
              label="Search area"
              height={220}
            />

            {(nearby || nearbyLoading) && (
              <Card>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-display text-lg font-semibold text-meda-ink">
                    Hospitals near you
                  </h2>
                  <Badge tone="info">Real map directory</Badge>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-meda-ink-muted">
                  {nearby?.notice ??
                    'Directory results come from public map data and do not show live blood or bed availability.'}
                </p>

                {nearbyLoading ? (
                  <div className="mt-4 space-y-2">
                    {[0, 1].map((i) => (
                      <Skeleton key={i} className="h-14" />
                    ))}
                  </div>
                ) : !nearby || nearby.items.length === 0 ? (
                  <p className="mt-4 rounded-2xl bg-meda-surface px-4 py-3 text-sm text-meda-ink-secondary">
                    {nearby && !nearby.configured
                      ? 'No map provider is configured, so nearby hospitals cannot be listed.'
                      : `No hospitals found within ${nearby?.radiusKm ?? radiusKm} km of your location.`}
                  </p>
                ) : (
                  <ul className="mt-4 space-y-2">
                    {nearby.items.map((f) => (
                      <li key={f.id} className="rounded-2xl border border-meda-ink/8 px-4 py-3">
                        <div className="flex items-center justify-between gap-4">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-meda-ink">{f.name}</p>
                            <p className="truncate text-xs text-meda-ink-muted">{f.address}</p>
                          </div>
                          <div className="shrink-0 text-right">
                            <p className="text-sm font-bold text-meda-ink">
                              {formatDistance(f.distanceMeters)}
                            </p>
                            <p className="text-[11px] uppercase tracking-wide text-meda-ink-muted">
                              {f.kind.toLowerCase()}
                            </p>
                          </div>
                          {f.phone && (
                            <a
                              href={`tel:${f.phone}`}
                              className={buttonClasses({ variant: 'outline', size: 'sm' })}
                            >
                              Call
                            </a>
                          )}
                        </div>

                        {f.blood && f.blood.groups.length > 0 ? (
                          <div className="mt-3 border-t border-meda-ink/8 pt-3">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-[11px] font-bold uppercase tracking-wide text-meda-ink-muted">
                                Blood reported
                              </span>
                              {f.blood.groups.map((g) => (
                                <span
                                  key={g.bloodGroup}
                                  className="inline-flex items-center gap-1 rounded-full bg-meda-green-soft px-2.5 py-1 text-xs font-semibold text-meda-green-deep"
                                >
                                  {bloodGroupLabel(g.bloodGroup)}
                                  <span className="text-meda-ink-secondary">· {g.unitsAvailable}u</span>
                                  <Badge tone={stockTone(g.stockStatus)} dot>
                                    {g.stockStatus.replace(/_/g, ' ')}
                                  </Badge>
                                </span>
                              ))}
                            </div>
                            {f.blood.lastUpdatedAt && (
                              <p className="mt-1.5 text-[11px] text-meda-ink-muted">
                                Updated {timeAgo(f.blood.lastUpdatedAt)} · reported by{' '}
                                {f.blood.facilityName}
                              </p>
                            )}
                          </div>
                        ) : (
                          <p className="mt-2 text-[11px] text-meda-ink-muted">
                            Blood stock not reported to MEDASTER — call the hospital to confirm.
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            )}

            {searching ? (
              <div className="space-y-3">
                {[0, 1, 2].map((i) => (
                  <Skeleton key={i} className="h-32" />
                ))}
              </div>
            ) : searchError ? (
              <Card className="border-red-200 bg-red-50">
                <p className="text-sm text-red-700">{searchError}</p>
                <Button variant="outline" size="sm" className="mt-4" onClick={() => runSearch(false)}>
                  Try again
                </Button>
              </Card>
            ) : !results || results.items.length === 0 ? (
              <Card>
                <EmptyState
                  title="No matching stock found"
                  description="Try widening the radius, searching a city, or choosing a different component."
                />
              </Card>
            ) : (
              <>
                <Card className="border-meda-primary/25 bg-meda-green-soft/50">
                  <p className="text-sm text-meda-ink-secondary">{results.notice}</p>
                  <p className="mt-1 text-xs text-meda-ink-muted">
                    Freshness window: {results.freshnessWindowMinutes} minutes ·{' '}
                    {results.items.length} result{results.items.length === 1 ? '' : 's'}
                  </p>
                </Card>

                <ul className="space-y-3">
                  {results.items.map((item) => (
                    <li key={item.id}>
                      <Card interactive={false}>
                        <div className="flex flex-wrap items-start justify-between gap-4">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-base font-semibold text-meda-ink">
                                {item.facilityName}
                              </h3>
                              {item.isDemo && <Badge tone="accent">DEMO</Badge>}
                              <Badge tone={item.facilityType === 'BLOOD_BANK' ? 'info' : 'neutral'}>
                                {item.facilityType === 'BLOOD_BANK' ? 'Blood bank' : 'Hospital'}
                              </Badge>
                              <Badge
                                tone={
                                  item.verificationStatus === 'VERIFIED'
                                    ? 'success'
                                    : item.verificationStatus === 'REJECTED'
                                      ? 'danger'
                                      : 'warning'
                                }
                              >
                                {item.verificationStatus}
                              </Badge>
                            </div>
                            <p className="mt-2 text-sm text-meda-ink-secondary">{item.address}</p>
                            <p className="mt-1 text-xs text-meda-ink-muted">
                              Updated {timeAgo(item.lastUpdatedAt)}
                              {item.expiresAt ? ` · expires ${new Date(item.expiresAt).toLocaleDateString()}` : ''}
                            </p>
                          </div>

                          <div className="text-right">
                            <p className="text-2xl font-extrabold text-meda-ink">
                              {item.unitsAvailable}
                              <span className="ml-1 text-sm font-medium text-meda-ink-muted">units</span>
                            </p>
                            <div className="mt-1.5 flex items-center justify-end gap-2">
                              <Badge tone={stockTone(item.stockStatus)} dot>
                                {item.stockStatus.replace(/_/g, ' ')}
                              </Badge>
                              {!item.isFresh && <Badge tone="warning">stale</Badge>}
                            </div>
                          </div>
                        </div>

                        <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-meda-ink/8 pt-4">
                          <span className="rounded-full bg-meda-green-soft px-3 py-1 text-xs font-bold text-meda-green-deep">
                            {bloodGroupLabel(item.bloodGroup)}
                          </span>
                          <span className="text-sm text-meda-ink-secondary">
                            {bloodComponentLabel(item.component)}
                          </span>
                          <span className="text-sm text-meda-ink-muted">
                            {formatDistance(item.distanceMeters)} away
                          </span>
                          <a
                            href={`tel:${item.phone}`}
                            className={buttonClasses({ variant: 'outline', size: 'sm', className: 'ml-auto' })}
                          >
                            Call {item.phone}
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
      )}

      {tab === 'requests' && (
        <div className="space-y-6">
          <Card>
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-meda-ink">My blood requests</h2>
              <Button variant="outline" size="sm" onClick={myRequests.reload} loading={myRequests.loading}>
                Refresh
              </Button>
            </div>

            <div className="mt-5">
              {myRequests.loading ? (
                <div className="space-y-3">
                  {[0, 1].map((i) => (
                    <Skeleton key={i} className="h-24" />
                  ))}
                </div>
              ) : (myRequests.data ?? []).length === 0 ? (
                <EmptyState
                  title="No requests raised yet"
                  description="Raise a request and you can track its status here as blood banks respond."
                  action={<Button onClick={() => setShowRequestForm(true)}>Raise a request</Button>}
                />
              ) : (
                <ul className="space-y-3">
                  {(myRequests.data ?? []).map((request: BloodRequest) => (
                    <li key={request.id} className="rounded-2xl border border-meda-ink/8 p-4">
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                          <p className="text-sm font-semibold text-meda-ink">
                            {request.patientName} · {bloodGroupLabel(request.bloodGroup)}
                          </p>
                          <p className="mt-1 text-xs text-meda-ink-muted">
                            {request.unitsRequired} unit{request.unitsRequired === 1 ? '' : 's'} ·{' '}
                            {bloodComponentLabel(request.component)}
                            {request.hospitalName ? ` · ${request.hospitalName}` : ''}
                          </p>
                          <p className="mt-1 text-xs text-meda-ink-muted">
                            Raised {timeAgo(request.createdAt)} · contact {request.contactName}
                          </p>
                        </div>
                        <div className="flex flex-col items-end gap-2">
                          <div className="flex items-center gap-2">
                            <Badge
                              tone={
                                request.urgency === 'CRITICAL'
                                  ? 'danger'
                                  : request.urgency === 'URGENT'
                                    ? 'warning'
                                    : 'neutral'
                              }
                            >
                              {request.urgency}
                            </Badge>
                            <Badge
                              tone={
                                request.status === 'FULFILLED'
                                  ? 'success'
                                  : request.status === 'CANCELLED'
                                    ? 'neutral'
                                    : 'info'
                              }
                              dot
                            >
                              {request.status}
                            </Badge>
                          </div>
                          {request.status !== 'FULFILLED' && request.status !== 'CANCELLED' && (
                            <Select
                              aria-label="Update request status"
                              className="h-9 text-xs"
                              value={request.status}
                              onChange={(e) => updateRequestStatus(request.id, e.target.value as BloodRequestStatus)}
                            >
                              {BLOOD_REQUEST_STATUSES.map((s) => (
                                <option key={s} value={s}>
                                  Mark {s.toLowerCase()}
                                </option>
                              ))}
                            </Select>
                          )}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Card>
        </div>
      )}

      {tab === 'donate' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <DonorForm />
          <Card className="h-fit">
            <h3 className="font-display text-lg font-semibold text-meda-ink">Why donate with MEDASTER?</h3>
            <ul className="mt-4 space-y-3 text-sm leading-relaxed text-meda-ink-secondary">
              {[
                'Your number is only shared when a matching request is raised near you.',
                'We never publish donor phone numbers publicly.',
                'Consent is explicit and you can withdraw at any time.',
                'Your last donation date is used to avoid contacting you too soon.',
              ].map((item) => (
                <li key={item} className="flex gap-3">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-meda-green-soft text-meda-green-deep">
                    <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none">
                      <path d="m5 13 4 4L19 7" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                    </svg>
                  </span>
                  {item}
                </li>
              ))}
            </ul>
            <p className="mt-6 rounded-2xl bg-meda-surface px-4 py-3 text-xs text-meda-ink-muted">
              Medically, most healthy adults can donate whole blood every three months. Always follow
              your blood bank&apos;s guidance.
            </p>
          </Card>
        </div>
      )}
    </>
  );
}
