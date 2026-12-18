'use client';

import { useState } from 'react';
import type { AdminExportResource } from '@medaster/shared-types';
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
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useAsync } from '@/lib/useAsync';
import { PageHeader } from '@/components/dashboard/PageHeader';
import {
  bloodGroupLabel,
  emergencyTone,
  formatDateTime,
  integrationLabel,
  integrationTone,
  notificationTone,
  stockTone,
  timeAgo,
} from '@/lib/format';

const ROLE_LABELS: Record<string, string> = {
  PATIENT: 'Patient',
  DONOR: 'Donor',
  HOSPITAL_ADMIN: 'Hospital admin',
  HOSPITAL_STAFF: 'Hospital staff',
  BLOOD_BANK_ADMIN: 'Blood bank admin',
  PLATFORM_ADMIN: 'Platform admin',
};

const verificationTone = (s: string): 'success' | 'warning' | 'danger' | 'neutral' =>
  s === 'VERIFIED' ? 'success' : s === 'PENDING' ? 'warning' : s === 'REJECTED' ? 'danger' : 'neutral';

type Tab =
  | 'overview'
  | 'users'
  | 'hospitals'
  | 'bloodbanks'
  | 'donors'
  | 'inventory'
  | 'emergency'
  | 'sms'
  | 'ai'
  | 'beds'
  | 'verification'
  | 'config'
  | 'audit';

const TABS: [Tab, string][] = [
  ['overview', 'Overview'],
  ['users', 'Users'],
  ['hospitals', 'Hospitals'],
  ['bloodbanks', 'Blood banks'],
  ['donors', 'Donors'],
  ['inventory', 'Blood inventory'],
  ['emergency', 'Emergency logs'],
  ['sms', 'SMS logs'],
  ['ai', 'AI logs'],
  ['beds', 'Bed monitoring'],
  ['verification', 'Verification'],
  ['config', 'System config'],
  ['audit', 'Audit history'],
];

