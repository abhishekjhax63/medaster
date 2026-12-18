import type {
  BloodComponent,
  BloodGroup,
  BedCategory,
  EmergencyEventStatus,
  IntegrationStatus,
  NotificationStatus,
  StockStatus,
} from '@medaster/shared-types';

export function formatDistance(meters: number | null | undefined): string {
  if (meters === null || meters === undefined) return '—';
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(meters < 10000 ? 1 : 0)} km`;
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function timeAgo(value: string | null | undefined): string {
  if (!value) return '—';
  const then = new Date(value).getTime();
  if (Number.isNaN(then)) return '—';
  const diff = Date.now() - then;
  const mins = Math.round(diff / 60000);
  if (Math.abs(mins) < 1) return 'just now';
  if (Math.abs(mins) < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (Math.abs(hours) < 24) return `${hours} hr ago`;
  const days = Math.round(hours / 24);
  return `${days} day${Math.abs(days) === 1 ? '' : 's'} ago`;
}

const BLOOD_GROUP_LABELS: Record<BloodGroup, string> = {
  'A+': 'A+', 'A-': 'A−', 'B+': 'B+', 'B-': 'B−',
  'AB+': 'AB+', 'AB-': 'AB−', 'O+': 'O+', 'O-': 'O−',
};
export const bloodGroupLabel = (g: BloodGroup) => BLOOD_GROUP_LABELS[g] ?? g;

export const bloodComponentLabel = (c: BloodComponent): string =>
  c.replace(/_/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase());

export const bedCategoryLabel = (c: BedCategory): string => {
  const map: Record<string, string> = {
    GENERAL: 'General',
    ICU: 'ICU',
    EMERGENCY: 'Emergency',
    PRIVATE: 'Private',
    PEDIATRIC: 'Pediatric',
    MATERNITY: 'Maternity',
    OTHER: 'Other',
  };
  return map[c] ?? c;
};

export const stockTone = (s: StockStatus): 'success' | 'warning' | 'danger' | 'neutral' => {
  switch (s) {
    case 'AVAILABLE': return 'success';
    case 'LOW': return 'warning';
    case 'CRITICAL': return 'danger';
    case 'OUT_OF_STOCK': return 'danger';
    default: return 'neutral';
  }
};

export const emergencyTone = (s: EmergencyEventStatus): 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'accent' => {
  switch (s) {
    case 'RESOLVED': return 'success';
    case 'DISPATCHED': return 'success';
    case 'PARTIALLY_DELIVERED': return 'warning';
    case 'SIMULATED': return 'accent';
    case 'DISPATCHING': return 'info';
    case 'COUNTDOWN': return 'warning';
    case 'DETECTED': return 'warning';
    case 'CANCELLED': return 'neutral';
    case 'FAILED': return 'danger';
    default: return 'neutral';
  }
};

export const notificationTone = (
  s: NotificationStatus,
): 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'accent' => {
  switch (s) {
    case 'DELIVERED': return 'success';
    case 'SENT': return 'info';
    case 'SIMULATED': return 'accent';
    case 'FAILED': return 'danger';
    case 'RETRYING': return 'warning';
    default: return 'neutral';
  }
};

export const integrationLabel = (s: IntegrationStatus): string => {
  switch (s) {
    case 'CONNECTED': return 'Connected';
    case 'DEGRADED': return 'Degraded';
    case 'ERROR': return 'Error';
    default: return 'Not connected';
  }
};

export const integrationTone = (s: string): 'success' | 'warning' | 'danger' | 'neutral' => {
  switch (s) {
    case 'CONNECTED': return 'success';
    case 'DEGRADED': return 'warning';
    case 'ERROR': return 'danger';
    default: return 'neutral';
  }
};

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}
