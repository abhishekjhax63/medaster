import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import type { AuditLogEntry } from '@medaster/shared-types';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { emergencyTone, formatDateTime } from '@/lib/format';
import { colors, radius, spacing } from '@/lib/theme';
import { Badge, Button, Card, EmptyState, ErrorState, Heading, Input, Loading, Screen, StatTile } from '@/components/ui';
import { useAsync } from '@/lib/useAsync';

type Tab = 'overview' | 'users' | 'audit';
const PAGE_SIZE = 10;

export default function AdminScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [tab, setTab] = useState<Tab>('overview');
  const [page, setPage] = useState(1);
  const [searchDraft, setSearchDraft] = useState('');
  const [search, setSearch] = useState('');
  const overview = useAsync(() => api.adminOverview(), []);
  const users = useAsync(() => api.adminUsers({ page, pageSize: PAGE_SIZE, search: search || undefined }), [page, search]);
  const audit = useAsync(() => api.adminAuditLogs({ page, pageSize: PAGE_SIZE }), [page]);

  if (user?.role !== 'PLATFORM_ADMIN') {
    return (
      <Screen contentStyle={styles.content}>
        <View style={styles.topRow}>
          <Pressable style={styles.back} onPress={() => router.back()}>
            <Ionicons name="chevron-back" size={20} color={colors.primaryDark} />
            <Text style={styles.backText}>Back</Text>
          </Pressable>
          <Heading>Admin</Heading>
        </View>
        <Card>
          <EmptyState title="Admin access required" description="This dashboard is only available to platform administrators." />
        </Card>
      </Screen>
    );
  }

  const renderPagination = (data: { page: number; hasMore: boolean } | null) => (
    <View style={styles.pagination}>
      <Button title="Previous" variant="secondary" disabled={!data || data.page <= 1} onPress={() => setPage((n) => Math.max(1, n - 1))} />
      <Text style={styles.pageText}>Page {data?.page ?? page}</Text>
      <Button title="Next" variant="secondary" disabled={!data?.hasMore} onPress={() => setPage((n) => n + 1)} />
    </View>
  );

  return (
    <Screen
      contentStyle={styles.content}
      refreshing={tab === 'overview' ? overview.loading : tab === 'users' ? users.loading : audit.loading}
      onRefresh={() => (tab === 'overview' ? overview.reload() : tab === 'users' ? users.reload() : audit.reload())}
    >
      <View style={styles.topRow}>
        <Pressable style={styles.back} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={20} color={colors.primaryDark} />
          <Text style={styles.backText}>Back</Text>
        </Pressable>
        <Heading>Platform admin</Heading>
      </View>

      <View style={styles.tabs}>
        {(['overview', 'users', 'audit'] as const).map((item) => (
          <Pressable
            key={item}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === item }}
            onPress={() => { setTab(item); setPage(1); }}
            style={[styles.tab, tab === item && styles.activeTab]}
          >
            <Text style={[styles.tabLabel, tab === item && styles.activeTabLabel]}>{item}</Text>
          </Pressable>
        ))}
      </View>

      {tab === 'overview' ? (
        <>
          {overview.loading && !overview.data ? <Loading label="Loading platform overview…" /> : null}
          {overview.error ? <ErrorState description={overview.error} onRetry={overview.reload} /> : null}
          {overview.data ? (
            <>
              <View style={styles.stats}>
                {Object.entries(overview.data.counts).map(([label, value]) => (
                  <View key={label} style={styles.stat}>
                    <StatTile label={label.replace(/([A-Z])/g, ' $1')} value={value} />
                  </View>
                ))}
              </View>
              <Card>
                <Heading>Integration health</Heading>
                {Object.entries(overview.data.integrations).map(([name, status]) => (
                  <View key={name} style={styles.row}>
                    <Text style={styles.rowTitle}>{name}</Text>
                    <Badge label={status.replace(/_/g, ' ')} tone={status === 'CONNECTED' ? 'success' : status === 'DEGRADED' ? 'warning' : 'neutral'} />
                  </View>
                ))}
              </Card>
              <Card>
                <Heading>Recent emergency events</Heading>
                {overview.data.recentEmergencyEvents.length === 0 ? <EmptyState title="No recent emergency events" /> : null}
                {overview.data.recentEmergencyEvents.map((event) => (
                  <View key={event.id} style={styles.row}>
                    <View style={styles.rowText}>
                      <Text style={styles.rowTitle}>{event.triggerType.replace(/_/g, ' ')}{event.isTest ? ' · Test' : ''}</Text>
                      <Text style={styles.rowMeta}>{formatDateTime(event.detectedAt)}</Text>
                    </View>
                    <Badge label={event.status.replace(/_/g, ' ')} tone={emergencyTone(event.status)} />
                  </View>
                ))}
              </Card>
            </>
          ) : null}
        </>
      ) : null}

      {tab === 'users' ? (
        <>
          <Card>
            <Heading>Users</Heading>
            <View style={styles.searchRow}>
              <Input
                value={searchDraft}
                onChangeText={setSearchDraft}
                onSubmitEditing={() => { setPage(1); setSearch(searchDraft.trim()); }}
                returnKeyType="search"
                placeholder="Search by email or phone"
                style={styles.searchInput}
              />
              <Button title="Search" variant="secondary" onPress={() => { setPage(1); setSearch(searchDraft.trim()); }} />
            </View>
            {users.loading && !users.data ? <Loading /> : null}
            {users.error ? <ErrorState description={users.error} onRetry={users.reload} /> : null}
            {users.data?.items.length === 0 ? <EmptyState title="No users found" /> : null}
            {users.data?.items.map((item) => (
              <View key={item.id} style={styles.userRow}>
                <View style={styles.userAvatar}><Text style={styles.avatarText}>{(item.email ?? item.phone ?? '?').slice(0, 1).toUpperCase()}</Text></View>
                <View style={styles.rowText}>
                  <Text style={styles.rowTitle}>{item.email ?? item.phone ?? 'No contact'}</Text>
                  <Text style={styles.rowMeta}>{item.role.replace(/_/g, ' ')} · joined {formatDateTime(item.createdAt)}</Text>
                </View>
                <Badge label={item.isActive ? 'Active' : 'Inactive'} tone={item.isActive ? 'success' : 'warning'} />
              </View>
            ))}
          </Card>
          {renderPagination(users.data)}
        </>
      ) : null}

      {tab === 'audit' ? (
        <>
          <Card>
            <Heading>Audit log</Heading>
            {audit.loading && !audit.data ? <Loading /> : null}
            {audit.error ? <ErrorState description={audit.error} onRetry={audit.reload} /> : null}
            {audit.data?.items.length === 0 ? <EmptyState title="No audit entries" /> : null}
            {audit.data?.items.map((entry: AuditLogEntry) => (
              <View key={entry.id} style={styles.auditEntry}>
                <Text style={styles.rowTitle}>{entry.action}</Text>
                <Text style={styles.rowMeta}>{entry.entity}{entry.entityId ? ` · ${entry.entityId}` : ''}</Text>
                <Text style={styles.rowMeta}>{entry.actorRole ?? 'System'} · {formatDateTime(entry.createdAt)}</Text>
              </View>
            ))}
          </Card>
          {renderPagination(audit.data)}
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 40 },
  topRow: { gap: spacing.sm },
  back: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  backText: { fontSize: 14, fontWeight: '600', color: colors.primaryDark },
  tabs: { flexDirection: 'row', gap: spacing.xs, backgroundColor: '#E8ECEE', padding: 4, borderRadius: radius.md },
  tab: { flex: 1, borderRadius: 10, alignItems: 'center', paddingVertical: spacing.sm },
  activeTab: { backgroundColor: colors.white },
  tabLabel: { textTransform: 'capitalize', color: colors.greyMuted, fontSize: 13, fontWeight: '700' },
  activeTabLabel: { color: colors.primaryDark },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  stat: { width: '48%' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, paddingVertical: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.greySoft },
  rowText: { flex: 1, gap: 3 },
  rowTitle: { color: colors.navy, fontSize: 13, fontWeight: '700' },
  rowMeta: { color: colors.greyMuted, fontSize: 11 },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  searchInput: { flex: 1 },
  userRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.greySoft },
  userAvatar: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: colors.primaryDark, fontWeight: '800' },
  auditEntry: { gap: 4, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.greySoft, paddingVertical: spacing.md },
  pagination: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pageText: { color: colors.greyMuted, fontSize: 12, fontWeight: '600' },
});
