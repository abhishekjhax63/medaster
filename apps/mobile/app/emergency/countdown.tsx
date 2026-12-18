import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import type { EmergencyTriggerResult } from '@medaster/shared-types';
import { api, errorMessage } from '@/lib/api';
import { useGeolocation } from '@/lib/geo';
import { SirenController } from '@/lib/siren';
import { colors, EMERGENCY_DISCLAIMER, radius, spacing } from '@/lib/theme';
import { useAsync } from '@/lib/useAsync';

const COUNTDOWN_SECONDS = 30;

export default function EmergencyCountdownScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ mode?: string }>();
  const mode = params.mode === 'SHAKE_DETECTED' ? 'SHAKE_DETECTED' : params.mode === 'TEST' ? 'TEST' : 'MANUAL_SOS';
  const isTest = mode === 'TEST';
  const geo = useGeolocation();
  const emergencyProfile = useAsync(() => api.getEmergencyProfile(), []);
  const sirenId = emergencyProfile.data?.sirenId ?? 'classic';
  const [seconds, setSeconds] = useState(COUNTDOWN_SECONDS);
  const [phase, setPhase] = useState<'countdown' | 'sending' | 'complete' | 'error' | 'cancelled'>('countdown');
  const [result, setResult] = useState<EmergencyTriggerResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const locationRef = useRef(geo.coords);
  const accuracyRef = useRef(geo.accuracyMeters);
  const sirenRef = useRef<SirenController | null>(null);
  const deadlineRef = useRef(Date.now() + COUNTDOWN_SECONDS * 1000);
  const triggeredRef = useRef(false);
  const lastBlipRef = useRef(COUNTDOWN_SECONDS);

  useEffect(() => {
    locationRef.current = geo.coords;
    accuracyRef.current = geo.accuracyMeters;
  }, [geo.coords, geo.accuracyMeters]);

  useEffect(() => {
    void geo.request().then((coords) => {
      if (coords) locationRef.current = coords;
    });
  }, [geo.request]);

  useEffect(() => {
    const siren = new SirenController();
    sirenRef.current = siren;
    void siren.start(sirenId).then(setAudioPlaying);
    return () => {
      void siren.stop();
      sirenRef.current = null;
    };
  }, [sirenId]);

  const dispatch = useCallback(async () => {
    if (triggeredRef.current) return;
    triggeredRef.current = true;
    setPhase('sending');
    setError(null);

    try {
      let location = locationRef.current;
      if (!location) {
        location = await geo.request();
        if (location) locationRef.current = location;
      }

      let resolvedAddress: string | undefined;
      if (location) {
        try {
          const address = await api.reverseGeocode(location);
          resolvedAddress = address.formatted;
        } catch {
          resolvedAddress = undefined;
        }
      }

      const response = await api.triggerEmergency({
        triggerType: mode,
        location: location ?? undefined,
        locationAccuracyMeters: accuracyRef.current ?? undefined,
        resolvedAddress,
        sensorMeta: { source: mode === 'SHAKE_DETECTED' ? 'mobile_accelerometer' : 'mobile_countdown' },
      });
      setResult(response);
      setPhase('complete');
      await sirenRef.current?.stop();
    } catch (err) {
      setError(errorMessage(err));
      setPhase('error');
      await sirenRef.current?.stop();
    }
  }, [geo.request, mode]);

  useEffect(() => {
    if (phase !== 'countdown') return;
    const timer = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((deadlineRef.current - Date.now()) / 1000));
      setSeconds(remaining);
      if (remaining > 0 && remaining <= 5 && lastBlipRef.current !== remaining) {
        lastBlipRef.current = remaining;
        void sirenRef.current?.blip();
      }
      if (remaining === 0) {
        clearInterval(timer);
        void dispatch();
      }
    }, 150);
    return () => clearInterval(timer);
  }, [dispatch, phase]);

  const stopCountdown = () => {
    Alert.alert(
      "Stop this alert?",
      "Only confirm if you are safe. No contacts have been notified during the countdown.",
      [
        { text: 'Keep countdown', style: 'cancel' },
        {
          text: "I'm safe",
          style: 'destructive',
          onPress: () => {
            setPhase('cancelled');
            void sirenRef.current?.stop();
          },
        },
      ],
      { cancelable: true },
    );
  };

  const close = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/emergency');
  };

  const notificationSummary = result?.event.notifications.reduce<Record<string, number>>((acc, item) => {
    acc[item.status] = (acc[item.status] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.content}>
        <View style={styles.top}>
          <View style={styles.brandMark}>
            <Ionicons name="shield-checkmark" size={20} color={colors.white} />
          </View>
          <Text style={styles.brand}>MEDASTER SOS</Text>
          {isTest ? <Text style={styles.testBadge}>TEST</Text> : null}
        </View>

        {phase === 'countdown' ? (
          <>
            <View style={styles.alertHeader}>
              <Text style={styles.kicker}>{mode === 'SHAKE_DETECTED' ? 'MOTION DETECTED' : isTest ? 'SAFE TEST' : 'EMERGENCY ALERT'}</Text>
              <Text style={styles.title}>{isTest ? 'Test alert starts in' : 'Sending alert in'}</Text>
              <Text style={styles.description}>
                {isTest
                  ? 'This test is marked as simulated. It will not send a real SMS.'
                  : 'MEDASTER is preparing your emergency alert and current location.'}
              </Text>
            </View>

            <View style={styles.timerRing} accessibilityLiveRegion="assertive">
              <View style={styles.timerInner}>
                <Text style={styles.seconds}>{String(seconds).padStart(2, '0')}</Text>
                <Text style={styles.secondsLabel}>SECONDS</Text>
              </View>
            </View>

            <View style={styles.statusRow}>
              <Ionicons name="location" size={17} color={colors.primary} />
              <Text style={styles.statusText}>
                {geo.loading ? 'Getting your location…' : geo.coords ? 'Location ready to share' : 'Location unavailable; alert can still continue'}
              </Text>
            </View>
            <View style={styles.statusRow}>
              <Ionicons name={audioPlaying ? 'volume-high' : 'phone-portrait'} size={17} color={colors.primary} />
              <Text style={styles.statusText}>
                {audioPlaying ? 'Siren audio is playing' : 'Vibration alert active; siren audio could not start'}
              </Text>
            </View>

            <Pressable accessibilityRole="button" onPress={stopCountdown} style={styles.stopButton}>
              <Ionicons name="hand-left-outline" size={21} color={colors.white} />
              <Text style={styles.stopText}>STOP · I'M SAFE</Text>
            </Pressable>
            <Text style={styles.helper}>You will be asked to confirm before the countdown stops.</Text>
          </>
        ) : null}

        {phase === 'sending' ? (
          <View style={styles.resultPanel}>
            <Ionicons name="navigate-circle-outline" size={54} color={colors.primary} />
            <Text style={styles.resultTitle}>Preparing your alert</Text>
            <Text style={styles.resultCopy}>Capturing location and contacting the MEDASTER service…</Text>
          </View>
        ) : null}

        {phase === 'complete' && result ? (
          <View style={styles.resultPanel}>
            <View style={[styles.resultIcon, result.demoMode ? styles.testIcon : null]}>
              <Ionicons name={result.demoMode ? 'flask-outline' : 'checkmark'} size={30} color={colors.white} />
            </View>
            <Text style={styles.resultTitle}>{result.demoMode ? 'Simulation recorded' : 'Alert accepted'}</Text>
            <Text style={styles.resultCopy}>
              {result.demoMode
                ? 'No real messages were sent. This event is marked as a simulation.'
                : result.dispatchStarted
                  ? 'The service accepted your alert. Message delivery is still pending provider confirmation.'
                  : 'Your event was recorded, but a new dispatch was not started.'}
            </Text>
            <View style={styles.resultFacts}>
              <Text style={styles.fact}>Status: {result.event.status.replace(/_/g, ' ')}</Text>
              <Text style={styles.fact}>Contacts targeted: {result.contactsTargeted}</Text>
              {notificationSummary
                ? Object.entries(notificationSummary).map(([status, count]) => (
                    <Text key={status} style={styles.fact}>
                      {status.replace(/_/g, ' ')}: {count}
                    </Text>
                  ))
                : null}
              {result.event.resolvedAddress ? <Text style={styles.fact}>Location: {result.event.resolvedAddress}</Text> : null}
            </View>
            <Pressable accessibilityRole="button" onPress={close} style={styles.doneButton}>
              <Text style={styles.doneText}>Done</Text>
            </Pressable>
          </View>
        ) : null}

        {phase === 'error' ? (
          <View style={styles.resultPanel}>
            <View style={[styles.resultIcon, styles.errorIcon]}>
              <Ionicons name="alert" size={30} color={colors.white} />
            </View>
            <Text style={styles.resultTitle}>Alert could not be confirmed</Text>
            <Text style={styles.resultCopy}>{error ?? 'The MEDASTER service did not confirm receipt.'}</Text>
            <Text style={styles.disclaimer}>Check your connection and use your local emergency number if you need immediate help.</Text>
            <Pressable accessibilityRole="button" onPress={close} style={styles.doneButton}>
              <Text style={styles.doneText}>Close</Text>
            </Pressable>
          </View>
        ) : null}

        {phase === 'cancelled' ? (
          <View style={styles.resultPanel}>
            <View style={[styles.resultIcon, styles.safeIcon]}>
              <Ionicons name="checkmark" size={30} color={colors.white} />
            </View>
            <Text style={styles.resultTitle}>Countdown stopped</Text>
            <Text style={styles.resultCopy}>No emergency event was sent from this countdown.</Text>
            <Pressable accessibilityRole="button" onPress={close} style={styles.doneButton}>
              <Text style={styles.doneText}>Return to MEDASTER</Text>
            </Pressable>
          </View>
        ) : null}

        <Text style={styles.disclaimer}>{EMERGENCY_DISCLAIMER}</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0C1C24' },
  content: { flex: 1, paddingHorizontal: spacing.xl, paddingTop: spacing.md, paddingBottom: spacing.lg, justifyContent: 'space-between' },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  brandMark: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.danger },
  brand: { color: colors.white, fontSize: 15, fontWeight: '800', letterSpacing: 1.2 },
  testBadge: { marginLeft: 'auto', overflow: 'hidden', color: colors.accent, borderColor: colors.accent, borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 5, fontSize: 11, fontWeight: '800', letterSpacing: 0.8 },
  alertHeader: { alignItems: 'center', gap: spacing.sm, marginTop: spacing.xl },
  kicker: { color: '#FF9093', fontSize: 12, fontWeight: '800', letterSpacing: 2 },
  title: { color: colors.white, fontSize: 28, fontWeight: '800', textAlign: 'center' },
  description: { color: '#B5C3C9', fontSize: 14, lineHeight: 21, textAlign: 'center', maxWidth: 330 },
  timerRing: { alignSelf: 'center', width: 226, height: 226, borderRadius: 113, borderWidth: 8, borderColor: '#6A282E', alignItems: 'center', justifyContent: 'center', backgroundColor: '#182A31' },
  timerInner: { width: 190, height: 190, borderRadius: 95, backgroundColor: '#271C22', borderWidth: 2, borderColor: colors.danger, alignItems: 'center', justifyContent: 'center' },
  seconds: { color: colors.white, fontSize: 74, fontWeight: '800', lineHeight: 84, fontVariant: ['tabular-nums'] },
  secondsLabel: { color: '#FFB3B5', fontSize: 11, fontWeight: '800', letterSpacing: 2 },
  statusRow: { width: '100%', flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md },
  statusText: { color: '#D6E0E4', fontSize: 13, flex: 1 },
  stopButton: { minHeight: 62, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, borderRadius: radius.lg, backgroundColor: colors.danger },
  stopText: { color: colors.white, fontSize: 16, fontWeight: '900', letterSpacing: 0.4 },
  helper: { color: '#A6B6BD', fontSize: 12, textAlign: 'center', marginTop: -spacing.sm },
  resultPanel: { alignItems: 'center', gap: spacing.md, backgroundColor: '#142831', borderColor: '#29414B', borderWidth: 1, borderRadius: radius.xl, padding: spacing.xl },
  resultIcon: { width: 62, height: 62, borderRadius: 31, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primaryDark },
  testIcon: { backgroundColor: '#8A7A00' },
  errorIcon: { backgroundColor: colors.danger },
  safeIcon: { backgroundColor: colors.primaryDark },
  resultTitle: { color: colors.white, fontSize: 22, fontWeight: '800', textAlign: 'center' },
  resultCopy: { color: '#C5D1D6', fontSize: 14, lineHeight: 21, textAlign: 'center' },
  resultFacts: { alignSelf: 'stretch', gap: spacing.sm, borderTopWidth: 1, borderTopColor: '#29414B', paddingTop: spacing.md },
  fact: { color: '#E0E8EB', fontSize: 13, lineHeight: 19 },
  doneButton: { width: '100%', minHeight: 50, borderRadius: radius.md, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginTop: spacing.xs },
  doneText: { color: colors.navy, fontSize: 15, fontWeight: '800' },
  disclaimer: { color: '#95A7AE', textAlign: 'center', fontSize: 11, lineHeight: 16 },
});
