import { useCallback, useEffect, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  BED_CATEGORIES,
  type BedCategory,
  type HospitalDetailResponse,
  type HospitalSearchResultItem,
} from '@medaster/shared-types';
import { api, errorMessage } from '@/lib/api';
import { useGeolocation, useLocationSearch } from '@/lib/geo';
import { useAsync } from '@/lib/useAsync';
import { bedCategoryLabel, formatDistance, timeAgo } from '@/lib/format';
import { colors, radius, spacing } from '@/lib/theme';
import {
  Badge,
  Button,
  Card,
  Chip,
  EmptyState,
  ErrorState,
  Field,
  Heading,
  Input,
  Loading,
  Muted,
  Screen,
} from '@/components/ui';
import { MapView } from '@/components/MapView';

const RADIUS_OPTIONS = [5, 10, 25, 50];

export default function HospitalsScreen() {
  const geo = useGeolocation();
  const [selected, setSelected] = useState<string | null>(null);

  if (selected) {
    return <HospitalDetail id={selected} onBack={() => setSelected(null)} />;
  }

  return <HospitalSearch coords={geo.coords} onUseLocation={() => void geo.request()} onSelect={setSelected} />;
}

// ---------------------------------------------------------------------------
// Search list
// ---------------------------------------------------------------------------