function ExportButton({ resource }: { resource: AdminExportResource }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    setError(null);
    try {
      const csv = await api.adminExportCsv(resource);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `meda-${resource}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Button variant="secondary" size="sm" onClick={run} loading={busy}>
        Export CSV
      </Button>
      {error && <span className="text-xs text-meda-danger">{error}</span>}
    </div>
  );
}

function Pager({
  page,
  total,
  hasMore,
  onPage,
}: {
  page: number;
  total: number;
  hasMore: boolean;
  onPage: (p: number) => void;
}) {
  return (
    <div className="mt-4 flex items-center justify-between text-sm text-meda-ink-muted">
      <span>
        Page {page} · {total} total
      </span>
      <div className="flex gap-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPage(Math.max(1, page - 1))}
          className="rounded-xl border border-meda-ink/10 px-3 py-1.5 font-medium disabled:opacity-40"
        >
          Previous
        </button>
        <button
          type="button"
          disabled={!hasMore}
          onClick={() => onPage(page + 1)}
          className="rounded-xl border border-meda-ink/10 px-3 py-1.5 font-medium disabled:opacity-40"
        >
          Next
        </button>
      </div>
    </div>
  );
}

function LoadingRows({ count = 5 }: { count?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: count }).map((_, i) => (
        <Skeleton key={i} className="h-12" />
      ))}
    </div>
  );
}

function Th({ children }: { children: React.ReactNode }) {
  return <th className="py-3 pr-4 font-semibold">{children}</th>;
}

function TableShell({ minWidth, children }: { minWidth: string; children: React.ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm" style={{ minWidth }}>
        {children}
      </table>
    </div>
  );
}

function ModuleCard({
  title,
  action,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Card>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="font-display text-lg font-semibold text-meda-ink">{title}</h2>
        {action}
      </div>
      {children}
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Tabs
// ---------------------------------------------------------------------------

function OverviewTab() {
  const overview = useAsync(() => api.adminOverview(), []);
  const counts = overview.data?.counts;

  if (overview.loading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-28" />
        ))}
      </div>
    );
  }
  if (overview.error) return <ErrorState description={overview.error} onRetry={overview.reload} />;
  if (!counts) return null;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile label="Users" value={counts.users} hint="Registered accounts" />
        <StatTile label="Hospitals" value={counts.hospitals} hint="Registered facilities" />
        <StatTile label="Blood banks" value={counts.bloodBanks} hint="Registered banks" />
        <StatTile label="Donors" value={counts.donors} hint="Consented donor records" />
        <StatTile
          label="Emergency events"
          value={counts.emergencyEvents}
          tone={counts.emergencyEvents > 0 ? 'warning' : 'neutral'}
          hint="All time"
        />
        <StatTile label="Blood requests" value={counts.bloodRequests} hint="Raised on platform" />
        <StatTile label="AI conversations" value={counts.aiConversations} hint="MEDASTER AI sessions" />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <h2 className="mb-5 font-display text-lg font-semibold text-meda-ink">Recent emergency events</h2>
          {overview.data && overview.data.recentEmergencyEvents.length > 0 ? (
            <ul className="space-y-3">
              {overview.data.recentEmergencyEvents.map((event) => (
                <li
                  key={event.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-meda-ink/8 p-4"
                >
                  <div>
                    <p className="text-sm font-semibold text-meda-ink">
                      {event.triggerType.replace(/_/g, ' ')}
                      {event.isTest && (
                        <span className="ml-2 text-xs font-medium text-meda-ink-muted">Test</span>
                      )}
                    </p>
                    <p className="mt-0.5 text-xs text-meda-ink-muted">
                      {timeAgo(event.detectedAt)}
                      {event.resolvedAddress ? ` · ${event.resolvedAddress}` : ''}
                    </p>
                  </div>
                  <Badge dot tone={event.status === 'FAILED' ? 'danger' : 'info'}>
                    {event.status.replace(/_/g, ' ')}
                  </Badge>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="No emergency events" description="No emergency events recorded yet." />
          )}
        </Card>

        <Card>
          <h2 className="mb-5 font-display text-lg font-semibold text-meda-ink">Integration health</h2>
          <ul className="space-y-2.5">
            {Object.entries(overview.data?.integrations ?? {}).map(([key, value]) => (
              <li key={key} className="flex items-center justify-between text-sm">
                <span className="capitalize text-meda-ink-secondary">{key}</span>
                <Badge tone={integrationTone(value)} dot>
                  {integrationLabel(value)}
                </Badge>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}

function UsersTab() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const users = useAsync(
    () => api.adminUsers({ page, pageSize: 20, search: search.trim() || undefined }),
    [page, search],
  );

  return (
    <ModuleCard
      title="Users"
      action={
        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center">
          <div className="w-full sm:w-64">
            <Input
              placeholder="Search email or phone"
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
            />
          </div>
          <ExportButton resource="users" />
        </div>
      }
    >
      {users.loading ? (
        <LoadingRows />
      ) : users.error ? (
        <ErrorState description={users.error} onRetry={users.reload} />
      ) : (users.data?.items.length ?? 0) === 0 ? (
        <EmptyState title="No users found" description="Try a different search term." />
      ) : (
        <>
          <TableShell minWidth="42rem">
            <thead>
              <tr className="border-b border-meda-ink/10 text-xs uppercase tracking-wide text-meda-ink-muted">
                <Th>Account</Th>
                <Th>Role</Th>
                <Th>Status</Th>
                <Th>Joined</Th>
              </tr>
            </thead>
            <tbody>
              {users.data?.items.map((u) => (
                <tr key={u.id} className="border-b border-meda-ink/6 last:border-0">
                  <td className="py-3 pr-4">
                    <p className="font-medium text-meda-ink">{u.email ?? u.phone ?? '—'}</p>
                    <p className="text-xs text-meda-ink-muted">{u.phone && u.email ? u.phone : u.id}</p>
                  </td>
                  <td className="py-3 pr-4 text-meda-ink-secondary">{ROLE_LABELS[u.role] ?? u.role}</td>
                  <td className="py-3 pr-4">
                    <Badge tone={u.isActive ? 'success' : 'neutral'} dot>
                      {u.isActive ? 'Active' : 'Inactive'}
                    </Badge>
                  </td>
                  <td className="py-3 text-meda-ink-muted">{formatDateTime(u.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </TableShell>
          <Pager
            page={users.data?.page ?? 1}
            total={users.data?.total ?? 0}
            hasMore={Boolean(users.data?.hasMore)}
            onPage={setPage}
          />
        </>
      )}
    </ModuleCard>
  );
}

function HospitalsTab() {
  const [page, setPage] = useState(1);
  const hospitals = useAsync(() => api.adminHospitals({ page, pageSize: 20 }), [page]);

  return (
    <ModuleCard title="Hospital management" action={<ExportButton resource="hospitals" />}>
      {hospitals.loading ? (
        <LoadingRows />
      ) : hospitals.error ? (
        <ErrorState description={hospitals.error} onRetry={hospitals.reload} />
      ) : (hospitals.data?.items.length ?? 0) === 0 ? (
        <EmptyState title="No hospitals" description="No hospitals are registered yet." />
      ) : (
        <>
          <TableShell minWidth="52rem">
            <thead>
              <tr className="border-b border-meda-ink/10 text-xs uppercase tracking-wide text-meda-ink-muted">
                <Th>Facility</Th>
                <Th>Verification</Th>
                <Th>Live beds</Th>
                <Th>Beds</Th>
                <Th>Last sync</Th>
              </tr>
            </thead>
            <tbody>
              {hospitals.data?.items.map((h) => (
                <tr key={h.id} className="border-b border-meda-ink/6 last:border-0">
                  <td className="py-3 pr-4">
                    <p className="font-medium text-meda-ink">
                      {h.name}
                      {h.isDemo && <span className="ml-2 text-xs font-medium text-meda-ink-muted">Demo</span>}
                    </p>
                    <p className="text-xs text-meda-ink-muted">{h.city}</p>
                  </td>
                  <td className="py-3 pr-4">
                    <Badge tone={verificationTone(h.verificationStatus)} dot>
                      {h.verificationStatus}
                    </Badge>
                  </td>
                  <td className="py-3 pr-4">
                    <Badge tone={h.hasLiveBedIntegration ? 'success' : 'neutral'} dot>
                      {h.hasLiveBedIntegration ? 'Connected' : 'Not connected'}
                    </Badge>
                  </td>
                  <td className="py-3 pr-4 text-meda-ink-secondary">{h.bedCount}</td>
                  <td className="py-3 text-meda-ink-muted">{timeAgo(h.lastSyncedAt)}</td>
                </tr>
              ))}
            </tbody>
          </TableShell>
          <Pager
            page={hospitals.data?.page ?? 1}
            total={hospitals.data?.total ?? 0}
            hasMore={Boolean(hospitals.data?.hasMore)}
            onPage={setPage}
          />
        </>
      )}
    </ModuleCard>
  );
}

function BloodBanksTab() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const banks = useAsync(
    () => api.adminBloodBanks({ page, pageSize: 20, search: search.trim() || undefined }),
    [page, search],
  );

  return (
    <ModuleCard
      title="Blood-bank management"
      action={
        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center">
          <div className="w-full sm:w-64">
            <Input
              placeholder="Search name or city"
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
            />
          </div>
          <ExportButton resource="bloodbanks" />
        </div>
      }
    >
      {banks.loading ? (
        <LoadingRows />
      ) : banks.error ? (
        <ErrorState description={banks.error} onRetry={banks.reload} />
      ) : (banks.data?.items.length ?? 0) === 0 ? (
        <EmptyState title="No blood banks" description="No blood banks matched." />
      ) : (
        <>
          <TableShell minWidth="52rem">
            <thead>
              <tr className="border-b border-meda-ink/10 text-xs uppercase tracking-wide text-meda-ink-muted">
                <Th>Bank</Th>
                <Th>Verification</Th>
                <Th>Active</Th>
                <Th>Inventory rows</Th>
                <Th>Contact</Th>
              </tr>
            </thead>
            <tbody>
              {banks.data?.items.map((b) => (
                <tr key={b.id} className="border-b border-meda-ink/6 last:border-0">
                  <td className="py-3 pr-4">
                    <p className="font-medium text-meda-ink">
                      {b.name}
                      {b.isDemo && <span className="ml-2 text-xs font-medium text-meda-ink-muted">Demo</span>}
                    </p>
                    <p className="text-xs text-meda-ink-muted">
                      {b.city}
                      {b.state ? `, ${b.state}` : ''}
                    </p>
                  </td>
                  <td className="py-3 pr-4">
                    <Badge tone={verificationTone(b.verificationStatus)} dot>
                      {b.verificationStatus}
                    </Badge>
                  </td>
                  <td className="py-3 pr-4">
                    <Badge tone={b.isActive ? 'success' : 'neutral'} dot>
                      {b.isActive ? 'Active' : 'Inactive'}
                    </Badge>
                  </td>
                  <td className="py-3 pr-4 text-meda-ink-secondary">{b.inventoryItems}</td>
                  <td className="py-3 text-meda-ink-muted">
                    <p>{b.phone}</p>
                    {b.email && <p className="text-xs">{b.email}</p>}
                  </td>
                </tr>
              ))}
            </tbody>
          </TableShell>
          <Pager
            page={banks.data?.page ?? 1}
            total={banks.data?.total ?? 0}
            hasMore={Boolean(banks.data?.hasMore)}
            onPage={setPage}
          />
        </>
      )}
    </ModuleCard>
  );
}

function DonorsTab() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const donors = useAsync(
    () => api.adminDonors({ page, pageSize: 20, search: search.trim() || undefined }),
    [page, search],
  );

  return (
    <ModuleCard
      title="Donor management"
      action={
        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center">
          <div className="w-full sm:w-64">
            <Input
              placeholder="Search name, phone or city"
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
            />
          </div>
          <ExportButton resource="donors" />
        </div>
      }
    >
      {donors.loading ? (
        <LoadingRows />
      ) : donors.error ? (
        <ErrorState description={donors.error} onRetry={donors.reload} />
      ) : (donors.data?.items.length ?? 0) === 0 ? (
        <EmptyState title="No donors" description="No donor records matched." />
      ) : (
        <>
          <TableShell minWidth="52rem">
            <thead>
              <tr className="border-b border-meda-ink/10 text-xs uppercase tracking-wide text-meda-ink-muted">
                <Th>Donor</Th>
                <Th>Blood group</Th>
                <Th>Consent</Th>
                <Th>Verification</Th>
                <Th>Available</Th>
              </tr>
            </thead>
            <tbody>
              {donors.data?.items.map((d) => (
                <tr key={d.id} className="border-b border-meda-ink/6 last:border-0">
                  <td className="py-3 pr-4">
                    <p className="font-medium text-meda-ink">{d.name}</p>
                    <p className="text-xs text-meda-ink-muted">
                      {d.phone}
                      {d.city ? ` · ${d.city}` : ''}
                    </p>
                  </td>
                  <td className="py-3 pr-4 font-semibold text-meda-ink">{bloodGroupLabel(d.bloodGroup)}</td>
                  <td className="py-3 pr-4">
                    <Badge tone={d.consentGiven ? 'success' : 'neutral'} dot>
                      {d.consentGiven ? 'Given' : 'None'}
                    </Badge>
                  </td>
                  <td className="py-3 pr-4">
                    <Badge tone={verificationTone(d.verificationStatus)} dot>
                      {d.verificationStatus}
                    </Badge>
                  </td>
                  <td className="py-3">
                    <Badge tone={d.isAvailable ? 'success' : 'neutral'} dot>
                      {d.isAvailable ? 'Yes' : 'No'}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </TableShell>
          <Pager
            page={donors.data?.page ?? 1}
            total={donors.data?.total ?? 0}
            hasMore={Boolean(donors.data?.hasMore)}
            onPage={setPage}
          />
        </>
      )}
    </ModuleCard>
  );
}

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

function BloodInventoryTab() {
  const [search, setSearch] = useState('');
  const [bloodGroup, setBloodGroup] = useState('');
  const [page, setPage] = useState(1);
  const inventory = useAsync(
    () =>
      api.adminBloodInventory({
        page,
        pageSize: 20,
        search: search.trim() || undefined,
        bloodGroup: bloodGroup || undefined,
      }),
    [page, search, bloodGroup],
  );

  return (
    <ModuleCard
      title="Blood inventory management"
      action={
        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-end">
          <div className="w-full sm:w-56">
            <Input
              placeholder="Search bank name"
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
            />
          </div>
          <div className="w-full sm:w-40">
            <Select
              value={bloodGroup}
              onChange={(e) => {
                setPage(1);
                setBloodGroup(e.target.value);
              }}
            >
              <option value="">All groups</option>
              {BLOOD_GROUPS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </Select>
          </div>
          <ExportButton resource="bloodbanks" />
        </div>
      }
    >
      {inventory.loading ? (
        <LoadingRows />
      ) : inventory.error ? (
        <ErrorState description={inventory.error} onRetry={inventory.reload} />
      ) : (inventory.data?.items.length ?? 0) === 0 ? (
        <EmptyState title="No inventory rows" description="No blood inventory matched the filters." />
      ) : (
        <>
          <TableShell minWidth="56rem">
            <thead>
              <tr className="border-b border-meda-ink/10 text-xs uppercase tracking-wide text-meda-ink-muted">
                <Th>Bank</Th>
                <Th>Group</Th>
                <Th>Component</Th>
                <Th>Units</Th>
                <Th>Stock</Th>
                <Th>Updated</Th>
              </tr>
            </thead>
            <tbody>
              {inventory.data?.items.map((row) => (
                <tr key={row.id} className="border-b border-meda-ink/6 last:border-0">
                  <td className="py-3 pr-4 font-medium text-meda-ink">{row.bloodBankName}</td>
                  <td className="py-3 pr-4 font-semibold text-meda-ink">{bloodGroupLabel(row.bloodGroup)}</td>
                  <td className="py-3 pr-4 text-meda-ink-secondary">{row.component.replace(/_/g, ' ')}</td>
                  <td className="py-3 pr-4 text-meda-ink-secondary">
                    {row.unitsAvailable}
                    {row.reservedUnits > 0 ? ` (+${row.reservedUnits} reserved)` : ''}
                  </td>
                  <td className="py-3 pr-4">
                    <Badge tone={stockTone(row.stockStatus)} dot>
                      {row.stockStatus.replace(/_/g, ' ')}
                    </Badge>
                  </td>
                  <td className="py-3 text-meda-ink-muted">{timeAgo(row.lastUpdatedAt)}</td>
                </tr>
              ))}
            </tbody>
          </TableShell>
          <Pager
            page={inventory.data?.page ?? 1}
            total={inventory.data?.total ?? 0}
            hasMore={Boolean(inventory.data?.hasMore)}
            onPage={setPage}
          />
        </>
      )}
    </ModuleCard>
  );
}

function EmergencyTab() {
  const [page, setPage] = useState(1);
  const events = useAsync(() => api.adminEmergencyEvents({ page, pageSize: 20 }), [page]);

  return (
    <ModuleCard title="Emergency event logs" action={<ExportButton resource="emergency-events" />}>
      {events.loading ? (
        <LoadingRows />
      ) : events.error ? (
        <ErrorState description={events.error} onRetry={events.reload} />
      ) : (events.data?.items.length ?? 0) === 0 ? (
        <EmptyState title="No emergency events" description="No emergency events recorded yet." />
      ) : (
        <>
          <TableShell minWidth="52rem">
            <thead>
              <tr className="border-b border-meda-ink/10 text-xs uppercase tracking-wide text-meda-ink-muted">
                <Th>Trigger</Th>
                <Th>Status</Th>
                <Th>Notifications</Th>
                <Th>When</Th>
                <Th>Location</Th>
              </tr>
            </thead>
            <tbody>
              {events.data?.items.map((e) => (
                <tr key={e.id} className="border-b border-meda-ink/6 last:border-0">
                  <td className="py-3 pr-4">
                    <p className="font-medium text-meda-ink">{e.triggerType.replace(/_/g, ' ')}</p>
                    {e.isTest && <p className="text-xs text-meda-ink-muted">Test event</p>}
                  </td>
                  <td className="py-3 pr-4">
                    <Badge tone={emergencyTone(e.status)} dot>
                      {e.status.replace(/_/g, ' ')}
                    </Badge>
                  </td>
                  <td className="py-3 pr-4 text-meda-ink-secondary">{e.notifications.length} sent/attempted</td>
                  <td className="py-3 pr-4 text-meda-ink-muted">{formatDateTime(e.detectedAt)}</td>
                  <td className="py-3 text-meda-ink-muted">{e.resolvedAddress ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </TableShell>
          <Pager
            page={events.data?.page ?? 1}
            total={events.data?.total ?? 0}
            hasMore={Boolean(events.data?.hasMore)}
            onPage={setPage}
          />
        </>
      )}
    </ModuleCard>
  );
}

function SmsLogsTab() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const logs = useAsync(
    () => api.adminSmsLogs({ page, pageSize: 20, search: search.trim() || undefined }),
    [page, search],
  );

  return (
    <ModuleCard
      title="SMS notification logs"
      action={
        <div className="w-full sm:w-64">
          <Input
            placeholder="Search recipient"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
          />
        </div>
      }
    >
      {logs.loading ? (
        <LoadingRows />
      ) : logs.error ? (
        <ErrorState description={logs.error} onRetry={logs.reload} />
      ) : (logs.data?.items.length ?? 0) === 0 ? (
        <EmptyState title="No SMS logs" description="No SMS notifications have been recorded yet." />
      ) : (
        <>
          <TableShell minWidth="56rem">
            <thead>
              <tr className="border-b border-meda-ink/10 text-xs uppercase tracking-wide text-meda-ink-muted">
                <Th>Recipient</Th>
                <Th>Status</Th>
                <Th>Provider</Th>
                <Th>Retries</Th>
                <Th>Created</Th>
              </tr>
            </thead>
            <tbody>
              {logs.data?.items.map((n) => (
                <tr key={n.id} className="border-b border-meda-ink/6 last:border-0">
                  <td className="py-3 pr-4">
                    <p className="font-medium text-meda-ink">{n.recipient}</p>
                    <p className="text-xs text-meda-ink-muted">{n.event.triggerType.replace(/_/g, ' ')}</p>
                  </td>
                  <td className="py-3 pr-4">
                    <Badge tone={notificationTone(n.status)} dot>
                      {n.status}
                    </Badge>
                    {n.error && <p className="mt-1 text-xs text-meda-danger">{n.error}</p>}
                  </td>
                  <td className="py-3 pr-4 text-meda-ink-secondary">{n.providerName ?? '—'}</td>
                  <td className="py-3 pr-4 text-meda-ink-secondary">{n.retryCount}</td>
                  <td className="py-3 text-meda-ink-muted">{formatDateTime(n.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </TableShell>
          <Pager
            page={logs.data?.page ?? 1}
            total={logs.data?.total ?? 0}
            hasMore={Boolean(logs.data?.hasMore)}
            onPage={setPage}
          />
        </>
      )}
    </ModuleCard>
  );
}

function AiLogsTab() {
  const [page, setPage] = useState(1);
  const logs = useAsync(() => api.adminAiLogs({ page, pageSize: 20 }), [page]);
  const counts = logs.data?.counts;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatTile label="Assistant replies" value={counts?.assistant ?? '—'} hint="AI responses generated" />
        <StatTile
          label="Errors"
          value={counts?.errors ?? '—'}
          tone={(counts?.errors ?? 0) > 0 ? 'danger' : 'neutral'}
          hint="Provider or processing failures"
        />
        <StatTile label="Logged messages" value={counts?.total ?? '—'} hint="Assistant + errored" />
      </div>

      <ModuleCard title="AI usage and error logs">
        {logs.loading ? (
          <LoadingRows />
        ) : logs.error ? (
          <ErrorState description={logs.error} onRetry={logs.reload} />
        ) : (logs.data?.items.length ?? 0) === 0 ? (
          <EmptyState title="No AI activity" description="No AI messages or errors have been recorded yet." />
        ) : (
          <>
            <TableShell minWidth="56rem">
              <thead>
                <tr className="border-b border-meda-ink/10 text-xs uppercase tracking-wide text-meda-ink-muted">
                  <Th>User</Th>
                  <Th>Role</Th>
                  <Th>Provider / model</Th>
                  <Th>Content</Th>
                  <Th>When</Th>
                </tr>
              </thead>
              <tbody>
                {logs.data?.items.map((m) => (
                  <tr key={m.id} className="border-b border-meda-ink/6 last:border-0">
                    <td className="py-3 pr-4 text-meda-ink-secondary">
                      {m.conversation.user.email ?? m.conversation.user.phone ?? m.conversation.userId}
                    </td>
                    <td className="py-3 pr-4">
                      <Badge tone={m.errorMessage ? 'danger' : 'neutral'} dot>
                        {m.errorMessage ? 'Error' : m.role}
                      </Badge>
                    </td>
                    <td className="py-3 pr-4 text-meda-ink-secondary">
                      {m.provider ?? '—'}
                      {m.model ? ` · ${m.model}` : ''}
                    </td>
                    <td className="max-w-xs truncate py-3 pr-4 text-meda-ink-muted">
                      {m.errorMessage ?? m.content}
                    </td>
                    <td className="py-3 text-meda-ink-muted">{formatDateTime(m.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </TableShell>
            <Pager
              page={logs.data?.page ?? 1}
              total={logs.data?.total ?? 0}
              hasMore={Boolean(logs.data?.hasMore)}
              onPage={setPage}
            />
          </>
        )}
      </ModuleCard>
    </div>
  );
}

function BedsTab() {
  const beds = useAsync(() => api.adminBedMonitoring(), []);

  return (
    <div className="space-y-6">
      {beds.loading ? (
        <LoadingRows count={4} />
      ) : beds.error ? (
        <ErrorState description={beds.error} onRetry={beds.reload} />
      ) : beds.data ? (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatTile label="Hospitals monitored" value={beds.data.totals.hospitals} />
            <StatTile label="Beds tracked" value={beds.data.totals.beds} />
            <StatTile
              label="Live-connected"
              value={beds.data.items.filter((i) => i.hasLiveBedIntegration).length}
              hint="With a connected bed system"
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <h2 className="mb-4 font-display text-lg font-semibold text-meda-ink">Availability by category</h2>
              {beds.data.byCategory.length === 0 ? (
                <EmptyState title="No beds" description="No bed records exist yet." />
              ) : (
                <ul className="space-y-2.5">
                  {beds.data.byCategory.map((c) => (
                    <li key={c.category} className="flex items-center justify-between text-sm">
                      <span className="text-meda-ink-secondary">{c.category.replace(/_/g, ' ')}</span>
                      <span className="font-medium text-meda-ink">
                        {c.available} / {c.total}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card>
              <h2 className="mb-4 font-display text-lg font-semibold text-meda-ink">Availability by state</h2>
              {beds.data.byState.length === 0 ? (
                <EmptyState title="No data" description="No state-level data available." />
              ) : (
                <ul className="space-y-2.5">
                  {beds.data.byState.map((s) => (
                    <li key={s.state} className="flex items-center justify-between text-sm">
                      <span className="text-meda-ink-secondary">{s.state}</span>
                      <span className="font-medium text-meda-ink">
                        {s.available} / {s.beds} ({s.hospitals} hospitals)
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          <Card>
            <h2 className="mb-4 font-display text-lg font-semibold text-meda-ink">Bed availability monitoring</h2>
            {beds.data.items.length === 0 ? (
              <EmptyState title="No hospitals" description="No hospitals are registered yet." />
            ) : (
              <TableShell minWidth="56rem">
                <thead>
                  <tr className="border-b border-meda-ink/10 text-xs uppercase tracking-wide text-meda-ink-muted">
                    <Th>Hospital</Th>
                    <Th>Integration</Th>
                    <Th>Available</Th>
                    <Th>Total</Th>
                    <Th>Last sync</Th>
                  </tr>
                </thead>
                <tbody>
                  {beds.data.items.map((h) => (
                    <tr key={h.id} className="border-b border-meda-ink/6 last:border-0">
                      <td className="py-3 pr-4">
                        <p className="font-medium text-meda-ink">{h.name}</p>
                        <p className="text-xs text-meda-ink-muted">{h.city}</p>
                      </td>
                      <td className="py-3 pr-4">
                        <Badge tone={h.hasLiveBedIntegration ? 'success' : 'neutral'} dot>
                          {h.hasLiveBedIntegration ? 'Connected' : 'Not connected'}
                        </Badge>
                      </td>
                      <td className="py-3 pr-4 text-meda-ink-secondary">{h.availableBeds}</td>
                      <td className="py-3 pr-4 text-meda-ink-secondary">{h.bedCount}</td>
                      <td className="py-3 text-meda-ink-muted">{timeAgo(h.lastSyncedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </TableShell>
            )}
          </Card>
        </>
      ) : null}
    </div>
  );
}

function VerificationTab() {
  const hospitals = useAsync(() => api.adminHospitals({ page: 1, pageSize: 50 }), []);
  const banks = useAsync(() => api.adminBloodBanks({ page: 1, pageSize: 50 }), []);
  const donors = useAsync(() => api.adminDonors({ page: 1, pageSize: 50 }), []);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const pendingHospitals = (hospitals.data?.items ?? []).filter((h) => h.verificationStatus !== 'VERIFIED');
  const pendingBanks = (banks.data?.items ?? []).filter((b) => b.verificationStatus !== 'VERIFIED');
  const pendingDonors = (donors.data?.items ?? []).filter((d) => d.verificationStatus !== 'VERIFIED');

  async function act(key: string, fn: () => Promise<unknown>, reload: () => void) {
    setBusy(key);
    setError(null);
    try {
      await fn();
      reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setBusy(null);
    }
  }

  const loading = hospitals.loading || banks.loading || donors.loading;
  const loaded = hospitals.data && banks.data && donors.data;

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</div>
      )}

      <ModuleCard title="Verification requests — hospitals">
        {loading ? (
          <LoadingRows count={3} />
        ) : !loaded ? (
          <ErrorState description={hospitals.error ?? banks.error ?? donors.error ?? 'Failed to load'} />
        ) : pendingHospitals.length === 0 ? (
          <EmptyState title="Nothing pending" description="All hospitals are verified." />
        ) : (
          <ul className="space-y-3">
            {pendingHospitals.map((h) => (
              <li
                key={h.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-meda-ink/8 p-4"
              >
                <div>
                  <p className="text-sm font-semibold text-meda-ink">{h.name}</p>
                  <p className="text-xs text-meda-ink-muted">
                    {h.city} · {h.verificationStatus}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    loading={busy === `h-${h.id}`}
                    onClick={() => act(`h-${h.id}`, () => api.verifyHospital(h.id, 'VERIFIED'), hospitals.reload)}
                  >
                    Verify
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={busy === `hr-${h.id}`}
                    onClick={() => act(`hr-${h.id}`, () => api.verifyHospital(h.id, 'REJECTED'), hospitals.reload)}
                  >
                    Reject
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </ModuleCard>

      <ModuleCard title="Verification requests — blood banks">
        {loading ? (
          <LoadingRows count={3} />
        ) : !loaded ? (
          <ErrorState description="Failed to load" />
        ) : pendingBanks.length === 0 ? (
          <EmptyState title="Nothing pending" description="All blood banks are verified." />
        ) : (
          <ul className="space-y-3">
            {pendingBanks.map((b) => (
              <li
                key={b.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-meda-ink/8 p-4"
              >
                <div>
                  <p className="text-sm font-semibold text-meda-ink">{b.name}</p>
                  <p className="text-xs text-meda-ink-muted">
                    {b.city} · {b.verificationStatus}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    loading={busy === `b-${b.id}`}
                    onClick={() => act(`b-${b.id}`, () => api.verifyBloodBank(b.id, 'VERIFIED'), banks.reload)}
                  >
                    Verify
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={busy === `br-${b.id}`}
                    onClick={() => act(`br-${b.id}`, () => api.verifyBloodBank(b.id, 'REJECTED'), banks.reload)}
                  >
                    Reject
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </ModuleCard>

      <ModuleCard title="Verification requests — donors">
        {loading ? (
          <LoadingRows count={3} />
        ) : !loaded ? (
          <ErrorState description="Failed to load" />
        ) : pendingDonors.length === 0 ? (
          <EmptyState title="Nothing pending" description="All donors are verified." />
        ) : (
          <ul className="space-y-3">
            {pendingDonors.map((d) => (
              <li
                key={d.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-meda-ink/8 p-4"
              >
                <div>
                  <p className="text-sm font-semibold text-meda-ink">{d.name}</p>
                  <p className="text-xs text-meda-ink-muted">
                    {bloodGroupLabel(d.bloodGroup)} · {d.city ?? 'Unknown city'} · {d.verificationStatus}
                    {!d.consentGiven ? ' · consent missing' : ''}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    loading={busy === `d-${d.id}`}
                    onClick={() => act(`d-${d.id}`, () => api.verifyDonor(d.id, 'VERIFIED'), donors.reload)}
                  >
                    Verify
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={busy === `dr-${d.id}`}
                    onClick={() => act(`dr-${d.id}`, () => api.verifyDonor(d.id, 'REJECTED'), donors.reload)}
                  >
                    Reject
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </ModuleCard>
    </div>
  );
}

function SystemConfigTab() {
  const config = useAsync(() => api.adminSystemConfig(), []);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  async function save(key: string) {
    const value = drafts[key];
    if (value === undefined) return;
    setBusyKey(key);
    setError(null);
    try {
      await api.updateSystemConfig({ key, value });
      config.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save');
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <ModuleCard
      title="System configuration"
      action={
        config.data ? (
          <Badge tone="info" dot>
            Mode: {config.data.mode}
          </Badge>
        ) : null
      }
    >
      {error && (
        <div className="mb-4 rounded-2xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</div>
      )}
      {config.loading ? (
        <LoadingRows count={3} />
      ) : config.error ? (
        <ErrorState description={config.error} onRetry={config.reload} />
      ) : (config.data?.settings.length ?? 0) === 0 ? (
        <EmptyState
          title="No settings"
          description="No platform settings have been defined yet. Settings added here are stored and audited."
        />
      ) : (
        <ul className="space-y-4">
          {config.data?.settings.map((s) => (
            <li key={s.key} className="rounded-2xl border border-meda-ink/8 p-4">
              <div className="mb-2 flex items-center justify-between">
                <p className="font-mono text-sm font-medium text-meda-ink">{s.key}</p>
                <span className="text-xs text-meda-ink-muted">Updated {timeAgo(s.updatedAt)}</span>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                <div className="flex-1">
                  <Input
                    value={drafts[s.key] ?? s.value}
                    onChange={(e) => setDrafts((d) => ({ ...d, [s.key]: e.target.value }))}
                  />
                </div>
                <Button
                  size="sm"
                  loading={busyKey === s.key}
                  disabled={drafts[s.key] === undefined || drafts[s.key] === s.value}
                  onClick={() => save(s.key)}
                >
                  Save
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </ModuleCard>
  );
}

function AuditTab() {
  const audit = useAsync(() => api.adminAuditLogs({ page: 1, pageSize: 30 }), []);

  return (
    <ModuleCard title="Audit history">
      {audit.loading ? (
        <LoadingRows />
      ) : audit.error ? (
        <ErrorState description={audit.error} onRetry={audit.reload} />
      ) : (audit.data?.items.length ?? 0) === 0 ? (
        <EmptyState title="No audit entries" description="No platform activity has been recorded yet." />
      ) : (
        <ul className="divide-y divide-meda-ink/6">
          {audit.data?.items.map((log) => (
            <li key={log.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-meda-ink">{log.action.replace(/[._]/g, ' ')}</p>
                <p className="mt-0.5 truncate text-xs text-meda-ink-muted">
                  {log.entity}
                  {log.entityId ? ` · ${log.entityId}` : ''}
                  {log.actorRole ? ` · ${ROLE_LABELS[log.actorRole] ?? log.actorRole}` : ''}
                  {log.ipAddress ? ` · ${log.ipAddress}` : ''}
                </p>
              </div>
              <span className="text-xs text-meda-ink-muted">{formatDateTime(log.createdAt)}</span>
            </li>
          ))}
        </ul>
      )}
    </ModuleCard>
  );
}

export default function AdminPage() {
  const { user, ready } = useAuth();
  const [tab, setTab] = useState<Tab>('overview');

  const isAdmin = user?.role === 'PLATFORM_ADMIN';

  if (ready && !isAdmin) {
    return (
      <>
        <PageHeader
          title="Admin"
          description="Platform administration is restricted to platform administrators."
        />
        <Card>
          <EmptyState
            title="You don't have access to this area"
            description="This section is available to MEDASTER platform administrators only. If you believe this is a mistake, please contact your platform owner."
          />
        </Card>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Platform admin"
        description="Monitor activity, manage facilities and users, review verification requests, and export data. Every action here is permission-controlled and audited."
      />

      <div className="mb-6 flex flex-wrap gap-1 rounded-2xl border border-meda-ink/10 bg-meda-surface p-1">
        {TABS.map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => setTab(value)}
            className={
              tab === value
                ? 'rounded-xl bg-white px-3 py-2 text-sm font-semibold text-meda-ink shadow-soft'
                : 'rounded-xl px-3 py-2 text-sm font-medium text-meda-ink-muted hover:text-meda-ink'
            }
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'overview' && <OverviewTab />}
      {tab === 'users' && <UsersTab />}
      {tab === 'hospitals' && <HospitalsTab />}
      {tab === 'bloodbanks' && <BloodBanksTab />}
      {tab === 'donors' && <DonorsTab />}
      {tab === 'inventory' && <BloodInventoryTab />}
      {tab === 'emergency' && <EmergencyTab />}
      {tab === 'sms' && <SmsLogsTab />}
      {tab === 'ai' && <AiLogsTab />}
      {tab === 'beds' && <BedsTab />}
      {tab === 'verification' && <VerificationTab />}
      {tab === 'config' && <SystemConfigTab />}
      {tab === 'audit' && <AuditTab />}
    </>
  );
}
