import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { ALERT_LANGUAGES, GENDERS, type AlertLanguage, type Gender } from '@medaster/shared-types';
import { updateProfileSchema } from '@medaster/validation';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useGeolocation } from '@/lib/geo';
import { initials } from '@/lib/format';
import { colors, radius, spacing } from '@/lib/theme';
import { Badge, Button, Card, Chip, Field, Heading, Input, Muted, Screen } from '@/components/ui';
import { MapView } from '@/components/MapView';

const GENDER_LABELS: Record<Gender, string> = {
  MALE: 'Male',
  FEMALE: 'Female',
  OTHER: 'Other',
  UNDISCLOSED: 'Prefer not to say',
};

const LANGUAGE_LABELS: Record<string, string> = {
  en: 'English',
  hi: 'हिन्दी',
  mr: 'मराठी',
  ta: 'தமிழ்',
  te: 'తెలుగు',
  bn: 'বাংলা',
  kn: 'ಕನ್ನಡ',
};

const ROLE_LABELS: Record<string, string> = {
  PATIENT: 'Patient',
  DONOR: 'Blood donor',
  HOSPITAL_ADMIN: 'Hospital administrator',
  HOSPITAL_STAFF: 'Hospital staff',
  BLOOD_BANK_ADMIN: 'Blood bank administrator',
  PLATFORM_ADMIN: 'Platform administrator',
};

export default function ProfileScreen() {
  const router = useRouter();
  const { user, profile, refresh, logout } = useAuth();
  const geo = useGeolocation();

  const [fullName, setFullName] = useState(profile?.fullName ?? '');
  const [gender, setGender] = useState<Gender>((profile?.gender as Gender) ?? 'UNDISCLOSED');
  const [language, setLanguage] = useState<AlertLanguage>(profile?.preferredLanguage ?? 'en');
  const [address, setAddress] = useState(profile?.address?.formatted ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const save = async () => {
    setError(null);
    setSaved(false);
    const parsed = updateProfileSchema.safeParse({
      fullName: fullName.trim() || undefined,
      gender,
      preferredLanguage: language,
      address: address.trim() || undefined,
      location: geo.coords ?? undefined,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Please check your details.');
      return;
    }
    setBusy(true);
    try {
      await api.updateProfile(parsed.data);
      await refresh();
      setSaved(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const displayName = profile?.fullName || user?.email || user?.phone || 'MEDASTER user';
  const role = user?.role ?? 'PATIENT';

  return (
    <Screen contentStyle={styles.content}>
      <Card style={styles.headerCard}>
        <View style={styles.headerRow}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials(displayName)}</Text>
          </View>
          <View style={styles.flex}>
            <Text style={styles.name}>{displayName}</Text>
            <Text style={styles.sub}>{user?.email ?? user?.phone ?? '—'}</Text>
          </View>
          <Badge label={ROLE_LABELS[role] ?? role} tone="info" />
        </View>
        <View style={styles.statusRow}>
          <Badge label={user?.isActive ? 'Account active' : 'Inactive'} tone={user?.isActive ? 'success' : 'warning'} />
          <Badge label={user?.isPhoneVerified || user?.isEmailVerified ? 'Contact verified' : 'Unverified'} tone={user?.isPhoneVerified || user?.isEmailVerified ? 'success' : 'neutral'} />
        </View>
      </Card>

      <Card>
        <Heading>Your details</Heading>
        <Field label="Full name">
          <Input value={fullName} onChangeText={setFullName} placeholder="Your full name" />
        </Field>

        <Text style={styles.label}>Gender</Text>
        <View style={styles.chipWrap}>
          {GENDERS.map((g) => (
            <Chip key={g} label={GENDER_LABELS[g]} active={gender === g} onPress={() => setGender(g)} />
          ))}
        </View>

        <Text style={styles.label}>Preferred language</Text>
        <View style={styles.chipWrap}>
          {ALERT_LANGUAGES.map((l) => (
            <Chip key={l} label={LANGUAGE_LABELS[l] ?? l} active={language === l} onPress={() => setLanguage(l)} />
          ))}
        </View>

        <Field label="Address (optional)">
          <Input value={address} onChangeText={setAddress} placeholder="Your address" multiline />
        </Field>

        <Field
          label="Saved location"
          hint={geo.coords ? 'Your current location will be saved.' : 'Enable location to save your area.'}
        >
          {geo.coords ? (
            <Text style={styles.coords}>
              {geo.coords.lat.toFixed(4)}, {geo.coords.lng.toFixed(4)}
            </Text>
          ) : (
            <Button title="Use current location" variant="secondary" onPress={() => void geo.request()} />
          )}
        </Field>

        {error ? <Text style={styles.error}>{error}</Text> : null}
        {saved ? <Text style={styles.success}>Profile updated.</Text> : null}
        <Button title="Save changes" loading={busy} onPress={() => void save()} />
      </Card>

      {geo.coords ? <MapView lat={geo.coords.lat} lng={geo.coords.lng} label="Your location" /> : null}

      <Card>
        <Heading>More</Heading>
        <MenuItem icon="notifications-outline" label="Notifications" onPress={() => router.push('/notifications')} />
        <MenuItem icon="shield-checkmark-outline" label="Emergency settings" onPress={() => router.push('/emergency/setup')} />
        <MenuItem icon="time-outline" label="Emergency history" onPress={() => router.push('/emergency/history')} />
        {role === 'PLATFORM_ADMIN' ? (
          <MenuItem icon="settings-outline" label="Admin dashboard" onPress={() => router.push('/admin')} />
        ) : null}
      </Card>

      <Muted>
        MEDASTER is not a substitute for emergency services. In a life-threatening situation always call
        your local emergency number (112 / 108 / 911).
      </Muted>

      <Button
        title="Sign out"
        variant="secondary"
        onPress={() => {
          void logout();
          router.replace('/(auth)/login');
        }}
      />
    </Screen>
  );
}

function MenuItem({
  icon,
  label,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable style={styles.menuItem} onPress={onPress}>
      <Ionicons name={icon} size={20} color={colors.navy} />
      <Text style={styles.menuLabel}>{label}</Text>
      <Ionicons name="chevron-forward" size={18} color={colors.greyMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 130 },
  flex: { flex: 1 },
  headerCard: { gap: spacing.md },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: radius.pill,
    backgroundColor: colors.navy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 18, fontWeight: '800', color: colors.primary },
  name: { fontSize: 18, fontWeight: '800', color: colors.navy },
  sub: { fontSize: 12, color: colors.greyMuted },
  statusRow: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  label: { fontSize: 13, fontWeight: '600', color: colors.navy, marginTop: spacing.sm },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xs },
  coords: { fontSize: 13, color: colors.navy, fontWeight: '600' },
  error: { color: colors.danger, fontSize: 13, fontWeight: '500', marginTop: spacing.sm },
  success: { color: colors.primaryDark, fontSize: 13, fontWeight: '600', marginTop: spacing.sm },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.greySoft,
  },
  menuLabel: { flex: 1, fontSize: 14, fontWeight: '600', color: colors.navy },
});
