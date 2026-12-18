import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Link, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  Badge,
  Body,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Heading,
  Loading,
  Screen,
  StatTile,
} from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useGeolocation } from '@/lib/geo';
import { useAsync } from '@/lib/useAsync';
import { emergencyTone, formatDistance, initials, integrationLabel, timeAgo } from '@/lib/format';
import { brand, colors, radius, spacing } from '@/lib/theme';

const FEATURES = [
  { href: '/emergency', icon: 'shield-checkmark-outline', title: 'Emergency SOS', body: 'Shake detection, countdown and alerts.', tone: 'danger' as const },
  { href: '/(tabs)/bloodbank', icon: 'water-outline', title: 'BloodBank', body: 'Find blood availability near you.', tone: 'primary' as const },
  { href: '/(tabs)/ai', icon: 'sparkles-outline', title: 'MEDASTER AI', body: 'Understand prescriptions and medicines.', tone: 'info' as const },
  { href: '/(tabs)/hospitals', icon: 'medkit-outline', title: 'Hospital beds', body: 'Check reported bed availability and its source.', tone: 'primary' as const },
];

export default function HomeScreen() {
  const router = useRouter();
  const { user, profile } = useAuth();
  const geo = useGeolocation({ requestOnMount: true });

  const status = useAsync(() => api.status(), []);
  const events = useAsync(() => api.listEmergencyEvents(), []);
  const notifications = useAsync(() => api.listNotifications(), []);
  const emergency = useAsync(() => api.getEmergencyProfile(), []);

  const displayName = profile?.fullName || user?.email || user?.phone || 'there';
  const firstName = displayName.split(' ')[0];
  const unread = (notifications.data ?? []).filter((n) => !n.isRead).length;
  const recentEvents = (events.data ?? []).slice(0, 3);
  const sosReady = Boolean(emergency.data?.featureEnabled && emergency.data?.setupCompletedAt);

  const locationLabel = useMemo(() => {
    if (geo.loading) return 'Locating…';
    if (geo.error) return 'Location unavailable';
    if (geo.coords) return `${geo.coords.lat.toFixed(3)}, ${geo.coords.lng.toFixed(3)}`;
    return 'Location not shared yet';
  }, [geo.loading, geo.error, geo.coords]);

  return (
    <Screen
      refreshing={events.loading || notifications.loading}
      onRefresh={() => {
        events.reload();
        notifications.reload();
        status.reload();
      }}
      contentStyle={styles.content}
    >
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials(displayName)}</Text>
          </View>
          <View style={styles.flex}>
            <Text style={styles.greeting}>Hello, {firstName}</Text>
            <Text style={styles.tagline}>{brand.tagline}</Text>
          </View>
          <Link href="/notifications" asChild>
            <Pressable style={styles.bell} accessibilityLabel="Notifications">
              <Ionicons name="notifications-outline" size={22} color={colors.navy} />
              {unread > 0 ? (
                <View style={styles.bellDot}>
                  <Text style={styles.bellDotText}>{unread > 9 ? '9+' : unread}</Text>
                </View>
              ) : null}
            </Pressable>
          </Link>
        </View>

        <View style={styles.locationRow}>
          <Ionicons name="location-outline" size={16} color={colors.primary} />
          <Text style={styles.locationText} numberOfLines={1}>
            {locationLabel}
          </Text>
          {!geo.coords ? (
            <Pressable onPress={() => void geo.request()}>
              <Text style={styles.locationAction}>Enable</Text>
            </Pressable>
          ) : null}
        </View>

        {status.data ? (
          <View style={styles.modeRow}>
            <Badge
              label={status.data.mode === 'demo' ? 'Demo mode' : 'Production'}
              tone={status.data.mode === 'demo' ? 'accent' : 'success'}
            />
            <Badge label={`Maps: ${status.data.providers.location}`} tone="neutral" />
          </View>
        ) : null}
      </View>

      {/* Emergency SOS */}
      <Card style={styles.sosCard}>
        <View style={styles.sosTop}>
          <View style={styles.sosIcon}>
            <Ionicons name="shield-checkmark" size={26} color={colors.white} />
          </View>
          <View style={styles.flex}>
            <Heading>Emergency SOS</Heading>
            <Body>
              {sosReady
                ? 'Armed — shake detection and manual trigger are ready.'
                : 'Set up your emergency profile to arm SOS.'}
            </Body>
          </View>
        </View>
        <View style={styles.sosActions}>
          <Button
            title="Open SOS"
            variant="danger"
            onPress={() => router.push('/emergency')}
            style={styles.flex}
          />
          <Button
            title={sosReady ? 'Settings' : 'Set up'}
            variant="secondary"
            onPress={() => router.push('/emergency/setup')}
            style={styles.flex}
          />
        </View>
      </Card>

      {/* Stat tiles */}
      <View style={styles.statRow}>
        <StatTile
          label="SOS"
          value={sosReady ? 'Armed' : 'Off'}
          tone={sosReady ? 'success' : 'warning'}
        />
        <StatTile label="Alerts" value={unread} tone={unread > 0 ? 'warning' : 'neutral'} hint="Unread" />
      </View>

      {/* Feature cards */}
      <View style={styles.section}>
        <Heading>Explore MEDASTER</Heading>
        <View style={styles.featureGrid}>
          {FEATURES.map((f) => (
            <Pressable
              key={f.title}
              style={styles.featureCard}
              onPress={() => router.push(f.href as never)}
            >
              <View style={[styles.featureIcon, featureTint(f.tone)]}>
                <Ionicons name={f.icon as never} size={22} color={colors.navy} />
              </View>
              <Text style={styles.featureTitle}>{f.title}</Text>
              <Text style={styles.featureBody}>{f.body}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      {/* Recent emergency activity */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Heading>Recent emergency activity</Heading>
          <Link href="/emergency/history" asChild>
            <Pressable>
              <Text style={styles.linkText}>History</Text>
            </Pressable>
          </Link>
        </View>
        <Card>
          {events.loading ? (
            <Loading />
          ) : events.error ? (
            <ErrorState description={events.error} onRetry={events.reload} />
          ) : recentEvents.length === 0 ? (
            <EmptyState title="No emergency events yet" description="Your alerts and tests will appear here." />
          ) : (
            recentEvents.map((event) => (
              <View key={event.id} style={styles.eventRow}>
                <View style={styles.flex}>
                  <Text style={styles.eventTitle}>
                    {event.triggerType.replace(/_/g, ' ')}
                    {event.isTest ? '  · Test' : ''}
                  </Text>
                  <Text style={styles.eventMeta}>
                    {timeAgo(event.detectedAt)}
                    {event.resolvedAddress ? ` · ${event.resolvedAddress}` : ''}
                  </Text>
                </View>
                <Badge label={event.status.replace(/_/g, ' ')} tone={emergencyTone(event.status)} />
              </View>
            ))
          )}
        </Card>
      </View>

      {/* Platform capability */}
      {status.data ? (
        <View style={styles.section}>
          <Heading>Platform capability</Heading>
          <Card>
            {Object.entries(status.data.integrations).map(([key, value]) => (
              <View key={key} style={styles.integrationRow}>
                <Text style={styles.integrationKey}>{key}</Text>
                <Badge
                  label={integrationLabel(value)}
                  tone={value === 'CONNECTED' ? 'success' : value === 'DEGRADED' ? 'warning' : 'neutral'}
                />
              </View>
            ))}
            <Text style={styles.integrationNote}>
              Providers — {status.data.providers.location}, {status.data.providers.ai},{' '}
              {status.data.providers.sms}
            </Text>
          </Card>
        </View>
      ) : null}

      {geo.coords ? (
        <View style={styles.section}>
          <Heading>Nearby medical resources</Heading>
          <Card>
            <Body>
              Showing results around {geo.coords.lat.toFixed(3)}, {geo.coords.lng.toFixed(3)}
              {geo.accuracyMeters ? ` (≈${formatDistance(geo.accuracyMeters)} accuracy)` : ''}.
            </Body>
            <View style={styles.sosActions}>
              <Button
                title="Find blood"
                variant="secondary"
                onPress={() => router.push('/(tabs)/bloodbank')}
                style={styles.flex}
              />
              <Button
                title="Find beds"
                variant="secondary"
                onPress={() => router.push('/(tabs)/hospitals')}
                style={styles.flex}
              />
            </View>
          </Card>
        </View>
      ) : null}
    </Screen>
  );
}

function featureTint(tone: 'danger' | 'primary' | 'info') {
  if (tone === 'danger') return { backgroundColor: colors.dangerSoft };
  if (tone === 'info') return { backgroundColor: colors.infoSoft };
  return { backgroundColor: colors.primarySoft };
}

const styles = StyleSheet.create({
  content: { paddingBottom: 130 },
  flex: { flex: 1 },
  header: {
    backgroundColor: colors.navy,
    borderRadius: radius.xl,
    padding: spacing.lg,
    marginHorizontal: -spacing.lg,
    marginTop: -spacing.lg,
    paddingTop: spacing.xl,
    paddingBottom: spacing.xl,
    gap: spacing.md,
    borderBottomLeftRadius: radius.xl,
    borderBottomRightRadius: radius.xl,
  },
  headerTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 16, fontWeight: '800', color: colors.navy },
  greeting: { fontSize: 20, fontWeight: '800', color: colors.white },
  tagline: { fontSize: 12, color: 'rgba(255,255,255,0.6)' },
  bell: {
    width: 42,
    height: 42,
    borderRadius: radius.pill,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellDot: {
    position: 'absolute',
    top: 4,
    right: 4,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  bellDotText: { fontSize: 9, fontWeight: '800', color: colors.white },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  locationText: { flex: 1, fontSize: 13, color: 'rgba(255,255,255,0.85)' },
  locationAction: { fontSize: 13, fontWeight: '700', color: colors.primary },
  modeRow: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  sosCard: { borderWidth: 1, borderColor: colors.dangerSoft, gap: spacing.md },
  sosTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  sosIcon: {
    width: 46,
    height: 46,
    borderRadius: radius.md,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sosActions: { flexDirection: 'row', gap: spacing.sm },
  statRow: { flexDirection: 'row', gap: spacing.md },
  section: { gap: spacing.md },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  linkText: { fontSize: 13, fontWeight: '700', color: colors.primaryDark },
  featureGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  featureCard: {
    width: '47.5%',
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
    flexGrow: 1,
    minWidth: 150,
  },
  featureIcon: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureTitle: { fontSize: 15, fontWeight: '700', color: colors.navy },
  featureBody: { fontSize: 12, color: colors.greyMuted, lineHeight: 17 },
  eventRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.greySoft,
  },
  eventTitle: { fontSize: 14, fontWeight: '600', color: colors.navy },
  eventMeta: { fontSize: 12, color: colors.greyMuted, marginTop: 2 },
  integrationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
  },
  integrationKey: { fontSize: 14, color: colors.navy, textTransform: 'capitalize' },
  integrationNote: { fontSize: 11, color: colors.greyMuted, marginTop: spacing.sm },
});
