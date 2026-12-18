import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Link, router } from 'expo-router';
import { loginSchema } from '@medaster/validation';
import { Button, Divider, Field, Input } from '@/components/ui';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { brand, colors, radius, shadow, spacing } from '@/lib/theme';

export default function LoginScreen() {
  const { login, requestOtp, verifyOtp } = useAuth();
  const [mode, setMode] = useState<'password' | 'otp'>('password');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [devCode, setDevCode] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submitPassword = async () => {
    setError(null);
    const parsed = loginSchema.safeParse({ identifier, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Please check your details.');
      return;
    }
    setBusy(true);
    try {
      await login(parsed.data);
      router.replace('/(tabs)');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const sendOtp = async () => {
    setError(null);
    if (identifier.trim().length < 3) {
      setError('Enter your email or phone number first.');
      return;
    }
    setBusy(true);
    try {
      const res = await requestOtp(identifier.trim(), 'LOGIN');
      setOtpSent(true);
      setDevCode(res.devCode);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const submitOtp = async () => {
    setError(null);
    if (!/^\d{4,8}$/.test(code.trim())) {
      setError('Enter the verification code.');
      return;
    }
    setBusy(true);
    try {
      await verifyOtp(identifier.trim(), code.trim(), 'LOGIN');
      router.replace('/(tabs)');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.brandBlock}>
          <View style={styles.mark}>
            <Text style={styles.markText}>M</Text>
          </View>
          <Text style={styles.brandName}>{brand.name}</Text>
          <Text style={styles.brandTagline}>{brand.tagline}</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Welcome back</Text>
          <Text style={styles.cardSubtitle}>Sign in to your MEDASTER account.</Text>

          <View style={styles.modeRow}>
            {(['password', 'otp'] as const).map((m) => (
              <Pressable
                key={m}
                onPress={() => {
                  setMode(m);
                  setError(null);
                }}
                style={[styles.modeChip, mode === m && styles.modeChipActive]}
              >
                <Text style={[styles.modeLabel, mode === m && styles.modeLabelActive]}>
                  {m === 'password' ? 'Password' : 'OTP'}
                </Text>
              </Pressable>
            ))}
          </View>

          <Field label="Email or phone">
            <Input
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              placeholder="you@example.com or +91…"
              value={identifier}
              onChangeText={setIdentifier}
            />
          </Field>

          {mode === 'password' ? (
            <Field label="Password">
              <Input secureTextEntry placeholder="Your password" value={password} onChangeText={setPassword} />
            </Field>
          ) : otpSent ? (
            <Field label="Verification code" hint={devCode ? `Demo code: ${devCode}` : 'Check your messages.'}>
              <Input
                keyboardType="number-pad"
                placeholder="6-digit code"
                value={code}
                onChangeText={setCode}
              />
            </Field>
          ) : null}

          {error ? <Text style={styles.error}>{error}</Text> : null}

          {mode === 'password' ? (
            <Button title="Sign in" loading={busy} onPress={submitPassword} size="lg" />
          ) : otpSent ? (
            <Button title="Verify and continue" loading={busy} onPress={submitOtp} size="lg" />
          ) : (
            <Button title="Send verification code" loading={busy} onPress={sendOtp} size="lg" />
          )}

          <Divider />
          <Text style={styles.footerText}>
            New to MEDASTER?{' '}
            <Link href="/(auth)/register" style={styles.link}>
              Create an account
            </Link>
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.navy },
  container: { flexGrow: 1, justifyContent: 'center', padding: spacing.xl, gap: spacing.xl },
  brandBlock: { alignItems: 'center', gap: spacing.sm },
  mark: {
    width: 64,
    height: 64,
    borderRadius: radius.lg,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markText: { fontSize: 30, fontWeight: '800', color: colors.navy },
  brandName: { fontSize: 30, fontWeight: '800', color: colors.white, letterSpacing: 2 },
  brandTagline: { fontSize: 13, color: 'rgba(255,255,255,0.65)', textAlign: 'center' },
  card: {
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    padding: spacing.xl,
    gap: spacing.sm,
    ...shadow.lifted,
  },
  cardTitle: { fontSize: 22, fontWeight: '800', color: colors.navy },
  cardSubtitle: { fontSize: 14, color: colors.greyMuted, marginBottom: spacing.md },
  modeRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md },
  modeChip: {
    flex: 1,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.grey,
    alignItems: 'center',
  },
  modeChipActive: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  modeLabel: { fontSize: 14, fontWeight: '600', color: colors.greyMuted },
  modeLabelActive: { color: colors.primaryDark },
  error: { color: colors.danger, fontSize: 13, fontWeight: '500', marginTop: spacing.sm },
  footerText: { fontSize: 13, color: colors.greyMuted, textAlign: 'center' },
  link: { color: colors.primaryDark, fontWeight: '700' },
});
