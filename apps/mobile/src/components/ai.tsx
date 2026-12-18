import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Animated, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import type { AiMessage, MedicineInfo, PrescriptionExtraction } from '@medaster/shared-types';
import { api, errorMessage } from '@/lib/api';
import { useAsync } from '@/lib/useAsync';
import { colors, radius, spacing } from '@/lib/theme';
import { Badge, Button, Card, Field, Heading, Input, Loading } from './ui';

// ---------------------------------------------------------------------------
// Chat
// ---------------------------------------------------------------------------

/** Safety-appropriate starting prompts shown before a conversation takes off. */
const SUGGESTED_QUESTIONS = [
  'Explain this prescription',
  'What is paracetamol used for?',
  'Prepare me for a doctor visit',
  'Nutrition basics',
];

export function ChatPanel() {
  const conversations = useAsync(() => api.listConversations(), []);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<AiMessage[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<ScrollView>(null);

  // Ensure there is an active conversation.
  useEffect(() => {
    if (conversationId || conversations.loading) return;
    const existing = conversations.data?.[0];
    if (existing) {
      setConversationId(existing.id);
      return;
    }
    void (async () => {
      try {
        const convo = await api.createConversation({ title: 'MEDASTER AI consultation' });
        setConversationId(convo.id);
      } catch (err) {
        setError(errorMessage(err));
      }
    })();
  }, [conversationId, conversations.loading, conversations.data]);

  useEffect(() => {
    if (!conversationId) return;
    void (async () => {
      try {
        const list = await api.listMessages(conversationId);
        setMessages(list);
      } catch (err) {
        setError(errorMessage(err));
      }
    })();
  }, [conversationId]);

  const send = useCallback(async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || busy) return;
    setBusy(true);
    setError(null);
    setInput('');
    const optimistic: AiMessage = {
      id: `local-${Date.now()}`,
      conversationId: conversationId ?? 'pending',
      role: 'USER',
      kind: 'TEXT',
      content: text,
      attachments: [],
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimistic]);
    try {
      const res = await api.sendMessage({ conversationId: conversationId ?? undefined, content: text });
      setConversationId(res.conversation.id);
      setMessages((prev) => [
        ...prev.filter((m) => m.id !== optimistic.id),
        res.userMessage,
        res.assistantMessage,
      ]);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 50);
    } catch (err) {
      setError(errorMessage(err));
      setMessages((prev) => prev.filter((m) => m.id !== optimistic.id));
    } finally {
      setBusy(false);
    }
  }, [input, busy, conversationId]);

  const showSuggestions = messages.length <= 1;

  return (
    <View style={styles.flex}>
      <AiOrb />
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.messages}
        onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: false })}
      >
        {messages.length === 0 ? (
          <Card>
            <Heading>Ask MEDASTER AI anything health-related</Heading>
            <Text style={styles.helper}>
              Describe a symptom, ask about a medicine, or upload a prescription. MEDASTER AI gives
              general information and always flags when you should see a professional.
            </Text>
          </Card>
        ) : (
          messages.map((m) => <MessageBubble key={m.id} message={m} />)
        )}
        {showSuggestions ? (
          <View style={styles.suggestWrap}>
            <Text style={styles.suggestTitle}>Try asking</Text>
            <View style={styles.suggestChips}>
              {SUGGESTED_QUESTIONS.map((question) => (
                <Pressable
                  key={question}
                  disabled={busy}
                  onPress={() => void send(question)}
                  style={({ pressed }) => [
                    styles.suggestChip,
                    pressed && styles.suggestChipPressed,
                    busy && styles.suggestChipDisabled,
                  ]}
                >
                  <Text style={styles.suggestChipLabel}>{question}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}
        {busy ? <Loading label="MEDASTER AI is thinking…" /> : null}
      </ScrollView>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <View style={styles.composer}>
        <Input
          style={styles.composerInput}
          placeholder="Describe your question…"
          value={input}
          onChangeText={setInput}
          multiline
        />
        <Button title="Send" onPress={() => void send()} loading={busy} disabled={!input.trim()} />
      </View>
    </View>
  );
}

/**
 * A lightweight, dependency-free AI orb: concentric green circles emulate a
 * radial gradient while Animated loops a subtle pulse behind it.
 */
function AiOrb() {
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 1800, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 1800, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.18] });
  const opacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0.05] });

  return (
    <View style={styles.orbWrap}>
      <Animated.View style={[styles.orbHalo, { transform: [{ scale }], opacity }]} />
      <View style={styles.orb}>
        <View style={styles.orbInner} />
        <View style={styles.orbGloss} />
      </View>
    </View>
  );
}

