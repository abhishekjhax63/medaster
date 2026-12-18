import { Image, StyleSheet, Text, View, type ImageStyle, type StyleProp, type ViewStyle } from 'react-native';
import Constants from 'expo-constants';
import { colors, radius, spacing } from '@/lib/theme';

function resolveMapsKey(): string | undefined {
  const fromEnv = process.env.EXPO_PUBLIC_MAPS_API_KEY;
  if (fromEnv) return fromEnv;
  const extra = Constants.expoConfig?.extra as { mapsApiKey?: string } | undefined;
  return extra?.mapsApiKey;
}

export interface MapMarker {
  lat: number;
  lng: number;
  /** Optional category used to pick a marker colour (e.g. 'hospital', 'bloodbank'). */
  kind?: string;
}

export interface MapViewProps {
  lat: number;
  lng: number;
  zoom?: number;
  label?: string;
  height?: number;
  markers?: MapMarker[];
  style?: StyleProp<ImageStyle>;
}

/** Geoapify marker colours (URL-encoded hex) keyed by result kind. */
function markerColor(kind?: string): string {
  switch (kind) {
    case 'bloodbank':
    case 'blood':
      return '%23E5484D';
    case 'hospital':
      return '%233B82F6';
    default:
      return '%2332CE7A';
  }
}

/**
 * A lightweight map preview rendered with the Geoapify Static Maps API.
 * This works everywhere without native map modules — for a fully interactive
 * map, swap in `react-native-maps` and point it at the same coordinates.
 */
export function MapView({ lat, lng, zoom = 14, label, height = 180, markers, style }: MapViewProps) {
  const apiKey = resolveMapsKey();

  if (!apiKey) {
    return (
      <View style={[styles.fallback, { height }, style as StyleProp<ViewStyle>]}>
        <Text style={styles.fallbackText}>
          Map preview unavailable — set EXPO_PUBLIC_MAPS_API_KEY to enable Geoapify maps.
        </Text>
      </View>
    );
  }

  // Geoapify packs multiple markers into one `marker` param separated by pipes.
  const markerDefs: string[] = [];
  if (label) markerDefs.push(`lonlat:${lng},${lat};color:%2332CE7A;size:large`);
  for (const m of markers ?? []) {
    markerDefs.push(`lonlat:${m.lng},${m.lat};color:${markerColor(m.kind)};size:medium`);
  }
  const marker = markerDefs.length ? `marker=${markerDefs.join('|')}` : '';
  const url =
    `https://maps.geoapify.com/v1/staticmap?style=osm-bright&width=800&height=${Math.round(height * 2)}` +
    `&center=lonlat:${lng},${lat}&zoom=${zoom}${marker ? `&${marker}` : ''}&apiKey=${apiKey}`;

  return (
    <Image
      source={{ uri: url }}
      style={[styles.map, { height }, style]}
      resizeMode="cover"
      accessibilityLabel={label ? `Map showing ${label}` : 'Map preview'}
    />
  );
}

const styles = StyleSheet.create({
  map: {
    width: '100%',
    borderRadius: radius.lg,
    backgroundColor: colors.greySoft,
  },
  fallback: {
    width: '100%',
    borderRadius: radius.lg,
    backgroundColor: colors.greySoft,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  fallbackText: { fontSize: 12, color: colors.greyMuted, textAlign: 'center' },
});
