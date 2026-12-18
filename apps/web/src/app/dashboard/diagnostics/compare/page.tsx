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
  cn,
} from '@medaster/design-system';
import type { DiagnosticPriceOption, DiagnosticSearchResponse } from '@medaster/shared-types';
import { api, errorMessage } from '@/lib/api';
import { useGeolocation } from '@/lib/geo';
import { formatDistance, timeAgo } from '@/lib/format';
import { PRICE_STATUS_LABELS, priceStatusTone } from '@/lib/labels';
import { PageHeader } from '@/components/dashboard/PageHeader';

const MAX_COMPARE = 4;

export default function DiagnosticsComparePage() {
  const geo = useGeolocation();

  const [test, setTest] = useState('');
  const [city, setCity] = useState('');
  const [radiusKm, setRadiusKm] = useState(25);

  const [data, setData] = useState<DiagnosticSearchResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>([]);

  useEffect(() => {
    const initial = new URLSearchParams(window.location.search).get('test') ?? '';
    if (initial) setTest(initial);
  }, []);

  const search = useCallback(
    async (useLocation: boolean) => {
      if (!test.trim()) {
        setError('Enter a test name to compare prices.');
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const location = useLocation ? geo.coords ?? (await geo.request()) : undefined;
        const res = await api.searchDiagnostics({
          test: test.trim(),
          radiusKm,
          sort: 'price',
          ...(location ? { lat: location.lat, lng: location.lng } : city.trim() ? { city: city.trim() } : {}),
          pageSize: 40,
        });
        setData(res);
        setSelected([]);
      } catch (err) {
        setError(errorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [test, radiusKm, city, geo],
  );

  const options = useMemo<DiagnosticPriceOption[]>(() => data?.prices ?? [], [data]);

  const key = (row: DiagnosticPriceOption) => `${row.labId}-${row.testId}`;

  const chosen = useMemo(
    () => options.filter((row) => selected.includes(key(row))),
    [options, selected],
  );

  const cheapestVerified = useMemo(() => {
    let bestKey: string | null = null;
    let bestAmount = Number.POSITIVE_INFINITY;
    for (const r of chosen) {
      if (r.amount !== null && r.price?.verificationStatus === 'VERIFIED' && r.amount < bestAmount) {
        bestAmount = r.amount;
        bestKey = `${r.labId}-${r.testId}`;
      }
    }
    return bestKey;
  }, [chosen]);

  function toggle(row: DiagnosticPriceOption) {
    const k = key(row);
    setSelected((prev) => {
      if (prev.includes(k)) return prev.filter((x) => x !== k);
      if (prev.length >= MAX_COMPARE) return prev;
      return [...prev, k];
    });
  }

  return (
    <>
      <PageHeader
        title="Compare diagnostic prices"
        description={`Place up to ${MAX_COMPARE} labs side by side for the same test. Every price carries its own source and verification status — a lab without a published price is shown as "price not published", never estimated.`}
        actions={
          <Link
            href="/dashboard/diagnostics"
            className="text-sm font-semibold text-meda-green-deep hover:underline"
          >
            ← Back to search
          </Link>
        }
      />

      <Card className="mb-6">
        <div className="grid gap-4 sm:grid-cols-3">
          <Input
            label="Test name"
            value={test}
            onChange={(e) => setTest(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void search(false);
            }}
            placeholder="e.g. CBC, Lipid profile"
          />
          <Input
            label="City (optional)"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="Mumbai"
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
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            loading={loading || geo.loading}
            onClick={async () => {
              await geo.request();
              await search(true);
            }}
          >
            Compare near me
          </Button>
          <Button variant="outline" loading={loading} onClick={() => void search(false)}>
            Compare
          </Button>
        </div>
        {geo.error && <p className="mt-2 text-xs text-red-600">{geo.error}</p>}
      </Card>

      {loading ? (
        <Skeleton className="h-64" />
      ) : error ? (
        <ErrorState title="Could not run the comparison" description={error} />
      ) : !data ? (
        <Card>
          <EmptyState
            title="Pick a test to compare"
            description="Enter a test name, then choose up to four labs to place side by side."
          />
        </Card>
      ) : options.length === 0 ? (
        <Card>
          <EmptyState
            title="No labs found for this test"
            description="Try a wider radius, a different city, or a different test name."
          />
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
          <Card className="h-fit lg:sticky lg:top-24">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-meda-ink">Select labs</h2>
              <span className="text-xs text-meda-ink-muted">
                {selected.length}/{MAX_COMPARE}
              </span>
            </div>
            <ul className="mt-4 space-y-2">
              {options.map((row) => {
                const k = key(row);
                const isSelected = selected.includes(k);
                const disabled = !isSelected && selected.length >= MAX_COMPARE;
                return (
                  <li key={k}>
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => toggle(row)}
                      className={cn(
                        'flex w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left text-sm transition',
                        isSelected
                          ? 'border-meda-primary/60 bg-meda-green-soft'
                          : 'border-meda-ink/10 hover:border-meda-primary/40',
                        disabled && 'opacity-40',
                      )}
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-medium text-meda-ink">{row.labName}</span>
                        <span className="block text-xs text-meda-ink-muted">
                          {formatDistance(row.distanceMeters)} ·{' '}
                          {row.amount !== null ? `${row.currency} ${row.amount}` : 'price not published'}
                        </span>
                      </span>
                      <span
                        className={cn(
                          'flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[11px] font-bold',
                          isSelected
                            ? 'border-meda-primary bg-meda-primary text-white'
                            : 'border-meda-ink/25 text-transparent',
                        )}
                      >
                        ✓
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </Card>

          <div>
            {chosen.length === 0 ? (
              <Card>
                <EmptyState
                  title="Nothing selected yet"
                  description={`Choose up to ${MAX_COMPARE} labs on the left to see a side-by-side comparison for "${test.trim()}".`}
                />
              </Card>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] border-separate border-spacing-0 text-left text-sm">
                  <thead>
                    <tr>
                      <th className="sticky left-0 z-10 bg-meda-surface px-4 py-3 text-xs font-semibold uppercase tracking-wide text-meda-ink-muted">
                        Attribute
                      </th>
                      {chosen.map((row) => (
                        <th
                          key={key(row)}
                          className={cn(
                            'px-4 py-3 align-bottom',
                            cheapestVerified === key(row) && 'bg-meda-green-soft',
                          )}
                        >
                          <Link
                            href={`/dashboard/diagnostics/${row.labId}`}
                            className="font-semibold text-meda-ink hover:text-meda-green-deep hover:underline"
                          >
                            {row.labName}
                          </Link>
                          <p className="mt-0.5 text-xs font-normal text-meda-ink-muted">
                            {row.labCity ?? 'Location not published'}
                          </p>
                          {cheapestVerified === key(row) && (
                            <Badge tone="success">Cheapest verified</Badge>
                          )}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <CompareRow
                      label="Price"
                      chosen={chosen}
                      cheapestVerified={cheapestVerified}
                      render={(row) =>
                        row.amount !== null ? (
                          <span className="text-base font-bold text-meda-ink">
                            {row.currency} {row.amount}
                          </span>
                        ) : (
                          <span className="italic text-meda-ink-muted">Price not published</span>
                        )
                      }
                    />
                    <CompareRow
                      label="Price status"
                      chosen={chosen}
                      cheapestVerified={cheapestVerified}
                      render={(row) =>
                        row.price ? (
                          <div className="flex flex-col gap-1">
                            <Badge tone={priceStatusTone(row.price.verificationStatus)}>
                              {PRICE_STATUS_LABELS[row.price.verificationStatus] ??
                                row.price.verificationStatus}
                            </Badge>
                            <span className="text-[11px] text-meda-ink-muted">
                              captured {timeAgo(row.price.capturedAt)}
                            </span>
                          </div>
                        ) : (
                          <span className="text-meda-ink-muted">—</span>
                        )
                      }
                    />
                    <CompareRow
                      label="Distance"
                      chosen={chosen}
                      cheapestVerified={cheapestVerified}
                      render={(row) => formatDistance(row.distanceMeters)}
                    />
                    <CompareRow
                      label="Home collection"
                      chosen={chosen}
                      cheapestVerified={cheapestVerified}
                      render={(row) =>
                        row.homeCollectionAvailable
                          ? row.homeCollectionFee !== null
                            ? `Yes · ${row.currency} ${row.homeCollectionFee}`
                            : 'Yes'
                          : 'No'
                      }
                    />
                    <CompareRow
                      label="Book"
                      chosen={chosen}
                      cheapestVerified={cheapestVerified}
                      render={(row) => (
                        <Link
                          href={`/dashboard/diagnostics/${row.labId}`}
                          className="text-sm font-semibold text-meda-green-deep hover:underline"
                        >
                          View & book →
                        </Link>
                      )}
                    />
                  </tbody>
                </table>
              </div>
            )}

            {data.notice && (
              <p className="mt-4 rounded-2xl bg-meda-surface px-4 py-3 text-xs leading-relaxed text-meda-ink-secondary">
                {data.notice}
              </p>
            )}
          </div>
        </div>
      )}
    </>
  );
}

function CompareRow({
  label,
  chosen,
  cheapestVerified,
  render,
}: {
  label: string;
  chosen: DiagnosticPriceOption[];
  cheapestVerified: string | null;
  render: (row: DiagnosticPriceOption) => React.ReactNode;
}) {
  const key = (row: DiagnosticPriceOption) => `${row.labId}-${row.testId}`;
  return (
    <tr className="border-t border-meda-ink/8">
      <th className="sticky left-0 z-10 border-t border-meda-ink/8 bg-meda-surface px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-meda-ink-muted">
        {label}
      </th>
      {chosen.map((row) => (
        <td
          key={key(row)}
          className={cn(
            'border-t border-meda-ink/8 px-4 py-3 text-meda-ink-secondary',
            cheapestVerified === key(row) && 'bg-meda-green-soft/60',
          )}
        >
          {render(row)}
        </td>
      ))}
    </tr>
  );
}
