import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Heading, Muted, Screen } from '@/components/ui';
import { BloodRequestsPanel, BloodSearchPanel, DonorPanel } from '@/components/bloodbank';
import { useGeolocation } from '@/lib/geo';
import { colors, radius, spacing } from '@/lib/theme';

const TABS = [
  { key: 'search', label: 'Search' },
  { key: 'requests', label: 'Requests' },
  { key: 'donate', label: 'Donate' },
] as const;

export default function BloodBankScreen() {
  const [tab, setTab] = useState<(typeof TABS)[number]['key']>('search');
  const geo = useGeolocation();

  return (
    <Screen contentStyle={styles.content}>
      <View style={styles.top}>
        <Heading>MEDASTER BloodBank</Heading>
        <Muted>Real-time blood discovery and emergency matching.</Muted>
      </View>

      <View style={styles.segment}>
        {TABS.map((t) => (
          <Pressable
            key={t.key}
            onPress={() => setTab(t.key)}
            style={[styles.segmentItem, tab === t.key && styles.segmentItemActive]}
          >
            <Text style={[styles.segmentLabel, tab === t.key && styles.segmentLabelActive]}>
              {t.label}
            </Text>
          </Pressable>
        ))}
      </View>

      {tab === 'search' ? (
        <BloodSearchPanel coords={geo.coords} onUseLocation={() => void geo.request()} />
      ) : tab === 'requests' ? (
        <BloodRequestsPanel coords={geo.coords} />
      ) : (
        <DonorPanel coords={geo.coords} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 130 },
  top: { gap: spacing.xs },
  segment: {
    flexDirection: 'row',
    backgroundColor: colors.white,
    borderRadius: radius.pill,
    padding: 4,
    gap: 4,
  },
  segmentItem: {
    flex: 1,
    paddingVertical: spacing.md,
    borderRadius: radius.pill,
    alignItems: 'center',
  },
  segmentItemActive: { backgroundColor: colors.primarySoft },
  segmentLabel: { fontSize: 13, fontWeight: '600', color: colors.greyMuted },
  segmentLabelActive: { color: colors.primaryDark },
});
