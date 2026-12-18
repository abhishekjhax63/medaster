'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  Skeleton,
  StatTile,
} from '@medaster/design-system';
import type {
  DoctorSearchQuery,
  DoctorSearchResponse,
  DoctorSearchResultItem,
  RecordDataSource,
} from '@medaster/shared-types';
import { api, errorMessage } from '@/lib/api';
import { useGeolocation } from '@/lib/geo';
import { formatDistance } from '@/lib/format';
import { PageHeader } from '@/components/dashboard/PageHeader';
import { ProvenanceBadge } from '@/components/dashboard/ProvenanceBadge';
import { MapEmbed } from '@/components/MapEmbed';

export default function DoctorsPage() {
  const geo = useGeolocation();
  const [radiusKm, setRadiusKm] = useState(25);
  const [speciality, setSpeciality] = useState('');
  const [query, setQuery] = useState('');
  const [city, setCity] = useState('');
  const [requireAccepting, setRequireAccepting] = useState(false);

  const [response, setResponse] = useState<DoctorSearchResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const search = useCallback(
    async (useLocation: boolean) => {
      setLoading(true);
      setError(null);
      try {
        const location = useLocation ? geo.coords ?? (await geo.request()) : undefined;
        const q: DoctorSearchQuery = {
          radiusKm,
          requireAccepting,
          ...(speciality.trim() ? { speciality: speciality.trim() } : {}),
          ...(query.trim() ? { query: query.trim() } : {}),
          ...(location
            ? { lat: location.lat, lng: location.lng }
            : city.trim()
              ? { city: city.trim() }
              : {}),
          pageSize: 12,
        };
        setResponse(await api.searchDoctors(q));
      } catch (err) {
        setError(errorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [radiusKm, speciality, query, city, requireAccepting, geo],
  );

  useEffect(() => {
    void search(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const items = response?.items ?? [];

  return (
    <>
      <PageHeader
        title="Doctors near you"
        description="Doctor records show their registration source and verification status. Directory entries drawn from OpenStreetMap are not verified qualifications. A REQUESTED appointment is not yet confirmed by the clinic."
      />

      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <Card className="h-fit lg:sticky lg:top-24">
          <h2 className="font-display text-lg font-semibold text-meda-ink">Find a doctor</h2>

          <div className="mt-5 space-y-4">
            <Input
              label="Speciality"
              value={speciality}
              onChange={(e) => setSpeciality(e.target.value)}
              placeholder="Cardiology, Dermatology…"
            />

            <Input
              label="Search name or keyword"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Dr. Sharma or diabetes"
            />

            <Input
              label="City (optional)"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Mumbai or 400058"
            />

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

            <label className="flex items-center gap-3 rounded-2xl border border-meda-ink/10 p-3">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-meda-ink/30 text-meda-primary focus:ring-meda-primary"
                checked={requireAccepting}
                onChange={(e) => setRequireAccepting(e.target.checked)}
              />
              <span className="text-sm text-meda-ink-secondary">Only accepting appointments</span>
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
              Search by city / speciality
            </Button>
          </div>
          {geo.error && <p className="mt-3 text-xs text-red-600">{geo.error}</p>}
        </Card>

        <div className="space-y-6">
          <MapEmbed
            lat={geo.coords?.lat ?? items[0]?.location?.lat}
            lng={geo.coords?.lng ?? items[0]?.location?.lng}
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
            <ErrorState
              title="Could not load doctors"
              description={error}
              onRetry={() => search(false)}
            />
          ) : (
            <>
              {response?.notice && (
                <p className="rounded-2xl bg-meda-surface px-4 py-3 text-xs leading-relaxed text-meda-ink-secondary">
                  {response.notice}
                </p>
              )}

              {items.length === 0 ? (
                <Card>
                  <EmptyState
                    title="No doctors found"
                    description="Try a wider radius, a different city, or clear the accepting-appointments filter."
                  />
                </Card>
              ) : (
                <>
                  <ResultsSummary items={items} />
                  <ul className="space-y-3">
                    {items.map((doctor) => (
                      <li key={doctor.id}>
                        <DoctorCard doctor={doctor} />
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </>
  );
}

function ResultsSummary({ items }: { items: DoctorSearchResultItem[] }) {
  const acceptingCount = items.filter((d) => d.isAcceptingAppointments).length;
  const verifiedCount = items.filter(
    (d) => d.verificationStatus === 'VERIFIED' || d.verificationStatus === 'PARTNER_CONFIRMED',
  ).length;
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <StatTile label="Doctors found" value={items.length} />
      <StatTile
        label="Accepting appointments"
        value={acceptingCount}
        hint={`out of ${items.length}`}
      />
      <StatTile
        label="Verified / partner-confirmed"
        value={verifiedCount}
        hint="others are unverified directory records"
      />
    </div>
  );
}

function DoctorCard({ doctor }: { doctor: DoctorSearchResultItem }) {
  const clinicLine = [doctor.clinicName, doctor.addressLine, doctor.city].filter(Boolean).join(' · ');

  return (
    <Card interactive={false}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-semibold text-meda-ink">{doctor.fullName}</h3>
            {doctor.isAcceptingAppointments && (
              <Badge tone="success" dot>
                Accepting appointments
              </Badge>
            )}
            <DataSourceBadge source={doctor.dataSource} />
          </div>

          {doctor.specialities.length > 0 && (
            <p className="mt-2 text-sm font-medium text-meda-ink-secondary">
              {doctor.specialities.join(' · ')}
            </p>
          )}

          {clinicLine && <p className="mt-1 text-sm text-meda-ink-secondary">{clinicLine}</p>}

          <p className="mt-1 text-xs text-meda-ink-muted">
            {doctor.yearsExperience !== null
              ? `${doctor.yearsExperience} yrs experience`
              : 'Experience not listed'}
            {' · '}
            {formatDistance(doctor.distanceMeters)} away
          </p>

          {doctor.languages.length > 0 && (
            <p className="mt-2 text-xs text-meda-ink-muted">
              Speaks: {doctor.languages.join(', ')}
            </p>
          )}
        </div>

        <div className="text-right">
          <p className="text-lg font-extrabold text-meda-ink">
            {doctor.consultationFee !== null ? `₹${doctor.consultationFee}` : 'Fee on request'}
          </p>
          <p className="text-xs font-medium text-meda-ink-muted">consultation</p>
        </div>
      </div>

      {doctor.dataSource === 'OSM' && (
        <p className="mt-3 rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs leading-relaxed text-amber-800">
          This is a directory listing from OpenStreetMap. Registration details and qualifications
          have not been verified by MEDASTER — confirm the doctor's credentials before booking.
        </p>
      )}

      <div className="mt-4">
        <ProvenanceBadge provenance={doctor.provenance} />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-meda-ink/8 pt-4">
        <Link
          href={`/dashboard/doctors/${doctor.id}`}
          className="text-sm font-semibold text-meda-green-deep hover:underline"
        >
          View &amp; book
        </Link>
      </div>
    </Card>
  );
}

function DataSourceBadge({ source }: { source: RecordDataSource }) {
  const label =
    source === 'OSM'
      ? 'OpenStreetMap directory'
      : source === 'PLATFORM'
        ? 'Platform record'
        : 'Partner / HIS feed';
  const tone = source === 'OSM' ? 'warning' : source === 'PLATFORM' ? 'info' : 'success';
  return <Badge tone={tone}>{label}</Badge>;
}