function MessageBubble({ message }: { message: AiMessage }) {
  const isUser = message.role === 'USER';
  const safety = message.safety;
  return (
    <View style={[styles.bubbleRow, isUser ? styles.bubbleRowUser : styles.bubbleRowAi]}>
      <View style={[styles.bubble, isUser ? styles.bubbleUser : styles.bubbleAi]}>
        <Text style={[styles.bubbleText, isUser && styles.bubbleTextUser]}>{message.content}</Text>
        {!isUser && safety ? (
          <View style={styles.safety}>
            {safety.urgency !== 'NONE' ? (
              <Badge
                label={safety.urgency === 'URGENT' ? 'Seek care now' : 'See a doctor soon'}
                tone={safety.urgency === 'URGENT' ? 'danger' : 'warning'}
              />
            ) : null}
            {safety.warnings.map((w, i) => (
              <Text key={i} style={styles.warning}>
                • {w}
              </Text>
            ))}
            <Text style={styles.disclaimer}>{safety.disclaimer}</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Prescription scanning
// ---------------------------------------------------------------------------

export function PrescriptionPanel() {
  const [result, setResult] = useState<PrescriptionExtraction | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pick = async () => {
    setError(null);
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setError('MEDASTER needs photo access to scan a prescription.');
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.6,
      base64: true,
    });
    if (res.canceled || !res.assets[0]?.base64) return;
    const asset = res.assets[0];
    setBusy(true);
    try {
      const extraction = await api.explainPrescription({
        fileName: asset.fileName ?? 'prescription.jpg',
        mimeType: asset.mimeType ?? 'image/jpeg',
        dataBase64: asset.base64!,
      });
      setResult(extraction);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.panel}>
      <Card>
        <Heading>Scan a prescription</Heading>
        <Text style={styles.helper}>
          Upload a clear photo of a prescription. MEDASTER AI reads the medicines and explains them —
          always confirm with your doctor or pharmacist.
        </Text>
        <Button title="Choose prescription photo" loading={busy} onPress={() => void pick()} />
        {error ? <Text style={styles.error}>{error}</Text> : null}
      </Card>

      {result ? (
        <Card>
          {result.notice ? <Text style={styles.helper}>{result.notice}</Text> : null}
          {result.isDemo ? <Badge label="Demo extraction" tone="accent" /> : null}
          <Heading>Medicines</Heading>
          {result.medicines.length === 0 ? (
            <Text style={styles.helper}>No medicines were confidently detected.</Text>
          ) : (
            result.medicines.map((row, i) => (
              <View key={i} style={styles.medicineRow}>
                <View style={styles.rowBetween}>
                  <Text style={styles.medicineName}>{row.medicineName ?? 'Unreadable name'}</Text>
                  <Badge
                    label={row.uncertain ? 'Low confidence' : `${Math.round(row.confidence * 100)}%`}
                    tone={row.uncertain ? 'warning' : 'success'}
                  />
                </View>
                <Text style={styles.medicineMeta}>
                  {[row.strength, row.frequency, row.duration].filter(Boolean).join(' · ') || '—'}
                </Text>
                {row.instructions ? <Text style={styles.medicineMeta}>{row.instructions}</Text> : null}
              </View>
            ))
          )}
          {result.doctorInstructions ? (
            <>
              <Heading>Doctor instructions</Heading>
              <Text style={styles.helper}>{result.doctorInstructions}</Text>
            </>
          ) : null}
        </Card>
      ) : null}
    </ScrollView>
  );
}

// ---------------------------------------------------------------------------
// Medicine information
// ---------------------------------------------------------------------------

export function MedicinePanel() {
  const [query, setQuery] = useState('');
  const [info, setInfo] = useState<MedicineInfo | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const search = async () => {
    if (query.trim().length < 2) {
      setError('Enter a medicine name.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      setInfo(await api.explainMedicine({ query: query.trim() }));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const shoot = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Camera permission needed', 'MEDASTER needs the camera to read a medicine label.');
      return;
    }
    const res = await ImagePicker.launchCameraAsync({ quality: 0.6, base64: true });
    if (res.canceled || !res.assets[0]?.base64) return;
    const asset = res.assets[0];
    setBusy(true);
    setError(null);
    try {
      setInfo(
        await api.explainMedicine({
          query: query.trim() || 'medicine label',
          imageBase64: asset.base64!,
          imageMimeType: asset.mimeType ?? 'image/jpeg',
        }),
      );
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.panel}>
      <Card>
        <Heading>Medicine information</Heading>
        <Field label="Medicine name">
          <Input placeholder="e.g. Paracetamol" value={query} onChangeText={setQuery} />
        </Field>
        <View style={styles.actionRow}>
          <Button title="Look up" loading={busy} onPress={() => void search()} style={styles.flex} />
          <Button title="Scan label" variant="secondary" onPress={() => void shoot()} style={styles.flex} />
        </View>
        {error ? <Text style={styles.error}>{error}</Text> : null}
      </Card>

      {info ? (
        <Card>
          <View style={styles.rowBetween}>
            <Heading>{info.genericName ?? info.query}</Heading>
            <Badge label={info.uncertain ? 'Unverified' : `${Math.round(info.confidence * 100)}%`} tone={info.uncertain ? 'warning' : 'success'} />
          </View>
          {info.brandNames.length > 0 ? (
            <Text style={styles.helper}>Also sold as: {info.brandNames.join(', ')}</Text>
          ) : null}
          <InfoRow label="Common use" value={info.commonUse} />
          <InfoList label="Common side effects" items={info.commonSideEffects} />
          <InfoList label="Precautions" items={info.precautions} />
          <InfoList label="Interactions" items={info.interactions} />
          <InfoRow label="Storage" value={info.storage} />
          <Text style={styles.disclaimer}>
            Source: {info.source}. This is general information, not a prescription. Always follow
            your doctor's advice.
          </Text>
        </Card>
      ) : null}
    </ScrollView>
  );
}

function InfoRow({ label, value }: { label: string; value: string | null }) {
  if (!value) return null;
  return (
    <View style={styles.infoBlock}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

function InfoList({ label, items }: { label: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <View style={styles.infoBlock}>
      <Text style={styles.infoLabel}>{label}</Text>
      {items.map((item, i) => (
        <Text key={i} style={styles.infoValue}>
          • {item}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  messages: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xl },
  bubbleRow: { flexDirection: 'row' },
  bubbleRowUser: { justifyContent: 'flex-end' },
  bubbleRowAi: { justifyContent: 'flex-start' },
  bubble: { maxWidth: '86%', borderRadius: radius.lg, padding: spacing.lg, gap: spacing.sm },
  bubbleUser: { backgroundColor: colors.primary, borderBottomRightRadius: radius.sm },
  bubbleAi: { backgroundColor: colors.white, borderBottomLeftRadius: radius.sm },
  bubbleText: { fontSize: 14, color: colors.navy, lineHeight: 20 },
  bubbleTextUser: { color: colors.navy, fontWeight: '500' },
  safety: { gap: spacing.xs, marginTop: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.grey, paddingTop: spacing.sm },
  warning: { fontSize: 12, color: '#9A6400' },
  disclaimer: { fontSize: 11, color: colors.greyMuted, lineHeight: 16 },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    padding: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.grey,
    backgroundColor: colors.white,
  },
  composerInput: { flex: 1, maxHeight: 120 },
  orbWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
    backgroundColor: colors.greySoft,
  },
  orbHalo: {
    position: 'absolute',
    width: 104,
    height: 104,
    borderRadius: 52,
    backgroundColor: colors.primary,
  },
  orb: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: colors.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  orbInner: {
    position: 'absolute',
    top: 5,
    left: 5,
    right: 5,
    bottom: 5,
    borderRadius: 39,
    backgroundColor: colors.primary,
  },
  orbGloss: {
    position: 'absolute',
    top: 14,
    left: 16,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.35)',
  },
  suggestWrap: { gap: spacing.sm },
  suggestTitle: { fontSize: 12, fontWeight: '700', color: colors.greyMuted, textTransform: 'uppercase' },
  suggestChips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  suggestChip: {
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.grey,
    backgroundColor: colors.white,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  suggestChipPressed: { opacity: 0.8 },
  suggestChipDisabled: { opacity: 0.5 },
  suggestChipLabel: { fontSize: 13, fontWeight: '600', color: colors.primaryDark },
  panel: { padding: spacing.lg, paddingBottom: 130, gap: spacing.lg },
  helper: { fontSize: 12, color: colors.greyMuted, lineHeight: 18 },
  error: { color: colors.danger, fontSize: 13, fontWeight: '500', marginTop: spacing.sm },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  actionRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  medicineRow: {
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.greySoft,
    gap: spacing.xs,
  },
  medicineName: { fontSize: 14, fontWeight: '700', color: colors.navy },
  medicineMeta: { fontSize: 12, color: colors.greyMuted },
  infoBlock: { marginTop: spacing.md, gap: spacing.xs },
  infoLabel: { fontSize: 12, fontWeight: '700', color: colors.navy, textTransform: 'uppercase' },
  infoValue: { fontSize: 13, color: colors.navy, lineHeight: 19 },
});
