import { useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { api, errorMessage } from '@/lib/api';
import { emergencyTone, formatDateTime } from '@/lib/format';
import { colors, spacing } from '@/lib/theme';
import { Badge, Button, Card, EmptyState, ErrorState, Heading, Loading, Screen } from '@/components/ui';
import { useAsync } from '@/lib/useAsync';

export default function EmergencyHistoryScreen() {
  const router = useRouter();
  const events = useAsync(() => api.listEmergencyEvents(), []);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cancelEvent = (eventId: string) => {
    Alert.alert('Cancel this emergency event?', 'This will mark the event as cancelled in MEDASTER.', [
      { text: 'Keep event', style: 'cancel' },
      {
        text: 'Cancel event',
        style: 'destructive',
        onPress: () => {
          setBusyId(eventId);
          setError(null);
          void api.cancelEmergency(eventId, 'Cancelled by the user')
            .then(() => events.reload())
            .catch((err) => setError(errorMessage(err)))
            .finally(() => setBusyId(null));
        },
      },
    ]);
  };

  return (
    <Screen contentStyle={styles.content} refreshing={events.loading} onRefresh={events.reload}>
      <View style={styles.topRow}>
        <Pressable style={styles.back} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={20} color={colors.primaryDark} />
          <Text style={styles.backText}>Back</Text>
        </Pressable>
        <Heading>Emergency history</Heading>
      </View>
      <Text style={styles.intro}>Your latest 50 SOS events, including safe tests and delivery states.</Text>

      {error ? <Text style={styles.error}>{error}</Text> : null}
      {events.loading && !events.data ? <Loading label="Loading emergency history…" /> : null}
      {events.error ? <ErrorState description={events.error} onRetry={events.reload} /> : null}
      {events.data?.length === 0 ? (
        <Card><EmptyState title="No emergency events yet" description="Your tests and alerts will appear here." /></Card>
      ) : null}

      {(events.data ?? []).map((event) => {
        const canCancel = !event.cancelledAt && ['DETECTED', 'COUNTDOWN', 'DISPATCHING'].includes(event.status);
        return (
          <Card key={event.id} style={styles.eventCard}>
            <View style={styles.headerRow}>
              <View style={styles.eventIcon}>
                <Ionicons name={event.isTest ? 'flask-outline' : 'shield-checkmark-outline'} size={21} color={event.isTest ? '#8A7A00' : colors.primaryDark} />
              </View>
              <View style={styles.eventInfo}>
                <Text style={styles.eventTitle}>{event.triggerType.replace(/_/g, ' ')}</Text>
                <Text style={styles.eventDate}>{formatDateTime(event.detectedAt)}</Text>
              </View>
              <Badge label={event.status.replace(/_/g, ' ')} tone={emergencyTone(event.status)} />
            </View>

            <View style={styles.tags}>
              {event.isTest ? <Badge label="Simulation" tone="accent" /> : null}
              <Badge label={`${event.notifications.length} contact${event.notifications.length === 1 ? '' : 's'}`} tone="neutral" />
            </View>

            {event.resolvedAddress ? (
              <View style={styles.detailRow}>
                <Ionicons name="location-outline" size={17} color={colors.greyMuted} />
                <Text style={styles.detailText}>{event.resolvedAddress}</Text>
              </View>
            ) : event.location ? (
              <View style={styles.detailRow}>
                <Ionicons name="location-outline" size={17} color={colors.greyMuted} />
                <Text style={styles.detailText}>{event.location.lat.toFixed(5)}, {event.location.lng.toFixed(5)}</Text>
              </View>
            ) : null}

            {event.notifications.length > 0 ? (
              <View style={styles.notifications}>
                <Text style={styles.subheading}>Contact alert status</Text>
                {event.notifications.map((notification) => (
                  <View key={notification.id} style={styles.notificationRow}>
                    <Text style={styles.detailText}>{notification.recipient}</Text>
                    <Badge
                      label={notification.status}
                      tone={notification.status === 'DELIVERED' ? 'success' : notification.status === 'SIMULATED' ? 'accent' : notification.status === 'FAILED' ? 'danger' : 'warning'}
                    />
                  </View>
                ))}
                <Text style={styles.deliveryNote}>
                  A message is shown as delivered only after confirmation from its delivery provider.
                </Text>
              </View>
            ) : null}

            <View style={styles.actions}>
              {event.mapLink ? (
                <Button
                  title="Open map"
                  variant="secondary"
                  onPress={() => void Linking.openURL(event.mapLink!).catch(() => setError('Unable to open the map link.'))}
                  style={styles.action}
                />
              ) : null}
              {canCancel ? (
                <Button
                  title="Cancel event"
                  variant="danger"
                  loading={busyId === event.id}
                  onPress={() => cancelEvent(event.id)}
                  style={styles.action}
                />
              ) : null}
            </View>
          </Card>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 40 },
  topRow: { gap: spacing.sm },
  back: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  backText: { fontSize: 14, fontWeight: '600', color: colors.primaryDark },
  intro: { color: colors.greyMuted, fontSize: 13, lineHeight: 19 },
  eventCard: { gap: spacing.md },
  headerRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  eventIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  eventInfo: { flex: 1, gap: 3 },
  eventTitle: { color: colors.navy, fontSize: 14, fontWeight: '800' },
  eventDate: { color: colors.greyMuted, fontSize: 12 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  detailRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  detailText: { color: colors.navy, fontSize: 12, flex: 1, lineHeight: 18 },
  notifications: { borderTopWidth: 1, borderTopColor: colors.greySoft, paddingTop: spacing.md, gap: spacing.sm },
  subheading: { color: colors.navy, fontSize: 12, fontWeight: '800' },
  notificationRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  deliveryNote: { color: colors.greyMuted, fontSize: 11, lineHeight: 16 },
  actions: { flexDirection: 'row', gap: spacing.sm },
  action: { flex: 1 },
  error: { color: colors.danger, fontSize: 13 },
});
