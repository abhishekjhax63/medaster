import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { ALERT_LANGUAGES, SENSOR_SENSITIVITY_LEVELS, type SensorSensitivity } from '@medaster/shared-types';
import { saveEmergencyProfileSchema } from '@medaster/validation';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useGeolocation } from '@/lib/geo';
import { SIREN_OPTIONS } from '@/lib/siren';
import { colors, radius, spacing } from '@/lib/theme';
import { Badge, Button, Card, Chip, Field, Heading, Input, Muted, Screen } from '@/components/ui';

const LANGUAGE_LABELS: Record<string, string> = {
  en: 'English',
  hi: 'हिन्दी',
  mr: 'मराठी',
  ta: 'தமிழ்',
  te: 'తెలుగు',
  bn: 'বাংলা',
  kn: 'ಕನ್ನಡ',
};

interface ContactDraft {
  name: string;
  phone: string;
  relationship: string;
}

export default function EmergencySetupScreen() {
  const router = useRouter();
  const { profile, user } = useAuth();
  const geo = useGeolocation();

  const [fullName, setFullName] = useState(profile?.fullName ?? '');
  const [mobileNumber, setMobileNumber] = useState(user?.phone ?? '');
  const [alertLanguage, setAlertLanguage] = useState<string>('en');
  const [alertMessage, setAlertMessage] = useState(
    'EMERGENCY: I may be in danger. Please contact me immediately and check my location.',
  );
  const [sirenId, setSirenId] = useState('classic');
  const [sensitivity, setSensitivity] = useState<SensorSensitivity>('MEDIUM');
  const [testModeEnabled, setTestModeEnabled] = useState(true);
  const [locationGranted, setLocationGranted] = useState(false);
  const [contacts, setContacts] = useState<ContactDraft[]>([{ name: '', phone: '', relationship: '' }]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const grantLocation = async () => {
    const coords = await geo.request();
    setLocationGranted(Boolean(coords));
  };

  const updateContact = (index: number, patch: Partial<ContactDraft>) => {
    setContacts((prev) => prev.map((c, i) => (i === index ? { ...c, ...patch } : c)));
  };

  const addContact = () => {
    if (contacts.length >= 5) return;
    setContacts((prev) => [...prev, { name: '', phone: '', relationship: '' }]);
  };

  const removeContact = (index: number) => {
    setContacts((prev) => prev.filter((_, i) => i !== index));
  };

  const save = async () => {
    setError(null);
    setSaved(false);

    const cleanedContacts = contacts
      .filter((c) => c.name.trim() && c.phone.trim())
      .map((c, i) => ({
        name: c.name.trim(),
        phone: c.phone.trim(),
        relationship: c.relationship.trim() || undefined,
        priority: i + 1,
      }));

    const parsed = saveEmergencyProfileSchema.safeParse({
      fullName,
      mobileNumber,
      alertLanguage,
      alertMessage,
      sirenId,
      sensitivity,
      locationPermissionGranted: locationGranted,
      testModeEnabled,
      contacts: cleanedContacts,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Please complete all required fields.');
      return;
    }

    setBusy(true);
    try {
      await api.saveEmergencyProfile({ ...parsed.data, mobileNumber } as never);
      setSaved(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const ready =
    Boolean(fullName.trim()) &&
    Boolean(mobileNumber.trim()) &&
    locationGranted &&
    contacts.some((c) => c.name.trim() && c.phone.trim());

  return (
    <Screen>
      <View style={styles.topRow}>
        <Pressable onPress={() => router.back()} style={styles.back}>
          <Ionicons name="chevron-back" size={20} color={colors.primaryDark} />
          <Text style={styles.backText}>Back</Text>
        </Pressable>
        <Heading>Emergency setup</Heading>
      </View>
      <Muted>
        SOS cannot be armed until every required step is complete. You can change any of this later.
      </Muted>

      <Card>
        <Heading>1 · Your details</Heading>
        <Field label="Full name">
          <Input value={fullName} onChangeText={setFullName} placeholder="Your full name" />
        </Field>
        <Field label="Mobile number">
          <Input
            keyboardType="phone-pad"
            value={mobileNumber}
            onChangeText={setMobileNumber}
            placeholder="+91…"
          />
        </Field>
      </Card>

      <Card>
        <Heading>2 · Location permission</Heading>
        <Muted>
          Required so MEDASTER can share your last known location when you trigger an alert.
        </Muted>
        {locationGranted && geo.coords ? (
          <Badge label={`Location granted · ${geo.coords.lat.toFixed(3)}, ${geo.coords.lng.toFixed(3)}`} tone="success" />
        ) : (
          <Button title="Grant location access" variant="secondary" onPress={() => void grantLocation()} />
        )}
        {geo.error ? <Text style={styles.error}>{geo.error}</Text> : null}
      </Card>

      <Card>
        <Heading>3 · Emergency contacts</Heading>
        <Muted>Add up to five contacts, most important first. Alert order follows the list.</Muted>
        {contacts.map((contact, index) => (
          <View key={index} style={styles.contactBlock}>
            <View style={styles.contactHeader}>
              <Text style={styles.contactIndex}>Contact {index + 1}</Text>
              {contacts.length > 1 ? (
                <Pressable onPress={() => removeContact(index)}>
                  <Text style={styles.remove}>Remove</Text>
                </Pressable>
              ) : null}
            </View>
            <Input
              placeholder="Contact name"
              value={contact.name}
              onChangeText={(t) => updateContact(index, { name: t })}
            />
            <Input
              placeholder="Phone number"
              keyboardType="phone-pad"
              value={contact.phone}
              onChangeText={(t) => updateContact(index, { phone: t })}
            />
            <Input
              placeholder="Relationship (optional)"
              value={contact.relationship}
              onChangeText={(t) => updateContact(index, { relationship: t })}
            />
          </View>
        ))}
        {contacts.length < 5 ? (
          <Button title="Add another contact" variant="ghost" onPress={addContact} />
        ) : null}
      </Card>

      <Card>
        <Heading>4 · Alert preferences</Heading>
        <Text style={styles.label}>Preferred language</Text>
        <View style={styles.chipWrap}>
          {ALERT_LANGUAGES.map((l) => (
            <Chip
              key={l}
              label={LANGUAGE_LABELS[l] ?? l}
              active={alertLanguage === l}
              onPress={() => setAlertLanguage(l)}
            />
          ))}
        </View>

        <Field label="Emergency alert message">
          <Input value={alertMessage} onChangeText={setAlertMessage} multiline />
        </Field>

        <Text style={styles.label}>Siren sound</Text>
        <View style={styles.chipWrap}>
          {SIREN_OPTIONS.map((s) => (
            <Chip key={s.id} label={s.label} active={sirenId === s.id} onPress={() => setSirenId(s.id)} />
          ))}
        </View>
        <Muted>{SIREN_OPTIONS.find((s) => s.id === sirenId)?.description}</Muted>

        <Text style={styles.label}>Sensor sensitivity</Text>
        <View style={styles.chipWrap}>
          {SENSOR_SENSITIVITY_LEVELS.map((s) => (
            <Chip key={s} label={s} active={sensitivity === s} onPress={() => setSensitivity(s)} />
          ))}
        </View>
        <Muted>
          Higher sensitivity detects a hard knock sooner, but can also react to rough handling.
        </Muted>
      </Card>

      <Card>
        <Heading>5 · Test mode</Heading>
        <Pressable style={styles.toggleRow} onPress={() => setTestModeEnabled((v) => !v)}>
          <View style={[styles.checkbox, testModeEnabled && styles.checkboxActive]}>
            {testModeEnabled ? <Ionicons name="checkmark" size={14} color={colors.white} /> : null}
          </View>
          <Text style={styles.toggleText}>
            Keep test mode on so testing never sends real alerts to my contacts.
          </Text>
        </Pressable>
      </Card>

      {error ? <Text style={styles.error}>{error}</Text> : null}
      {saved ? <Text style={styles.success}>Emergency setup saved and SOS is armed.</Text> : null}

      <Button title="Save and arm SOS" size="lg" loading={busy} disabled={!ready} onPress={() => void save()} />
      {!ready ? <Muted>Complete your details, location and at least one contact to continue.</Muted> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  topRow: { gap: spacing.sm },
  back: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  backText: { fontSize: 14, fontWeight: '600', color: colors.primaryDark },
  label: { fontSize: 13, fontWeight: '600', color: colors.navy, marginTop: spacing.md },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xs },
  contactBlock: {
    gap: spacing.sm,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.greySoft,
  },
  contactHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  contactIndex: { fontSize: 13, fontWeight: '700', color: colors.navy },
  remove: { fontSize: 13, fontWeight: '600', color: colors.danger },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.sm },
  toggleText: { flex: 1, fontSize: 13, color: colors.navy, lineHeight: 18 },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.grey,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  error: { color: colors.danger, fontSize: 13, fontWeight: '500' },
  success: { color: colors.primaryDark, fontSize: 13, fontWeight: '600' },
});
