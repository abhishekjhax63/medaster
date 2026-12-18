import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Link, router } from 'expo-router';
import { registerSchema } from '@medaster/validation';
import { Button, Divider, Field, Input } from '@/components/ui';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { brand, colors, radius, shadow, spacing } from '@/lib/theme';

const ROLES = [
  { value: 'PATIENT', label: 'Patient' },
  { value: 'DONOR', label: 'Blood donor' },
] as const;

export default function RegisterScreen() {
  const { register } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<(typeof ROLES)[number]['value']>('PATIENT');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setError(null);
    const parsed = registerSchema.safeParse({
      fullName,
      email: email.trim() || undefined,
      phone: phone.trim() || undefined,
      password: password || undefined,
      role,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Please check your details.');
      return;
    }
    setBusy(true);
    try {
      await register(parsed.data);
      router.replace('/(tabs)');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Create your MEDASTER account</Text>
          <Text style={styles.cardSubtitle}>
            One account for emergency SOS, BloodBank, MEDASTER AI and hospital beds.
          </Text>

          <Field label="Full name">
            <Input placeholder="Your full name" value={fullName} onChangeText={setFullName} />
          </Field>

          <Field label="Email" hint="Use either an email or a phone number.">
            <Input
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              placeholder="you@example.com"
              value={email}
              onChangeText={setEmail}
            />
          </Field>

          <Field label="Phone">
            <Input
              keyboardType="phone-pad"
              placeholder="+91…"
              value={phone}
              onChangeText={setPhone}
            />
          </Field>

          <Field label="Password" hint="At least 8 characters.">
            <Input secureTextEntry placeholder="Create a password" value={password} onChangeText={setPassword} />
          </Field>

          <Field label="I am a">
            <View style={styles.roleGrid}>
              {ROLES.map((r) => (
                <Pressable
                  key={r.value}
                  onPress={() => setRole(r.value)}
                  style={[styles.roleChip, role === r.value && styles.roleChipActive]}
                >
                  <Text style={[styles.roleLabel, role === r.value && styles.roleLabelActive]}>
                    {r.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </Field>

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <Button title="Create account" loading={busy} onPress={submit} size="lg" />

          <Divider />
          <Text style={styles.footerText}>
            Already have an account?{' '}
            <Link href="/(auth)/login" style={styles.link}>
              Sign in
            </Link>
          </Text>
        </View>
        <Text style={styles.brandFooter}>{brand.name} · {brand.tagline}</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.navy },
  container: { flexGrow: 1, justifyContent: 'center', padding: spacing.xl, gap: spacing.lg },
  card: {
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    padding: spacing.xl,
    gap: spacing.sm,
    ...shadow.lifted,
  },
  cardTitle: { fontSize: 22, fontWeight: '800', color: colors.navy },
  cardSubtitle: { fontSize: 13, color: colors.greyMuted, marginBottom: spacing.md, lineHeight: 19 },
  roleGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  roleChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.grey,
  },
  roleChipActive: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  roleLabel: { fontSize: 13, fontWeight: '600', color: colors.greyMuted },
  roleLabelActive: { color: colors.primaryDark },
  error: { color: colors.danger, fontSize: 13, fontWeight: '500', marginTop: spacing.sm },
  footerText: { fontSize: 13, color: colors.greyMuted, textAlign: 'center' },
  link: { color: colors.primaryDark, fontWeight: '700' },
  brandFooter: { fontSize: 11, color: 'rgba(255,255,255,0.5)', textAlign: 'center' },
});
