import { INVENTORY_FRESHNESS_MINUTES, type GeoAddress, type GeoPoint } from '@medaster/shared-types';

export function distanceKm(a: GeoPoint, b: GeoPoint): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function distanceMeters(a: GeoPoint, b: GeoPoint): number {
  return Math.round(distanceKm(a, b) * 1000);
}

/** Bounding box (in degrees) covering a radius around a point — pre-filter for DB queries. */
export function boundingBox(point: GeoPoint, radiusKm: number) {
  const latDelta = radiusKm / 111.32;
  const lngDelta = radiusKm / (111.32 * Math.cos((point.lat * Math.PI) / 180) || 1);
  return {
    minLat: point.lat - latDelta,
    maxLat: point.lat + latDelta,
    minLng: point.lng - lngDelta,
    maxLng: point.lng + lngDelta,
  };
}

export function isInventoryFresh(lastUpdatedAt: Date | string, windowMinutes = INVENTORY_FRESHNESS_MINUTES) {
  const updated = typeof lastUpdatedAt === 'string' ? new Date(lastUpdatedAt) : lastUpdatedAt;
  const ageMinutes = (Date.now() - updated.getTime()) / 60000;
  return ageMinutes <= windowMinutes;
}

export function stockStatusFromUnits(units: number, reserved = 0): string {
  const effective = units - reserved;
  if (effective <= 0) return 'OUT_OF_STOCK';
  if (effective <= 2) return 'CRITICAL';
  if (effective <= 5) return 'LOW';
  return 'AVAILABLE';
}

export function formatAddress(parts: {
  addressLine?: string | null;
  line2?: string | null;
  city?: string | null;
  state?: string | null;
  postcode?: string | null;
  country?: string | null;
}): GeoAddress {
  const bits = [parts.addressLine, parts.line2, parts.city, parts.state, parts.postcode, parts.country]
    .map((p) => (p ?? '').trim())
    .filter(Boolean);
  return {
    formatted: bits.join(', '),
    line1: parts.addressLine ?? undefined,
    city: parts.city ?? undefined,
    state: parts.state ?? undefined,
    postcode: parts.postcode ?? undefined,
    country: parts.country ?? undefined,
  };
}