function HospitalSearch({
  coords,
  onUseLocation,
  onSelect,
}: {
  coords: { lat: number; lng: number } | null;
  onUseLocation: () => void;
  onSelect: (id: string) => void;
}) {
  const [category, setCategory] = useState<BedCategory | 'ANY'>('ANY');
  const [radiusKm, setRadiusKm] = useState(25);
  const [requireAvailable, setRequireAvailable] = useState(true);
  const [searchText, setSearchText] = useState('');
  const city = useLocationSearch();

  const results = useAsync(
    () =>
      api.searchHospitals({
        location: coords ?? undefined,
        city: !coords && searchText.trim() ? searchText.trim() : undefined,
        category: category === 'ANY' ? undefined : category,
        radiusKm,
        requireAvailable,
        pageSize: 30,
      }),
    [coords?.lat, coords?.lng, category, radiusKm, requireAvailable, searchText],
  );

  return (
    <Screen contentStyle={styles.content} onRefresh={results.reload} refreshing={results.loading}>
      <View style={styles.top}>
        <Heading>Hospital bed availability</Heading>
        <Muted>Live where a hospital has connected its systems; otherwise clearly marked.</Muted>
      </View>

      <Card>
        <Text style={styles.label}>Bed category</Text>
        <View style={styles.chipWrap}>
          <Chip label="Any" active={category === 'ANY'} onPress={() => setCategory('ANY')} />
          {BED_CATEGORIES.map((c) => (
            <Chip key={c} label={bedCategoryLabel(c)} active={category === c} onPress={() => setCategory(c)} />
          ))}
        </View>

        <Text style={styles.label}>Radius</Text>
        <View style={styles.chipWrap}>
          {RADIUS_OPTIONS.map((r) => (
            <Chip key={r} label={`${r} km`} active={radiusKm === r} onPress={() => setRadiusKm(r)} />
          ))}
        </View>

        <Pressable style={styles.toggleRow} onPress={() => setRequireAvailable((v) => !v)}>
          <View style={[styles.checkbox, requireAvailable && styles.checkboxActive]}>
            {requireAvailable ? <Ionicons name="checkmark" size={14} color={colors.white} /> : null}
          </View>
          <Text style={styles.toggleText}>Only show hospitals with a free bed</Text>
        </Pressable>

        {!coords ? (
          <>
            <Field label="City or PIN code">
              <Input
                placeholder="e.g. Mumbai or 400053"
                value={searchText}
                onChangeText={(t) => {
                  city.setQuery(t);
                  setSearchText(t);
                }}
              />
            </Field>
            {city.results.length > 0 ? (
              <View style={styles.suggestions}>
                {city.results.map((s) => (
                  <Pressable
                    key={s.id}
                    style={styles.suggestion}
                    onPress={() => {
                      setSearchText(s.name || s.address);
                      city.setQuery('');
                    }}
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
      </Card>

      {coords ? (
        <MapView
          lat={coords.lat}
          lng={coords.lng}
          zoom={12}
          label="Your location"
          markers={(results.data?.items ?? []).map((h) => ({
            lat: h.location.lat,
            lng: h.location.lng,
            kind: 'hospital',
          }))}
        />
      ) : null}

      {results.loading ? (
        <Loading />
      ) : results.error ? (
        <ErrorState description={results.error} onRetry={results.reload} />
      ) : (results.data?.items.length ?? 0) === 0 ? (
        <Card>
          <EmptyState
            title="No hospitals found"
            description="Widen the radius, change the category, or try another area."
          />
        </Card>
      ) : (
        (results.data?.items ?? []).map((h) => (
          <HospitalCard key={h.id} hospital={h} onPress={() => onSelect(h.id)} />
        ))
      )}
    </Screen>
  );
}

function HospitalCard({
  hospital,
  onPress,
}: {
  hospital: HospitalSearchResultItem;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress}>
      <Card>
        <View style={styles.rowBetween}>
          <Text style={styles.hospitalName}>{hospital.name}</Text>
          <Badge
            label={hospital.totalAvailable > 0 ? `${hospital.totalAvailable} free` : 'None free'}
            tone={hospital.totalAvailable > 0 ? 'success' : 'danger'}
          />
        </View>
        <Text style={styles.resultMeta}>
          {hospital.distanceMeters != null ? `${formatDistance(hospital.distanceMeters)} · ` : ''}
          {hospital.address.formatted}
        </Text>
        <View style={styles.badgeRow}>
          {hospital.isDemo ? <Badge label="Demo" tone="accent" /> : null}
          <Badge
            label={hospital.hasLiveBedIntegration ? 'Live systems' : 'Not live'}
            tone={hospital.hasLiveBedIntegration ? 'success' : 'neutral'}
          />
          {hospital.availability.slice(0, 3).map((a) => (
            <Badge key={a.category} label={`${bedCategoryLabel(a.category)} ${a.available}`} tone="info" />
          ))}
        </View>
      </Card>
    </Pressable>
  );
}

// ---------------------------------------------------------------------------
// Detail
// ---------------------------------------------------------------------------

function HospitalDetail({ id, onBack }: { id: string; onBack: () => void }) {
  const detail = useAsync(() => api.getHospital(id), [id]);
  const [refreshing, setRefreshing] = useState(false);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    detail.reload();
    setTimeout(() => setRefreshing(false), 600);
  }, [detail]);

  // Poll while this hospital reports a live connection (SSE isn't available on RN).
  useEffect(() => {
    if (!detail.data?.liveConnected) return;
    const timer = setInterval(() => detail.reload(), 20000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detail.data?.liveConnected]);

  const data: HospitalDetailResponse | null = detail.data;

  return (
    <Screen contentStyle={styles.content} onRefresh={refresh} refreshing={refreshing}>
      <Pressable style={styles.backRow} onPress={onBack}>
        <Ionicons name="chevron-back" size={20} color={colors.primaryDark} />
        <Text style={styles.backText}>Back to results</Text>
      </Pressable>

      {detail.loading ? (
        <Loading />
      ) : detail.error ? (
        <ErrorState description={detail.error} onRetry={detail.reload} />
      ) : data ? (
        <>
          <Card>
            <Heading>{data.hospital.name}</Heading>
            <Text style={styles.resultMeta}>{data.hospital.address.formatted}</Text>
            <View style={styles.badgeRow}>
              {data.hospital.isDemo ? <Badge label="Demo" tone="accent" /> : null}
              <Badge
                label={data.liveConnected ? 'Live bed data' : 'Not live'}
                tone={data.liveConnected ? 'success' : 'neutral'}
              />
              <Badge
                label={`HIS: ${data.integrationStatus.his}`}
                tone={data.integrationStatus.his === 'CONNECTED' ? 'success' : 'neutral'}
              />
              <Badge
                label={`CCTV: ${data.integrationStatus.cctv}`}
                tone={data.integrationStatus.cctv === 'CONNECTED' ? 'success' : 'neutral'}
              />
            </View>
            {data.notice ? <Text style={styles.helper}>{data.notice}</Text> : null}
            <View style={styles.actionRow}>
              <Button
                title="Call"
                variant="secondary"
                onPress={() => Linking.openURL(`tel:${data.hospital.phone}`).catch(() => undefined)}
                style={styles.flex}
              />
              <Button
                title="Directions"
                variant="secondary"
                onPress={() =>
                  Linking.openURL(
                    `https://www.google.com/maps/dir/?api=1&destination=${data.hospital.location.lat},${data.hospital.location.lng}`,
                  ).catch(() => undefined)
                }
                style={styles.flex}
              />
            </View>
          </Card>

          <MapView lat={data.hospital.location.lat} lng={data.hospital.location.lng} label={data.hospital.name} />

          <Card>
            <Heading>Availability by category</Heading>
            {data.availability.length === 0 ? (
              <Text style={styles.helper}>No availability reported.</Text>
            ) : (
              data.availability.map((a) => (
                <View key={a.category} style={styles.availRow}>
                  <Text style={styles.availLabel}>{bedCategoryLabel(a.category)}</Text>
                  <View style={styles.flex}>
                    <Text style={styles.availMeta}>
                      {a.available} available · {a.occupied} occupied · {a.total} total
                    </Text>
                    <Text style={styles.availMeta}>
                      Source {a.source} · {a.lastUpdatedAt ? timeAgo(a.lastUpdatedAt) : 'unknown'}
                    </Text>
                  </View>
                  <Badge
                    label={a.available > 0 ? `${a.available}` : '0'}
                    tone={a.available > 0 ? 'success' : 'danger'}
                  />
                </View>
              ))
            )}
          </Card>

          <Card>
            <Heading>Beds</Heading>
            {data.beds.length === 0 ? (
              <Text style={styles.helper}>No individual bed records.</Text>
            ) : (
              data.beds.slice(0, 40).map((bed) => (
                <View key={bed.id} style={styles.bedRow}>
                  <View style={styles.flex}>
                    <Text style={styles.bedLabel}>{bed.label}</Text>
                    <Text style={styles.availMeta}>
                      {bed.wardName ?? 'Ward'} · {bedCategoryLabel(bed.category)} · {bed.source}
                    </Text>
                  </View>
                  <Badge
                    label={bed.state.replace(/_/g, ' ')}
                    tone={bed.state === 'AVAILABLE' ? 'success' : bed.state === 'OCCUPIED' ? 'neutral' : 'warning'}
                  />
                </View>
              ))
            )}
          </Card>

          {data.wards.length > 0 ? (
            <Card>
              <Heading>Wards</Heading>
              {data.wards.map((w) => (
                <View key={w.id} style={styles.availRow}>
                  <Text style={styles.availLabel}>{w.name}</Text>
                  <Badge label={bedCategoryLabel(w.category)} tone="neutral" />
                </View>
              ))}
            </Card>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 130 },
  top: { gap: spacing.xs },
  flex: { flex: 1 },
  label: { fontSize: 13, fontWeight: '600', color: colors.navy, marginTop: spacing.sm },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xs },
  helper: { fontSize: 12, color: colors.greyMuted, lineHeight: 18 },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.lg },
  toggleText: { flex: 1, fontSize: 13, color: colors.navy },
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
  suggestions: { marginTop: spacing.sm, gap: spacing.xs },
  suggestion: { padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.greySoft },
  suggestionName: { fontSize: 13, fontWeight: '600', color: colors.navy },
  suggestionAddress: { fontSize: 11, color: colors.greyMuted },
  rowBetween: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: spacing.md },
  hospitalName: { flex: 1, fontSize: 16, fontWeight: '700', color: colors.navy },
  resultMeta: { fontSize: 12, color: colors.greyMuted, marginTop: spacing.xs },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.md },
  backRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  backText: { fontSize: 14, fontWeight: '600', color: colors.primaryDark },
  actionRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  availRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.greySoft,
  },
  availLabel: { fontSize: 13, fontWeight: '700', color: colors.navy, minWidth: 84 },
  availMeta: { fontSize: 11, color: colors.greyMuted },
  bedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.greySoft,
  },
  bedLabel: { fontSize: 13, fontWeight: '600', color: colors.navy },
});
