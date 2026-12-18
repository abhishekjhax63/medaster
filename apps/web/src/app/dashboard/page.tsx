'use client';

import Link from 'next/link';
import { Badge, Card, EmptyState, ErrorState, Skeleton, StatTile } from '@medaster/design-system';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useAsync } from '@/lib/useAsync';
import { PageHeader } from '@/components/dashboard/PageHeader';
import { ButtonLink } from '@/components/site/ButtonLink';
import {
  emergencyTone,
  integrationLabel,
  integrationTone,
  timeAgo,
} from '@/lib/format';

export default function DashboardOverviewPage() {
  const { user, profile } = useAuth();

  const status = useAsync(() => api.status(), []);
  const emergency = useAsync(() => api.getEmergencyProfile(), []);
  const events = useAsync(() => api.listEmergencyEvents(), []);
  const notifications = useAsync(() => api.listNotifications(), []);
  const bloodRequests = useAsync(() => api.listMyBloodRequests(), []);
  const conversations = useAsync(() => api.listConversations(), []);

  const unread = (notifications.data ?? []).filter((n) => !n.isRead).length;
  const activeRequests = (bloodRequests.data ?? []).filter(
    (r) => r.status !== 'FULFILLED' && r.status !== 'CANCELLED',
  ).length;
  const sosReady = Boolean(emergency.data?.featureEnabled && emergency.data?.setupCompletedAt);
  const recentEvents = (events.data ?? []).slice(0, 4);
  const name = profile?.fullName?.split(' ')[0] ?? 'there';

  return (
    <>
      <PageHeader
        title={`Hello, ${name}`}
        description="Everything you need for a health emergency, in one place."
        actions={
          <ButtonLink href="/dashboard/emergency" variant="primary" size="md">
            Open Emergency SOS
          </ButtonLink>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          label="Emergency SOS"
          value={sosReady ? 'Armed' : 'Not set up'}
          tone={sosReady ? 'success' : 'warning'}
          hint={sosReady ? `${emergency.data?.contacts.length ?? 0} contacts ready` : 'Complete your profile'}
        />
        <StatTile
          label="Unread notifications"
          value={unread}
          tone={unread > 0 ? 'warning' : 'neutral'}
          hint={`${notifications.data?.length ?? 0} total`}
        />
        <StatTile
          label="Active blood requests"
          value={activeRequests}
          tone={activeRequests > 0 ? 'success' : 'neutral'}
          hint={`${bloodRequests.data?.length ?? 0} raised in total`}
        />
        <StatTile
          label="AI conversations"
          value={conversations.data?.length ?? 0}
          hint="Ask anything health-related"
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-meda-ink">Recent emergency events</h2>
            <Link href="/dashboard/emergency" className="text-sm font-semibold text-meda-green-deep hover:underline">
              View all
            </Link>
          </div>

          {events.loading ? (
            <div className="space-y-3">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-16" />
              ))}
            </div>
          ) : events.error ? (
            <ErrorState description={events.error} onRetry={events.reload} />
          ) : recentEvents.length === 0 ? (
            <EmptyState
              title="No emergency events yet"
              description="When you trigger an alert — or run a test — it will appear here with its delivery status."
            />
          ) : (
            <ul className="space-y-3">
              {recentEvents.map((event) => (
                <li
                  key={event.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-meda-ink/8 p-4"
                >
                  <div>
                    <p className="text-sm font-semibold text-meda-ink">
                      {event.triggerType.replace(/_/g, ' ')}
                      {event.isTest && <span className="ml-2 text-xs font-medium text-meda-ink-muted">Test</span>}
                    </p>
                    <p className="mt-0.5 text-xs text-meda-ink-muted">
                      {timeAgo(event.detectedAt)}
                      {event.resolvedAddress ? ` · ${event.resolvedAddress}` : ''}
                    </p>
                  </div>
                  <Badge tone={emergencyTone(event.status)} dot>
                    {event.status.replace(/_/g, ' ')}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <h2 className="mb-5 font-display text-lg font-semibold text-meda-ink">Platform capability</h2>
          {status.loading ? (
            <div className="space-y-3">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-10" />
              ))}
            </div>
          ) : status.error ? (
            <ErrorState description={status.error} onRetry={status.reload} />
          ) : status.data ? (
            <>
              <Badge tone={status.data.mode === 'demo' ? 'accent' : 'success'} dot className="mb-4">
                {status.data.mode === 'demo' ? 'Demo mode — sample data' : 'Production mode'}
              </Badge>
              <ul className="space-y-2.5">
                {Object.entries(status.data.integrations).map(([key, value]) => (
                  <li key={key} className="flex items-center justify-between text-sm">
                    <span className="capitalize text-meda-ink-secondary">{key}</span>
                    <Badge tone={integrationTone(value)} dot>
                      {integrationLabel(value)}
                    </Badge>
                  </li>
                ))}
              </ul>
              <p className="mt-5 border-t border-meda-ink/8 pt-4 text-xs text-meda-ink-muted">
                Providers — {status.data.providers.location}, {status.data.providers.ai},{' '}
                {status.data.providers.sms}
              </p>
            </>
          ) : null}
        </Card>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            href: '/dashboard/bloodbank',
            title: 'Find blood',
            body: 'Search facility-reported stock by group and component near you.',
          },
          {
            href: '/dashboard/ai',
            title: 'Ask MEDASTER AI',
            body: 'Understand a prescription, a medicine or a symptom in plain language.',
          },
          {
            href: '/dashboard/hospitals',
            title: 'Check bed availability',
            body: 'See reported bed states by ward and category; confirm directly with the hospital.',
          },
          {
            href: '/dashboard/profile',
            title: 'Your profile',
            body: user?.email ?? user?.phone ?? 'Update your details and preferences.',
          },
        ].map((card) => (
          <Link key={card.href} href={card.href}>
            <Card interactive className="h-full">
              <h3 className="text-sm font-semibold text-meda-ink">{card.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-meda-ink-secondary">{card.body}</p>
            </Card>
          </Link>
        ))}
      </div>
    </>
  );
}
