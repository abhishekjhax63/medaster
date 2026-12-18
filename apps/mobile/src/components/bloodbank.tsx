import { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  BLOOD_COMPONENTS,
  BLOOD_GROUPS,
  BLOOD_REQUEST_STATUSES,
  BLOOD_COMPONENT_LABELS,
  type BloodComponent,
  type BloodGroup,
  type BloodRequest,
  type BloodRequestStatus,
  type BloodSearchResultItem,
} from '@medaster/shared-types';
import { createBloodRequestSchema, registerDonorSchema } from '@medaster/validation';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useLocationSearch } from '@/lib/geo';
import { useAsync } from '@/lib/useAsync';
import { bloodGroupLabel, formatDistance, stockTone, timeAgo } from '@/lib/format';
import { colors, radius, spacing } from '@/lib/theme';
import { Badge, Button, Card, Chip, EmptyState, ErrorState, Field, Heading, Input, Loading } from './ui';
import { MapView } from './MapView';

const RADIUS_OPTIONS = [5, 10, 25, 50];

// ---------------------------------------------------------------------------
// Search
// ---------------------------------------------------------------------------

export function BloodSearchPanel({
  coords,
  onUseLocation,
}: {
  coords: { lat: number; lng: number } | null;
  onUseLocation: () => void;
}) {
  const [bloodGroup, setBloodGroup] = useState<BloodGroup>('O+');
  const [component, setComponent] = useState<BloodComponent | 'ANY'>('ANY');
  const [radiusKm, setRadiusKm] = useState(25);
  const [results, setResults] = useState<BloodSearchResultItem[] | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const city = useLocationSearch();
  const [searchText, setSearchText] = useState('');

  const runSearch = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.searchBlood({
        bloodGroup,
        component: component === 'ANY' ? undefined : component,
        radiusKm,
        location: coords ?? undefined,
        city: !coords && searchText.trim() ? searchText.trim() : undefined,
      });
      setResults(res.items);
      setNotice(res.notice);
    } catch (err) {
      setError(errorMessage(err));
      setResults(null);
    } finally {
      setLoading(false);
    }
  };

  const pickCity = (name: string) => {
    setSearchText(name);
    city.setQuery('');
  };

  return (
    <View style={styles.stack}>
      <Card>
        <Heading>Find blood availability</Heading>
        <Text style={styles.helper}>
          Real inventory only — results are marked when demo data or when a facility has not
          reported fresh stock.
        </Text>

        <Text style={styles.label}>Blood group</Text>
        <View style={styles.chipWrap}>
          {BLOOD_GROUPS.map((g) => (
            <Chip
              key={g}
              label={bloodGroupLabel(g)}
              active={bloodGroup === g}
              onPress={() => setBloodGroup(g)}
            />
          ))}
        </View>

        <Text style={styles.label}>Component</Text>
        <View style={styles.chipWrap}>
          <Chip label="Any" active={component === 'ANY'} onPress={() => setComponent('ANY')} />
          {BLOOD_COMPONENTS.map((c) => (
            <Chip
              key={c}
              label={BLOOD_COMPONENT_LABELS[c]}
              active={component === c}
              onPress={() => setComponent(c)}
            />
          ))}
        </View>

        <Text style={styles.label}>Search radius</Text>
        <View style={styles.chipWrap}>
          {RADIUS_OPTIONS.map((r) => (
            <Chip key={r} label={`${r} km`} active={radiusKm === r} onPress={() => setRadiusKm(r)} />
          ))}
        </View>

        {!coords ? (
          <>
            <Text style={styles.label}>City or PIN code</Text>
            <Input
              placeholder="e.g. Mumbai or 400053"
              value={searchText}
              onChangeText={(t) => {
                city.setQuery(t);
                setSearchText(t);
              }}
            />
            {city.results.length > 0 ? (
              <View style={styles.suggestions}>
                {city.results.map((s) => (
                  <Pressable
                    key={s.id}
                    style={styles.suggestion}
                    onPress={() => pickCity(s.name || s.address)}
                  >
                    <Text style={styles.suggestionName}>{s.name || s.address}</Text>
                    <Text style={styles.suggestionAddress} numberOfLines={1}>
                      {s.address}
                    </Text>
                  </Pressable>
                ))}
              </View>
            ) : null}
            <Button
              title="Use my current location"
              variant="ghost"
              onPress={onUseLocation}
              style={{ marginTop: spacing.sm }}
            />
          </>
        ) : (
          <Text style={styles.helper}>
            Searching around {coords.lat.toFixed(3)}, {coords.lng.toFixed(3)}
          </Text>
        )}

        <Button title="Search blood banks" loading={loading} onPress={runSearch} style={{ marginTop: spacing.md }} />
      </Card>

      {coords ? (
        <MapView
          lat={coords.lat}
          lng={coords.lng}
          zoom={12}
          label="Your location"
          markers={(results ?? []).map((item) => ({
            lat: item.location.lat,
            lng: item.location.lng,
            kind: 'bloodbank',
          }))}
        />
      ) : null}

      {error ? <ErrorState description={error} onRetry={runSearch} /> : null}

      {results ? (
        <View style={styles.stack}>
          <Heading>{results.length} result{results.length === 1 ? '' : 's'}</Heading>
          {notice ? <Text style={styles.helper}>{notice}</Text> : null}
          {results.length === 0 ? (
            <Card>
              <EmptyState
                title="No matching inventory"
                description="Try a wider radius, another component or a different area."
              />
            </Card>
          ) : (
            results.map((item) => <BloodResultCard key={item.id} item={item} />)
          )}
        </View>
      ) : null}
    </View>
  );
}

