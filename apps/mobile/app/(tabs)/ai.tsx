import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Heading, Muted } from '@/components/ui';
import { ChatPanel, MedicinePanel, PrescriptionPanel } from '@/components/ai';
import { colors, radius, spacing } from '@/lib/theme';

const TABS = [
  { key: 'chat', label: 'Chat' },
  { key: 'prescription', label: 'Prescription' },
  { key: 'medicine', label: 'Medicine' },
] as const;

export default function AiScreen() {
  const [tab, setTab] = useState<(typeof TABS)[number]['key']>('chat');

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Heading>MEDASTER AI</Heading>
        <Muted>A medical assistant that always tells you when to see a professional.</Muted>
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
      </View>

      <View style={styles.body}>
        {tab === 'chat' ? (
          <ChatPanel />
        ) : tab === 'prescription' ? (
          <PrescriptionPanel />
        ) : (
          <MedicinePanel />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.greySoft },
  header: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, gap: spacing.sm },
  segment: {
    flexDirection: 'row',
    backgroundColor: colors.white,
    borderRadius: radius.pill,
    padding: 4,
    gap: 4,
    marginTop: spacing.sm,
  },
  segmentItem: { flex: 1, paddingVertical: spacing.md, borderRadius: radius.pill, alignItems: 'center' },
  segmentItemActive: { backgroundColor: colors.primarySoft },
  segmentLabel: { fontSize: 13, fontWeight: '600', color: colors.greyMuted },
  segmentLabelActive: { color: colors.primaryDark },
  body: { flex: 1, marginTop: spacing.md },
});
