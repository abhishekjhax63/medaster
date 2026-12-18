import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Link, useRouter } from 'expo-router';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { emergencyTone, timeAgo } from '@/lib/format';
import { SIREN_OPTIONS } from '@/lib/siren';
import { colors, EMERGENCY_DISCLAIMER, radius, spacing } from '@/lib/theme';
import { Badge, Button, Card, EmptyState, ErrorState, Heading, Loading, Muted, Screen } from '@/components/ui';
import { useAsync } from '@/lib/useAsync';

export default function EmergencyConsoleScreen() {
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const profile = useAsync(() => api.getEmergencyProfile(), [isAuthenticated]);
  const events = useAsync(() => api.listEmergencyEvents(), [isAuthenticated]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const armed = Boolean(profile.data?.featureEnabled && profile.data.setupCompletedAt);

  // Status widgets reuse the profile and events already fetched on this screen.
  const sortedEvents = useMemo(
    () =>
      [...(events.data ?? [])].sort(
        (a, b) => new Date(b.detectedAt).getTime() - new Date(a.detectedAt).getTime(),
      ),
    [events.data],
  );
  const lastEvent = sortedEvents[0] ?? null;

  const sirenLabel = profile.data
    ? SIREN_OPTIONS.find((s) => s.id === profile.data?.sirenId)?.label ?? profile.data.sirenId
    : '—';

  const locationSummary = lastEvent
    ? lastEvent.resolvedAddress ??
      (lastEvent.location
        ? `${lastEvent.location.lat.toFixed(3)}, ${lastEvent.location.lng.toFixed(3)}`
        : null)
    : null;

  const deliverySummary = useMemo(() => {
    if (!lastEvent) return events.loading ? 'Checking…' : 'Not yet dispatched';
    const total = lastEvent.notifications.length;
    if (total === 0) return 'Not yet dispatched';
    const delivered = lastEvent.notifications.filter((n) => n.status === 'DELIVERED').length;
    return `${delivered} of ${total} delivered`;
  }, [lastEvent, events.loading]);

  const setEnabled = async () => {
    if (!profile.data) return;
    setBusy(true);
    setError(null);
    try {
      await api.setEmergencyEnabled(!profile.data.featureEnabled);
      profile.reload();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen contentStyle={styles.content} onRefresh={() => { profile.reload(); events.reload(); }} refreshing={profile.loading || events.loading}>
      <View style={styles.topRow}>
        <Pressable style={styles.back} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={20} color={colors.primaryDark} />
          <Text style={styles.backText}>Back</Text>
        </Pressable>
        <Heading>Emergency SOS</Heading>
      </View>

      {profile.loading ? <Loading label="Loading your SOS settings…" /> : null}
      {profile.error ? <ErrorState description={profile.error} onRetry={profile.reload} /> : null}

      {profile.data ? (
        <>
          <Card style={styles.statusCard}>
            <View style={styles.statusHeader}>
              <View style={[styles.statusIcon, armed ? styles.armedIcon : styles.offIcon]}>
                <Ionicons name="shield-checkmark" size={28} color={colors.white} />
              </View>
              <View style={styles.grow}>
                <Text style={styles.statusTitle}>{armed ? 'SOS is armed' : 'SOS is not armed'}</Text>
                <Text style={styles.statusCopy}>
                  {armed
                    ? 'Manual SOS is ready. Shake detection works while MEDASTER is open in the foreground.'
                    : 'Finish setup and enable SOS to use the emergency countdown.'}
                </Text>
              </View>
            </View>
            <View style={styles.badges}>
              <Badge label={armed ? 'Enabled' : 'Disabled'} tone={armed ? 'success' : 'warning'} />
              <Badge label={profile.data.testModeEnabled ? 'Test mode on' : 'Live mode'} tone={profile.data.testModeEnabled ? 'accent' : 'neutral'} />
            </View>
            {profile.data.setupCompletedAt ? (
              <View style={styles.contactSummary}>
                <Ionicons name="people-outline" size={17} color={colors.primaryDark} />
                <Text style={styles.contactText}>
                  {profile.data.contacts.length} emergency contact{profile.data.contacts.length === 1 ? '' : 's'} configured
                </Text>
              </View>
            ) : null}
          </Card>

          <Card style={styles.widgetCard}>
            <View style={styles.widgetRow}>
              <View style={styles.widgetIcon}>
                <Ionicons name="volume-high-outline" size={18} color={colors.primaryDark} />
              </View>
              <View style={styles.grow}>
                <Text style={styles.widgetLabel}>Siren</Text>
                <Text style={styles.widgetValue}>{sirenLabel}</Text>
              </View>
              <Badge label={armed ? 'Armed' : 'Not armed'} tone={armed ? 'success' : 'neutral'} />
            </View>

            <View style={styles.widgetRow}>
              <View style={styles.widgetIcon}>
                <Ionicons name="location-outline" size={18} color={colors.primaryDark} />
              </View>
              <View style={styles.grow}>
                <Text style={styles.widgetLabel}>Last known location</Text>
                <Text style={styles.widgetValue}>
                  {locationSummary ?? 'No location recorded yet'}
                </Text>
                {lastEvent ? (
                  <Text style={styles.widgetMeta}>{timeAgo(lastEvent.detectedAt)}</Text>
                ) : null}
              </View>
            </View>

            <View style={styles.widgetRow}>
              <View style={styles.widgetIcon}>
                <Ionicons name="notifications-outline" size={18} color={colors.primaryDark} />
              </View>
              <View style={styles.grow}>
                <Text style={styles.widgetLabel}>Last alert delivery</Text>
                <Text style={styles.widgetValue}>{deliverySummary}</Text>
              </View>
            </View>
          </Card>

          {!profile.data.setupCompletedAt ? (
            <Card>
              <Heading>Set up SOS first</Heading>
              <Muted>Add your mobile number, location permission and at least one emergency contact. SOS stays disabled until setup is complete.</Muted>
              <Button title="Start emergency setup" size="lg" onPress={() => router.push('/emergency/setup')} />
            </Card>
          ) : (
            <>
              <Card style={styles.actionsCard}>
                <Heading>Need help now?</Heading>
                <Text style={styles.body}>
                  Start a 30-second countdown. Your configured alert will only be sent after it reaches zero.
                </Text>
                <Button
                  title="Start emergency SOS"
                  variant="danger"
                  size="lg"
                  disabled={!armed}
                  onPress={() => router.push('/emergency/countdown?mode=MANUAL_SOS')}
                />
                <Button
                  title="Run a safe test"
                  variant="secondary"
                  onPress={() => router.push('/emergency/countdown?mode=TEST')}
                />
                {!armed ? <Muted>Enable SOS below before starting a real emergency countdown.</Muted> : null}
              </Card>

              <Card>
                <View style={styles.settingRow}>
                  <View style={styles.grow}>
                    <Heading>{profile.data.featureEnabled ? 'Disable SOS' : 'Enable SOS'}</Heading>
                    <Text style={styles.body}>
                      {profile.data.featureEnabled
                        ? 'Turn off shake detection and prevent real manual alerts.'
                        : 'Allow manual and foreground shake-triggered alerts.'}
                    </Text>
                  </View>
                  <Pressable
                    accessibilityRole="switch"
                    accessibilityState={{ checked: profile.data.featureEnabled, disabled: busy }}
                    onPress={() => void setEnabled()}
                    style={[styles.switch, profile.data.featureEnabled && styles.switchOn, busy && styles.disabled]}
                  >
                    <View style={[styles.switchKnob, profile.data.featureEnabled && styles.switchKnobOn]} />
                  </Pressable>
                </View>
                {error ? <Text style={styles.error}>{error}</Text> : null}
                <Link href="/emergency/setup" asChild>
                  <Pressable style={styles.textLink}>
                    <Text style={styles.linkText}>Edit setup and emergency contacts</Text>
                    <Ionicons name="chevron-forward" size={16} color={colors.primaryDark} />
                  </Pressable>
                </Link>
              </Card>
            </>
          )}
        </>
      ) : null}

      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Heading>Recent activity</Heading>
          <Link href="/emergency/history" asChild>
            <Pressable><Text style={styles.linkText}>View history</Text></Pressable>
          </Link>
        </View>
        <Card>
          {events.loading ? <Loading /> : events.error ? (
            <ErrorState description={events.error} onRetry={events.reload} />
          ) : (events.data ?? []).length === 0 ? (
            <EmptyState title="No emergency events yet" description="Tests and alerts will appear here." />
          ) : (
            (events.data ?? []).slice(0, 3).map((event) => (
              <View key={event.id} style={styles.eventRow}>
                <View style={styles.grow}>
                  <Text style={styles.eventTitle}>{event.triggerType.replace(/_/g, ' ')}{event.isTest ? ' · Test' : ''}</Text>
                  <Text style={styles.eventMeta}>{timeAgo(event.detectedAt)}</Text>
                </View>
                <Badge label={event.status.replace(/_/g, ' ')} tone={emergencyTone(event.status)} />
              </View>
            ))
          )}
        </Card>
      </View>

      <Text style={styles.disclaimer}>{EMERGENCY_DISCLAIMER}</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 36 },
  topRow: { gap: spacing.sm },
  back: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  backText: { fontSize: 14, fontWeight: '600', color: colors.primaryDark },
  statusCard: { backgroundColor: colors.navy },
  statusHeader: { flexDirection: 'row', gap: spacing.md, alignItems: 'center' },
  statusIcon: { width: 54, height: 54, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  armedIcon: { backgroundColor: colors.primaryDark },
  offIcon: { backgroundColor: colors.greyMuted },
  grow: { flex: 1, gap: spacing.xs },
  statusTitle: { color: colors.white, fontSize: 18, fontWeight: '800' },
  statusCopy: { color: '#C4D1D6', fontSize: 13, lineHeight: 19 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm },
  contactSummary: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center', borderTopWidth: 1, borderTopColor: '#29414B', paddingTop: spacing.md, marginTop: spacing.sm },
  contactText: { color: '#E4ECEF', fontSize: 13 },
  widgetCard: { gap: spacing.md },
  widgetRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  widgetIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  widgetLabel: { fontSize: 12, fontWeight: '700', color: colors.greyMuted, textTransform: 'uppercase' },
  widgetValue: { fontSize: 14, fontWeight: '600', color: colors.navy },
  widgetMeta: { fontSize: 12, color: colors.greyMuted },
  actionsCard: { borderColor: '#F3C7C9', borderWidth: 1 },
  body: { fontSize: 13, lineHeight: 20, color: colors.greyMuted },
  settingRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  switch: { width: 52, height: 30, borderRadius: 16, backgroundColor: colors.grey, justifyContent: 'center', padding: 3 },
  switchOn: { backgroundColor: colors.primaryDark },
  switchKnob: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.white },
  switchKnobOn: { alignSelf: 'flex-end' },
  disabled: { opacity: 0.5 },
  textLink: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: spacing.md },
  linkText: { color: colors.primaryDark, fontSize: 13, fontWeight: '700' },
  section: { gap: spacing.sm },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  eventRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xs },
  eventTitle: { fontSize: 13, color: colors.navy, fontWeight: '700' },
  eventMeta: { color: colors.greyMuted, fontSize: 12 },
  error: { color: colors.danger, fontSize: 13 },
  disclaimer: { color: colors.greyMuted, fontSize: 11, lineHeight: 16, textAlign: 'center' },
});
