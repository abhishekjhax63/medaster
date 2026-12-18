import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { api, errorMessage } from '@/lib/api';
import { notificationTone, timeAgo } from '@/lib/format';
import { colors, radius, spacing } from '@/lib/theme';
import { Badge, Card, EmptyState, ErrorState, Heading, Loading, Screen } from '@/components/ui';
import { useAsync } from '@/lib/useAsync';

export default function NotificationsScreen() {
  const router = useRouter();
  const notifications = useAsync(() => api.listNotifications(), []);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const unread = (notifications.data ?? []).filter((item) => !item.isRead).length;

  const markRead = async (id: string) => {
    setBusyId(id);
    setError(null);
    try {
      await api.markNotificationRead(id);
      notifications.setData((notifications.data ?? []).map((item) => item.id === id ? { ...item, isRead: true } : item));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Screen contentStyle={styles.content} refreshing={notifications.loading} onRefresh={notifications.reload}>
      <View style={styles.topRow}>
        <Pressable style={styles.back} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={20} color={colors.primaryDark} />
          <Text style={styles.backText}>Back</Text>
        </Pressable>
        <View style={styles.headingRow}>
          <Heading>Notifications</Heading>
          <Badge label={`${unread} unread`} tone={unread ? 'warning' : 'neutral'} />
        </View>
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}
      {notifications.loading && !notifications.data ? <Loading label="Loading notifications…" /> : null}
      {notifications.error ? <ErrorState description={notifications.error} onRetry={notifications.reload} /> : null}
      {notifications.data?.length === 0 ? (
        <Card><EmptyState title="You're all caught up" description="New MEDASTER alerts and updates will appear here." /></Card>
      ) : null}

      {(notifications.data ?? []).map((item) => (
        <Pressable
          key={item.id}
          accessibilityRole="button"
          accessibilityState={{ busy: busyId === item.id }}
          disabled={item.isRead || busyId === item.id}
          onPress={() => void markRead(item.id)}
        >
          <Card style={[styles.notificationCard, !item.isRead && styles.unreadCard]}>
            <View style={styles.row}>
              <View style={[styles.icon, !item.isRead && styles.unreadIcon]}>
                <Ionicons name={item.channel === 'SMS' ? 'chatbubble-ellipses-outline' : 'notifications-outline'} size={20} color={item.isRead ? colors.greyMuted : colors.primaryDark} />
              </View>
              <View style={styles.message}>
                <View style={styles.titleRow}>
                  <Text style={styles.title}>{item.title}</Text>
                  {!item.isRead ? <View style={styles.dot} /> : null}
                </View>
                <Text style={styles.body}>{item.body}</Text>
                <View style={styles.meta}>
                  <Text style={styles.time}>{timeAgo(item.createdAt)}</Text>
                  <Badge label={item.status} tone={notificationTone(item.status)} />
                </View>
                {!item.isRead ? <Text style={styles.markHint}>Tap to mark as read</Text> : null}
              </View>
            </View>
          </Card>
        </Pressable>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 40 },
  topRow: { gap: spacing.md },
  back: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  backText: { fontSize: 14, fontWeight: '600', color: colors.primaryDark },
  headingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  notificationCard: { borderWidth: 1, borderColor: 'transparent', gap: 0 },
  unreadCard: { borderColor: '#B5E8CC', backgroundColor: '#FBFFFC' },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  icon: { width: 42, height: 42, borderRadius: radius.md, backgroundColor: colors.greySoft, alignItems: 'center', justifyContent: 'center' },
  unreadIcon: { backgroundColor: colors.primarySoft },
  message: { flex: 1, gap: spacing.sm },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { color: colors.navy, fontSize: 14, fontWeight: '800', flex: 1 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primaryDark },
  body: { color: colors.greyMuted, fontSize: 13, lineHeight: 19 },
  meta: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  time: { color: colors.greyMuted, fontSize: 11 },
  markHint: { color: colors.primaryDark, fontSize: 11, fontWeight: '700' },
  error: { color: colors.danger, fontSize: 13 },
});
