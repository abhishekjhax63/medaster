import type { EmergencyEventStatus, NotificationStatus } from '@medaster/shared-types';

export function summarizeEmergencyDelivery(
  statuses: NotificationStatus[],
): {
  eventStatus: EmergencyEventStatus;
  sent: number;
  simulated: number;
  failed: number;
  total: number;
} {
  const sent = statuses.filter((status) => status === 'SENT' || status === 'DELIVERED').length;
  const simulated = statuses.filter((status) => status === 'SIMULATED').length;
  const failed = statuses.filter((status) => status === 'FAILED').length;
  const total = statuses.length;

  const eventStatus: EmergencyEventStatus =
    total > 0 && sent === total
      ? 'DISPATCHED'
      : sent > 0
        ? 'PARTIALLY_DELIVERED'
        : total > 0 && simulated === total
          ? 'SIMULATED'
          : failed > 0 && failed + simulated === total
            ? 'FAILED'
            : 'DISPATCHING';

  return { eventStatus, sent, simulated, failed, total };
}
