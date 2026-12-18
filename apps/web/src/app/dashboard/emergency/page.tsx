'use client';

import { useEffect, useState } from 'react';
import { Badge, Button, Card, EmptyState, ErrorState, Skeleton } from '@medaster/design-system';
import type { EmergencyEvent, EmergencyProfile } from '@medaster/shared-types';
import { api, errorMessage } from '@/lib/api';
import { useAsync } from '@/lib/useAsync';
import { PageHeader } from '@/components/dashboard/PageHeader';
import { EmergencyProfileForm } from '@/components/dashboard/emergency/EmergencyProfileForm';
import { SosConsole } from '@/components/dashboard/emergency/SosConsole';
import { emergencyTone, formatDateTime } from '@/lib/format';

type Tab = 'console' | 'settings' | 'history';

export default function EmergencyPage() {
  const profileState = useAsync(() => api.getEmergencyProfile(), []);
  const events = useAsync(() => api.listEmergencyEvents(), []);
  const [profile, setProfile] = useState<EmergencyProfile | null>(null);
  const [tab, setTab] = useState<Tab>('console');
  const [toggleBusy, setToggleBusy] = useState(false);
  const [toggleError, setToggleError] = useState<string | null>(null);

  useEffect(() => {
    if (!profileState.loading) setProfile(profileState.data);
  }, [profileState.data, profileState.loading]);

  // If there is no profile yet, land on the setup form.
  useEffect(() => {
    if (!profileState.loading && !profileState.data) setTab('settings');
  }, [profileState.loading, profileState.data]);

  async function toggleEnabled() {
    if (!profile) return;
    setToggleBusy(true);
    setToggleError(null);
    try {
      const updated = await api.setEmergencyEnabled(!profile.featureEnabled);
      setProfile(updated);
    } catch (err) {
      setToggleError(errorMessage(err));
    } finally {
      setToggleBusy(false);
    }
  }

  const ready = Boolean(profile?.setupCompletedAt);

  return (
    <>
      <PageHeader
        title="Emergency SOS"
        description="Configure your emergency profile and trigger alerts. On mobile, shake detection can trigger this automatically."
        actions={
          profile && (
            <div className="flex items-center gap-3">
              {toggleError && <span className="text-xs text-red-600">{toggleError}</span>}
              <Button
                variant={profile.featureEnabled ? 'outline' : 'primary'}
                size="sm"
                loading={toggleBusy}
                onClick={toggleEnabled}
              >
                {profile.featureEnabled ? 'Disable SOS' : 'Enable SOS'}
              </Button>
            </div>
          )
        }
      />

      {profileState.loading ? (
        <div className="space-y-4">
          <Skeleton className="h-24" />
          <Skeleton className="h-72" />
        </div>
      ) : profileState.error ? (
        <ErrorState description={profileState.error} onRetry={profileState.reload} />
      ) : (
        <>
          {profile ? (
            <Card className="mb-6 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <Badge tone={profile.featureEnabled ? 'success' : 'neutral'} dot>
                  {profile.featureEnabled ? 'SOS armed' : 'SOS disabled'}
                </Badge>
                <div className="text-sm text-meda-ink-secondary">
                  {profile.contacts.length} contact{profile.contacts.length === 1 ? '' : 's'} ·{' '}
                  {profile.alertLanguage.toUpperCase()} · {profile.sensitivity} sensitivity
                  {profile.testModeEnabled && ' · test mode'}
                </div>
              </div>
              <p className="text-xs text-meda-ink-muted">
                {ready ? `Last updated ${formatDateTime(profile.updatedAt)}` : 'Setup not completed yet'}
              </p>
            </Card>
          ) : (
            <Card className="mb-6 border-amber-200 bg-amber-50">
              <p className="text-sm text-amber-900">
                You have not set up your emergency profile yet. Fill in the form below and save it to
                arm SOS.
              </p>
            </Card>
          )}

          <div className="mb-7 flex gap-1 rounded-full bg-meda-surface p-1 shadow-sm sm:inline-flex">
            {(
              [
                ['console', 'SOS console'],
                ['settings', 'Profile settings'],
                ['history', 'Event history'],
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

          {tab === 'console' &&
            (profile && profile.featureEnabled && ready ? (
              <SosConsole profile={profile} onEventCreated={events.reload} />
            ) : (
              <Card>
                <EmptyState
                  title="SOS is not ready yet"
                  description="Complete your emergency profile and enable SOS before you can trigger an alert."
                  action={
                    <Button onClick={() => setTab('settings')}>
                      {profile ? 'Review profile settings' : 'Set up your profile'}
                    </Button>
                  }
                />
              </Card>
            ))}

          {tab === 'settings' && (
            <EmergencyProfileForm
              profile={profile}
              onSaved={(saved) => {
                setProfile(saved);
                void profileState.reload();
                setTab('console');
              }}
            />
          )}

          {tab === 'history' && (
            <Card>
              {events.loading ? (
                <div className="space-y-3">
                  {[0, 1, 2].map((i) => (
                    <Skeleton key={i} className="h-20" />
                  ))}
                </div>
              ) : events.error ? (
                <ErrorState description={events.error} onRetry={events.reload} />
              ) : (events.data ?? []).length === 0 ? (
                <EmptyState
                  title="No events yet"
                  description="Trigger a test alert from the SOS console to see exactly what happens."
                />
              ) : (
                <ul className="space-y-3">
                  {(events.data ?? []).map((event: EmergencyEvent) => (
                    <li key={event.id} className="rounded-2xl border border-meda-ink/8 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold text-meda-ink">
                            {event.triggerType.replace(/_/g, ' ')}
                            {event.isTest && (
                              <span className="ml-2 rounded-full bg-meda-accent-soft px-2 py-0.5 text-[10px] font-bold uppercase text-meda-ink">
                                test
                              </span>
                            )}
                          </p>
                          <p className="mt-0.5 text-xs text-meda-ink-muted">
                            {formatDateTime(event.detectedAt)}
                            {event.resolvedAddress ? ` · ${event.resolvedAddress}` : ''}
                          </p>
                        </div>
                        <Badge tone={emergencyTone(event.status)} dot>
                          {event.status.replace(/_/g, ' ')}
                        </Badge>
                      </div>

                      {event.notifications?.length > 0 && (
                        <ul className="mt-3 flex flex-wrap gap-2">
                          {event.notifications.map((n) => (
                            <li
                              key={n.id}
                              className="rounded-full bg-meda-surface px-3 py-1 text-xs text-meda-ink-secondary"
                            >
                              {n.channel} · {n.recipient} ·{' '}
                              <span className="font-semibold">{n.status}</span>
                            </li>
                          ))}
                        </ul>
                      )}

                      {event.mapLink && (
                        <a
                          href={event.mapLink}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-3 inline-flex text-xs font-semibold text-meda-green-deep hover:underline"
                        >
                          View location →
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}
        </>
      )}
    </>
  );
}
