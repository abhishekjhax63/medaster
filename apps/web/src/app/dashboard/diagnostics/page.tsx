'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  Select,
  Skeleton,
  StatTile,
} from '@medaster/design-system';
import type { DiagnosticPriceOption, DiagnosticSearchResponse } from '@medaster/shared-types';
import { api, errorMessage } from '@/lib/api';
import { useGeolocation } from '@/lib/geo';
import { formatDistance, timeAgo } from '@/lib/format';
import { PRICE_STATUS_LABELS, priceStatusTone } from '@/lib/labels';
import { PageHeader } from '@/components/dashboard/PageHeader';
import { ProvenanceBadge } from '@/components/dashboard/ProvenanceBadge';

export default function DiagnosticsPage() {
  const geo = useGeolocation();

  const [test, setTest] = useState('');
  const [city, setCity] = useState('');
  const [category, setCategory] = useState('');
  const [radiusKm, setRadiusKm] = useState(25);
  const [homeCollection, setHomeCollection] = useState(false);
  const [sort, setSort] = useState<'price' | 'distance'>('price');

  const [data, setData] = useState<DiagnosticSearchResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const search = useCallback(
    async (useLocation: boolean, testOverride?: string) => {
      const term = (testOverride ?? test).trim();
      setLoading(true);
      setError(null);
      try {
        const location = useLocation ? geo.coords ?? (await geo.request()) : undefined;
        const res = await api.searchDiagnostics({
          radiusKm,
          sort,
          homeCollection,
          ...(term ? { test: term } : {}),
          ...(category.trim() ? { category: category.trim() } : {}),
          ...(location ? { lat: location.lat, lng: location.lng } : city.trim() ? { city: city.trim() } : {}),
          pageSize: 20,
        });
        setData(res);
      } catch (err) {
        setError(errorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [radiusKm, sort, homeCollection, test, category, city, geo],
  );

  useEffect(() => {
    const initial = new URLSearchParams(window.location.search).get('test') ?? '';
    if (initial) setTest(initial);
    void search(false, initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const prices = useMemo<DiagnosticPriceOption[]>(() => {
    const rows = [...(data?.prices ?? [])];
    rows.sort((a, b) => {
      if (sort === 'price') {
        if (a.amount === null && b.amount === null) return 0;
        if (a.amount === null) return 1;
        if (b.amount === null) return -1;
        return a.amount - b.amount;
      }
      if (a.distanceMeters === null && b.distanceMeters === null) return 0;
      if (a.distanceMeters === null) return 1;
      if (b.distanceMeters === null) return -1;
      return a.distanceMeters - b.distanceMeters;
    });
    return rows;
  }, [data, sort]);

  const pricedCount = prices.filter((p) => p.amount !== null).length;
  const cheapestVerified = prices
    .filter((p) => p.amount !== null && p.price?.verificationStatus === 'VERIFIED')
    .reduce<{ amount: number; currency: string } | null>((best, p) => {
      if (p.amount === null) return best;
      if (!best || p.amount < best.amount) return { amount: p.amount, currency: p.currency };
      return best;
    }, null);

  return (
    <>
      <PageHeader
        title="Smart Diagnostic Finder"
        description="Compare test prices across labs near you. A price is only shown when a lab has published a verified price — an unavailable price is never estimated or invented. Every price carries its own source, verification status and capture date."
        actions={
          <Link
            href={`/dashboard/diagnostics/compare${test.trim() ? `?test=${encodeURIComponent(test.trim())}` : ''}`}
            className="rounded-full border border-meda-ink/12 bg-white/70 px-4 py-2 text-sm font-semibold text-meda-ink transition hover:border-meda-primary"
          >
            Compare up to 4 labs →
          </Link>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <Card className="h-fit lg:sticky lg:top-24">
          <h2 className="font-display text-lg font-semibold text-meda-ink">Find a test</h2>

          <div className="mt-5 space-y-4">
            <Input
              label="Test name"
              value={test}
              onChange={(e) => setTest(e.target.value)}
              placeholder="e.g. CBC, Lipid profile"
            />
            <Input
              label="City"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Mumbai"
            />
            <Input
              label="Category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="e.g. Haematology"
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
                checked={homeCollection}
                onChange={(e) => setHomeCollection(e.target.checked)}
              />
              <span className="text-sm text-meda-ink-secondary">Home collection only</span>
            </label>

            <Select
              label="Sort by"
              value={sort}
              onChange={(e) => setSort(e.target.value as 'price' | 'distance')}
            >
              <option value="price">Lowest price first</option>
              <option value="distance">Nearest first</option>
            </Select>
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
              Search
            </Button>
          </div>
          {geo.error && <p className="mt-3 text-xs text-red-600">{geo.error}</p>}
        </Card>

        <div className="space-y-6">
          {loading ? (
            <div className="space-y-3">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-40" />
              ))}
            </div>
          ) : error ? (
            <ErrorState title="Could not load results" description={error} onRetry={() => search(false)} />
          ) : !data ? null : (
            <>
              <p className="rounded-2xl bg-meda-surface px-4 py-3 text-xs leading-relaxed text-meda-ink-secondary">
                {data.notice}
              </p>

              <div className="grid gap-3 sm:grid-cols-3">
                <StatTile label="Labs found" value={data.labs.length} />
                <StatTile
                  label="Tests priced"
                  value={pricedCount}
                  hint="rows with a published price"
                />
                <StatTile
                  label="Cheapest verified"
                  value={cheapestVerified ? `${cheapestVerified.currency} ${cheapestVerified.amount}` : '—'}
                  hint="verified prices only"
                />
              </div>

              {prices.length > 0 && (
                <Card>
                  <h3 className="text-sm font-bold uppercase tracking-wide text-meda-ink-muted">
                    Price comparison
                  </h3>
                  <div className="mt-3 overflow-x-auto rounded-2xl border border-meda-ink/8">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-meda-surface text-xs uppercase tracking-wide text-meda-ink-muted">
                        <tr>
                          <th className="px-4 py-2.5 font-semibold">Lab</th>
                          <th className="px-4 py-2.5 font-semibold">Test</th>
                          <th className="px-4 py-2.5 font-semibold">Distance</th>
                          <th className="px-4 py-2.5 font-semibold">Price</th>
                          <th className="px-4 py-2.5 font-semibold">Home collection</th>
                        </tr>
                      </thead>
                      <tbody>
                        {prices.map((row) => (
                          <tr
                            key={`${row.labId}-${row.testId}`}
                            className="border-t border-meda-ink/8 align-top"
                          >
                            <td className="px-4 py-2.5">
                              <Link
                                href={`/dashboard/diagnostics/${row.labId}`}
                                className="font-medium text-meda-ink hover:text-meda-green-deep hover:underline"
                              >
                                {row.labName}
                              </Link>
                              {row.labCity ? (
                                <p className="text-xs text-meda-ink-muted">{row.labCity}</p>
                              ) : null}
                            </td>
                            <td className="px-4 py-2.5 text-meda-ink-secondary">{row.testName}</td>
                            <td className="px-4 py-2.5 text-meda-ink-secondary">
                              {formatDistance(row.distanceMeters)}
                            </td>
                            <td className="px-4 py-2.5">
                              {row.amount !== null && row.price ? (
                                <div className="flex flex-col gap-1">
                                  <span className="font-semibold text-meda-ink">
                                    {row.currency} {row.amount}
                                  </span>
                                  <div className="flex flex-wrap items-center gap-2">
                                    <Badge tone={priceStatusTone(row.price.verificationStatus)}>
                                      {PRICE_STATUS_LABELS[row.price.verificationStatus] ??
                                        row.price.verificationStatus}
                                    </Badge>
                                    <span className="text-[11px] text-meda-ink-muted">
                                      captured {timeAgo(row.price.capturedAt)}
                                    </span>
                                  </div>
                                </div>
                              ) : (
                                <span className="text-sm italic text-meda-ink-muted">
                                  Price not published
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-2.5 text-meda-ink-secondary">
                              {row.homeCollectionAvailable
                                ? row.homeCollectionFee !== null
                                  ? `Yes · ${row.currency} ${row.homeCollectionFee} fee`
                                  : 'Yes'
                                : 'No'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              )}

              <div>
                <h3 className="text-sm font-bold uppercase tracking-wide text-meda-ink-muted">Labs</h3>
                {data.labs.length === 0 ? (
                  <Card className="mt-3">
                    <EmptyState
                      title="No labs found"
                      description="Try a wider radius, a different city, or remove the home-collection filter."
                    />
                  </Card>
                ) : (
                  <ul className="mt-3 space-y-3">
                    {data.labs.map((lab) => (
                      <li key={lab.id}>
                        <Card interactive={false}>
                          <div className="flex flex-wrap items-start justify-between gap-4">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <Link
                                  href={`/dashboard/diagnostics/${lab.id}`}
                                  className="text-base font-semibold text-meda-ink hover:text-meda-green-deep hover:underline"
                                >
                                  {lab.name}
                                </Link>
                                <Badge tone={lab.homeCollectionAvailable ? 'success' : 'neutral'}>
                                  {lab.homeCollectionAvailable
                                    ? `Home collection${
                                        lab.homeCollectionFee !== null
                                          ? ` · ${lab.homeCollectionFee} fee`
                                          : ''
                                      }`
                                    : 'Lab visit only'}
                                </Badge>
                              </div>
                              <p className="mt-2 text-sm text-meda-ink-secondary">
                                {[lab.city, lab.state].filter(Boolean).join(', ') ||
                                  'Location not published'}
                              </p>
                              <p className="mt-1 text-xs text-meda-ink-muted">
                                {formatDistance(lab.distanceMeters)} away · {lab.testCount} tests listed
                              </p>
                              {lab.accreditations.length > 0 && (
                                <div className="mt-2 flex flex-wrap gap-1.5">
                                  {lab.accreditations.map((a) => (
                                    <span
                                      key={a}
                                      className="rounded-full border border-meda-ink/10 px-2.5 py-1 text-[11px] text-meda-ink-secondary"
                                    >
                                      {a}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                            <Link
                              href={`/dashboard/diagnostics/${lab.id}`}
                              className="text-sm font-semibold text-meda-green-deep hover:underline"
                            >
                              View tests &amp; book →
                            </Link>
                          </div>
                          <div className="mt-4 border-t border-meda-ink/8 pt-4">
                            <ProvenanceBadge provenance={lab.provenance} />
                          </div>
                        </Card>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
}
