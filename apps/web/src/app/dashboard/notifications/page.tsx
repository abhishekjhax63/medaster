'use client';

import { Badge, Button, Card, EmptyState, ErrorState, Skeleton } from '@medaster/design-system';
import { api } from '@/lib/api';
import { useAsync } from '@/lib/useAsync';
import { PageHeader } from '@/components/dashboard/PageHeader';
import { formatDateTime, notificationTone, timeAgo } from '@/lib/format';

export default function NotificationsPage() {
  const notifications = useAsync(() => api.listNotifications(), []);
  const items = notifications.data ?? [];
  const unread = items.filter((n) => !n.isRead).length;

  async function markRead(id: string) {
    try {
      await api.markNotificationRead(id);
      notifications.setData(items.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    } catch {
      /* surfaced by the next reload */
    }
  }

  async function markAllRead() {
    const pending = items.filter((n) => !n.isRead);
    await Promise.allSettled(pending.map((n) => api.markNotificationRead(n.id)));
    void notifications.reload();
  }

  return (
    <>
      <PageHeader
        title="Notifications"
        description="Emergency alerts, blood request updates and platform messages."
        actions={
          <div className="flex items-center gap-3">
            {unread > 0 && <Badge tone="warning">{unread} unread</Badge>}
            <Button variant="outline" size="sm" onClick={markAllRead} disabled={unread === 0}>
              Mark all as read
            </Button>
            <Button variant="ghost" size="sm" onClick={notifications.reload} loading={notifications.loading}>
              Refresh
            </Button>
          </div>
        }
      />

      <Card>
        {notifications.loading ? (
          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-20" />
            ))}
          </div>
        ) : notifications.error ? (
          <ErrorState description={notifications.error} onRetry={notifications.reload} />
        ) : items.length === 0 ? (
          <EmptyState
            title="No notifications"
            description="Alerts about your emergency events and blood requests will appear here."
          />
        ) : (
          <ul className="space-y-3">
            {items.map((notification) => (
              <li
                key={notification.id}
                className={`rounded-2xl border p-4 transition ${
                  notification.isRead
                    ? 'border-meda-ink/8 bg-white'
                    : 'border-meda-primary/30 bg-meda-green-soft/40'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {!notification.isRead && <span className="h-2 w-2 rounded-full bg-meda-primary" />}
                      <p className="text-sm font-semibold text-meda-ink">{notification.title}</p>
                      <Badge tone={notificationTone(notification.status)} dot>
                        {notification.channel} · {notification.status}
                      </Badge>
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-meda-ink-secondary">{notification.body}</p>
                    <p className="mt-1.5 text-xs text-meda-ink-muted">
                      {timeAgo(notification.createdAt)} · {formatDateTime(notification.createdAt)}
                    </p>
                  </div>
                  {!notification.isRead && (
                    <Button variant="outline" size="sm" onClick={() => markRead(notification.id)}>
                      Mark read
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