function BloodResultCard({ item }: { item: BloodSearchResultItem }) {
  const call = () => Linking.openURL(`tel:${item.phone}`).catch(() => undefined);
  const directions = () =>
    Linking.openURL(
      `https://www.google.com/maps/dir/?api=1&destination=${item.location.lat},${item.location.lng}`,
    ).catch(() => undefined);

  return (
    <Card>
      <View style={styles.rowBetween}>
        <View style={styles.flex}>
          <Text style={styles.resultName}>{item.facilityName}</Text>
          <Text style={styles.resultMeta}>
            {item.facilityType === 'BLOOD_BANK' ? 'Blood bank' : 'Hospital'}
            {item.distanceMeters !== null ? ` · ${formatDistance(item.distanceMeters)}` : ''}
          </Text>
        </View>
        <Badge
          label={`${item.unitsAvailable} units`}
          tone={stockTone(item.stockStatus)}
        />
      </View>

      <View style={styles.badgeRow}>
        <Badge label={bloodGroupLabel(item.bloodGroup)} tone="info" />
        <Badge label={BLOOD_COMPONENT_LABELS[item.component]} tone="neutral" />
        {item.isDemo ? <Badge label="Demo" tone="accent" /> : null}
        {item.verificationStatus === 'VERIFIED' ? (
          <Badge label="Verified" tone="success" />
        ) : (
          <Badge label="Unverified" tone="neutral" />
        )}
        {!item.isFresh ? <Badge label="May be stale" tone="warning" /> : null}
      </View>

      <Text style={styles.resultAddress} numberOfLines={2}>
        {item.address}
      </Text>
      <Text style={styles.updated}>Updated {timeAgo(item.lastUpdatedAt)}</Text>

      <View style={styles.actionRow}>
        <Button title="Call" variant="secondary" onPress={call} style={styles.flex} />
        <Button title="Directions" variant="secondary" onPress={directions} style={styles.flex} />
      </View>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Requests
// ---------------------------------------------------------------------------

export function BloodRequestsPanel({ coords }: { coords: { lat: number; lng: number } | null }) {
  const { user, profile } = useAuth();
  const mine = useAsync(() => api.listMyBloodRequests(), []);

  const [patientName, setPatientName] = useState(profile?.fullName ?? '');
  const [bloodGroup, setBloodGroup] = useState<BloodGroup>('O+');
  const [component, setComponent] = useState<BloodComponent>('WHOLE_BLOOD');
  const [unitsRequired, setUnitsRequired] = useState('1');
  const [hospitalName, setHospitalName] = useState('');
  const [contactName, setContactName] = useState(profile?.fullName ?? '');
  const [contactPhone, setContactPhone] = useState(user?.phone ?? '');
  const [urgency, setUrgency] = useState<'NORMAL' | 'URGENT' | 'CRITICAL'>('URGENT');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const submit = async () => {
    setError(null);
    setSuccess(null);
    const parsed = createBloodRequestSchema.safeParse({
      patientName,
      bloodGroup,
      component,
      unitsRequired,
      hospitalName: hospitalName.trim() || undefined,
      contactName,
      contactPhone,
      urgency,
      notes: notes.trim() || undefined,
      location: coords ?? undefined,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Please check the request details.');
      return;
    }
    setBusy(true);
    try {
      await api.createBloodRequest(parsed.data);
      setSuccess('Blood request submitted. Responders can now see it.');
      setNotes('');
      mine.reload();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const setStatus = async (id: string, status: BloodRequestStatus) => {
    try {
      await api.updateBloodRequestStatus(id, { status });
      mine.reload();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <View style={styles.stack}>
      <Card>
        <Heading>Raise an emergency blood request</Heading>
        <Field label="Patient name">
          <Input value={patientName} onChangeText={setPatientName} placeholder="Patient full name" />
        </Field>

        <Text style={styles.label}>Blood group</Text>
        <View style={styles.chipWrap}>
          {BLOOD_GROUPS.map((g) => (
            <Chip key={g} label={bloodGroupLabel(g)} active={bloodGroup === g} onPress={() => setBloodGroup(g)} />
          ))}
        </View>

        <Text style={styles.label}>Component</Text>
        <View style={styles.chipWrap}>
          {BLOOD_COMPONENTS.map((c) => (
            <Chip
              key={c}
              label={BLOOD_COMPONENT_LABELS[c]}
              active={component === c}
              onPress={() => setComponent(c)}
            />
          ))}
        </View>

        <Text style={styles.label}>Urgency</Text>
        <View style={styles.chipWrap}>
          {(['NORMAL', 'URGENT', 'CRITICAL'] as const).map((u) => (
            <Chip
              key={u}
              label={u.charAt(0) + u.slice(1).toLowerCase()}
              active={urgency === u}
              tone={u === 'CRITICAL' ? 'danger' : 'primary'}
              onPress={() => setUrgency(u)}
            />
          ))}
        </View>

        <Field label="Units required">
          <Input
            keyboardType="number-pad"
            value={unitsRequired}
            onChangeText={setUnitsRequired}
            placeholder="e.g. 2"
          />
        </Field>
        <Field label="Hospital / location (optional)">
          <Input value={hospitalName} onChangeText={setHospitalName} placeholder="Hospital name" />
        </Field>
        <Field label="Contact name">
          <Input value={contactName} onChangeText={setContactName} placeholder="Who should be contacted" />
        </Field>
        <Field label="Contact phone">
          <Input
            keyboardType="phone-pad"
            value={contactPhone}
            onChangeText={setContactPhone}
            placeholder="+91…"
          />
        </Field>
        <Field label="Notes (optional)">
          <Input value={notes} onChangeText={setNotes} placeholder="Any extra detail" multiline />
        </Field>

        {error ? <Text style={styles.error}>{error}</Text> : null}
        {success ? <Text style={styles.success}>{success}</Text> : null}

        <Button title="Submit request" loading={busy} onPress={submit} />
      </Card>

      <Heading>My requests</Heading>
      {mine.loading ? (
        <Loading />
      ) : mine.error ? (
        <ErrorState description={mine.error} onRetry={mine.reload} />
      ) : (mine.data ?? []).length === 0 ? (
        <Card>
          <EmptyState title="No blood requests yet" description="Requests you raise will appear here." />
        </Card>
      ) : (
        (mine.data ?? []).map((req: BloodRequest) => (
          <Card key={req.id}>
            <View style={styles.rowBetween}>
              <Text style={styles.resultName}>
                {bloodGroupLabel(req.bloodGroup)} · {req.unitsRequired} unit
                {req.unitsRequired === 1 ? '' : 's'}
              </Text>
              <Badge
                label={req.status}
                tone={
                  req.status === 'FULFILLED'
                    ? 'success'
                    : req.status === 'CANCELLED'
                      ? 'neutral'
                      : 'info'
                }
              />
            </View>
            <Text style={styles.resultMeta}>
              {req.patientName} · {BLOOD_COMPONENT_LABELS[req.component]} · {req.urgency}
            </Text>
            <Text style={styles.updated}>Raised {timeAgo(req.createdAt)}</Text>
            <Text style={styles.label}>Update status</Text>
            <View style={styles.chipWrap}>
              {BLOOD_REQUEST_STATUSES.filter((s) => s !== req.status).map((s) => (
                <Chip key={s} label={s} onPress={() => void setStatus(req.id, s)} />
              ))}
            </View>
          </Card>
        ))
      )}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Donor registration
// ---------------------------------------------------------------------------

export function DonorPanel({ coords }: { coords: { lat: number; lng: number } | null }) {
  const { profile } = useAuth();
  const [name, setName] = useState(profile?.fullName ?? '');
  const [phone, setPhone] = useState('');
  const [bloodGroup, setBloodGroup] = useState<BloodGroup>('O+');
  const [city, setCity] = useState('');
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const submit = async () => {
    setError(null);
    setSuccess(null);
    const parsed = registerDonorSchema.safeParse({
      name,
      phone,
      bloodGroup,
      city: city.trim() || undefined,
      consentGiven: consent,
      location: coords ?? undefined,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Please check the donor details.');
      return;
    }
    setBusy(true);
    try {
      await api.registerDonor(parsed.data);
      setSuccess('Thank you — you are registered as a blood donor.');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <Heading>Register as a blood donor</Heading>
      <Text style={styles.helper}>
        Your details are only shared with verified blood banks and hospitals when there is a
        matching request. You can ask to be removed at any time.
      </Text>

      <Field label="Full name">
        <Input value={name} onChangeText={setName} placeholder="Your name" />
      </Field>
      <Field label="Phone">
        <Input keyboardType="phone-pad" value={phone} onChangeText={setPhone} placeholder="+91…" />
      </Field>

      <Text style={styles.label}>Blood group</Text>
      <View style={styles.chipWrap}>
        {BLOOD_GROUPS.map((g) => (
          <Chip key={g} label={bloodGroupLabel(g)} active={bloodGroup === g} onPress={() => setBloodGroup(g)} />
        ))}
      </View>

      <Field label="City (optional)">
        <Input value={city} onChangeText={setCity} placeholder="City" />
      </Field>

      <Pressable style={styles.consentRow} onPress={() => setConsent((v) => !v)}>
        <View style={[styles.checkbox, consent && styles.checkboxActive]}>
          {consent ? <Ionicons name="checkmark" size={14} color={colors.white} /> : null}
        </View>
        <Text style={styles.consentText}>
          I consent to MEDASTER sharing my donor details for matching blood requests.
        </Text>
      </Pressable>

      {error ? <Text style={styles.error}>{error}</Text> : null}
      {success ? <Text style={styles.success}>{success}</Text> : null}

      <Button title="Register as donor" loading={busy} onPress={submit} disabled={!consent} />
    </Card>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.lg },
  flex: { flex: 1 },
  helper: { fontSize: 12, color: colors.greyMuted, lineHeight: 18 },
  label: { fontSize: 13, fontWeight: '600', color: colors.navy, marginTop: spacing.sm },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xs },
  suggestions: { marginTop: spacing.sm, gap: spacing.xs },
  suggestion: {
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.greySoft,
  },
  suggestionName: { fontSize: 13, fontWeight: '600', color: colors.navy },
  suggestionAddress: { fontSize: 11, color: colors.greyMuted },
  rowBetween: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: spacing.md },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.sm },
  resultName: { fontSize: 15, fontWeight: '700', color: colors.navy },
  resultMeta: { fontSize: 12, color: colors.greyMuted, marginTop: 2 },
  resultAddress: { fontSize: 12, color: colors.greyMuted },
  updated: { fontSize: 11, color: colors.greyMuted, marginTop: spacing.xs },
  actionRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  error: { color: colors.danger, fontSize: 13, fontWeight: '500', marginTop: spacing.sm },
  success: { color: colors.primaryDark, fontSize: 13, fontWeight: '600', marginTop: spacing.sm },
  consentRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginVertical: spacing.md },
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
  consentText: { flex: 1, fontSize: 12, color: colors.navy, lineHeight: 18 },
});
