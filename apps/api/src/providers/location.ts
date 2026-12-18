import type { GeoAddress, GeoPoint, PlaceResult } from '@medaster/shared-types';
import { env } from '../env.js';
import { AppError, serviceUnavailable } from '../lib/errors.js';
import { logger } from '../lib/logger.js';

export interface AutocompleteSuggestion {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
}

export interface LocationProvider {
  readonly name: string;
  readonly configured: boolean;
  autocomplete(text: string, near?: GeoPoint, limit?: number): Promise<AutocompleteSuggestion[]>;
  reverse(point: GeoPoint): Promise<GeoAddress & { lat: number; lng: number }>;
  placesNearby(point: GeoPoint, categories: string[], radiusMeters: number, limit?: number): Promise<PlaceResult[]>;
  route(from: GeoPoint, to: GeoPoint, mode?: 'drive' | 'walk' | 'bicycle'): Promise<{ distanceMeters: number; durationSeconds: number } | null>;
}

async function safeFetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, init);
  } catch (error) {
    throw serviceUnavailable('Location provider is unreachable', {
      provider: 'location',
      error: error instanceof Error ? error.message : String(error),
    });
  }
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    logger.warn('Location provider error', { status: res.status, body: text.slice(0, 300) });
    throw serviceUnavailable('Location provider returned an error', { status: res.status });
  }
  return (await res.json()) as T;
}

/** Geoapify implementation (default provider). */
class GeoapifyProvider implements LocationProvider {
  readonly name = 'geoapify';
  constructor(private readonly apiKey: string) {}
  get configured() {
    return Boolean(this.apiKey);
  }

  private assertConfigured() {
    if (!this.apiKey) {
      throw new AppError(
        'LOCATION_NOT_CONFIGURED',
        'Location provider is not configured. Set LOCATION_API_KEY to enable maps and search.',
        503,
      );
    }
  }

  async autocomplete(text: string, near?: GeoPoint, limit = 6): Promise<AutocompleteSuggestion[]> {
    this.assertConfigured();
    const params = new URLSearchParams({ text, apiKey: this.apiKey, limit: String(limit), format: 'json' });
    if (near) {
      params.set('bias', `proximity:${near.lng},${near.lat}`);
    }
    const data = await safeFetchJson<{ results: GeoapifyFeature[] }>(
      `https://api.geoapify.com/v1/geocode/autocomplete?${params.toString()}`,
    );
    return (data.results ?? []).map((r) => ({
      id: r.place_id ?? `${r.lat},${r.lon}`,
      name: r.name ?? r.address_line1 ?? r.formatted ?? text,
      address: r.formatted ?? '',
      lat: r.lat,
      lng: r.lon,
    }));
  }

  async reverse(point: GeoPoint) {
    this.assertConfigured();
    const params = new URLSearchParams({
      lat: String(point.lat),
      lon: String(point.lng),
      apiKey: this.apiKey,
      format: 'json',
    });
    const data = await safeFetchJson<{ results: GeoapifyFeature[] }>(
      `https://api.geoapify.com/v1/geocode/reverse?${params.toString()}`,
    );
    const first = data.results?.[0];
    if (!first) {
      return { formatted: `${point.lat.toFixed(5)}, ${point.lng.toFixed(5)}`, lat: point.lat, lng: point.lng };
    }
    return {
      formatted: first.formatted ?? '',
      line1: first.address_line1,
      city: first.city ?? first.town ?? first.village ?? first.county,
      state: first.state,
      postcode: first.postcode,
      country: first.country,
      lat: first.lat,
      lng: first.lon,
    };
  }

  async placesNearby(point: GeoPoint, categories: string[], radiusMeters: number, limit = 20): Promise<PlaceResult[]> {
    this.assertConfigured();
    const params = new URLSearchParams({
      categories: categories.join(','),
      filter: `circle:${point.lng},${point.lat},${radiusMeters}`,
      bias: `proximity:${point.lng},${point.lat}`,
      limit: String(limit),
      apiKey: this.apiKey,
    });
    const data = await safeFetchJson<{ features: GeoapifyPlaceFeature[] }>(
      `https://api.geoapify.com/v2/places?${params.toString()}`,
    );
    return (data.features ?? []).map((f) => {
      // Phone is only occasionally present in OSM-derived listings — never invent it.
      const raw = f.properties.datasource?.raw ?? {};
      const phone =
        f.properties.contact?.phone ??
        raw.phone ??
        raw['contact:phone'] ??
        raw['contact:mobile'] ??
        undefined;
      return {
        id: f.properties.place_id,
        name: f.properties.name ?? f.properties.address_line1 ?? 'Unnamed place',
        address: {
          formatted: f.properties.formatted ?? '',
          line1: f.properties.address_line1,
          city: f.properties.city,
          state: f.properties.state,
          postcode: f.properties.postcode,
          country: f.properties.country,
        },
        location: { lat: f.properties.lat, lng: f.properties.lon },
        categories: f.properties.categories,
        ...(phone ? { phone: String(phone) } : {}),
        ...(f.properties.distance !== undefined ? { distanceMeters: f.properties.distance } : {}),
        provider: 'geoapify' as const,
      };
    });
  }

  async route(from: GeoPoint, to: GeoPoint, mode: 'drive' | 'walk' | 'bicycle' = 'drive') {
    this.assertConfigured();
    const params = new URLSearchParams({
      waypoints: `${from.lat},${from.lng}|${to.lat},${to.lng}`,
      mode,
      apiKey: this.apiKey,
    });
    const data = await safeFetchJson<{ features: { properties: { distance: number; time: number } }[] }>(
      `https://api.geoapify.com/v1/routing?${params.toString()}`,
    );
    const props = data.features?.[0]?.properties;
    if (!props) return null;
    return { distanceMeters: Math.round(props.distance), durationSeconds: Math.round(props.time) };
  }
}

/** Generic fallback over Google Maps Platform (documented, not enabled by default). */
class GoogleProvider implements LocationProvider {
  readonly name = 'google';
  constructor(private readonly apiKey: string) {}
  get configured() {
    return Boolean(this.apiKey);
  }
  async autocomplete(text: string, near?: GeoPoint, limit = 6) {
    if (!this.apiKey) throw serviceUnavailable('Google Maps key not configured');
    const params = new URLSearchParams({ input: text, key: this.apiKey, limit: String(limit) });
    if (near) params.set('location', `${near.lat},${near.lng}`);
    const data = await safeFetchJson<{ predictions: { place_id: string; description: string }[] }>(
      `https://maps.googleapis.com/maps/api/place/autocomplete/json?${params.toString()}`,
    );
    return (data.predictions ?? []).map((p) => ({
      id: p.place_id,
      name: p.description,
      address: p.description,
      lat: 0,
      lng: 0,
    }));
  }
  async reverse(point: GeoPoint) {
    if (!this.apiKey) throw serviceUnavailable('Google Maps key not configured');
    const params = new URLSearchParams({ latlng: `${point.lat},${point.lng}`, key: this.apiKey });
    const data = await safeFetchJson<{ results: { formatted_address: string }[] }>(
      `https://maps.googleapis.com/maps/api/geocode/json?${params.toString()}`,
    );
    return {
      formatted: data.results?.[0]?.formatted_address ?? `${point.lat},${point.lng}`,
      lat: point.lat,
      lng: point.lng,
    };
  }
  async placesNearby(point: GeoPoint, categories: string[], radiusMeters: number, limit = 20) {
    if (!this.apiKey) throw serviceUnavailable('Google Maps key not configured');
    const params = new URLSearchParams({
      location: `${point.lat},${point.lng}`,
      radius: String(radiusMeters),
      keyword: categories.join(' '),
      key: this.apiKey,
    });
    const data = await safeFetchJson<{ results: GooglePlace[] }>(
      `https://maps.googleapis.com/maps/api/place/nearbysearch/json?${params.toString()}`,
    );
    return (data.results ?? []).slice(0, limit).map((p) => ({
      id: p.place_id,
      name: p.name,
      address: { formatted: p.vicinity ?? '' },
      location: { lat: p.geometry.location.lat, lng: p.geometry.location.lng },
      provider: 'google' as const,
    }));
  }
  async route() {
    return null;
  }
}

/**
 * Keyless OpenStreetMap directory: Nominatim for geocoding and Overpass for
 * nearby healthcare places. No API key is required, so this is the default
 * fallback so Doctor Near You / Diagnostic Finder always return *directory*
 * results (clearly labelled) even with no commercial map key configured.
 */
class OsmProvider implements LocationProvider {
  readonly name = 'osm';
  /** Keyless — always usable, but rate-limited; results are directory-only. */
  readonly configured = true;

  private readonly headers = {
    'User-Agent': 'MEDASTER/1.0 (healthcare directory; contact: support@medaster.example)',
    Accept: 'application/json',
  };

  async autocomplete(text: string, near?: GeoPoint, limit = 6): Promise<AutocompleteSuggestion[]> {
    const params = new URLSearchParams({
      q: text,
      format: 'jsonv2',
      limit: String(limit),
      addressdetails: '1',
    });
    if (near) {
      // Bias (not bound) the search toward the user's location.
      const d = 0.5;
      params.set('viewbox', `${near.lng - d},${near.lat + d},${near.lng + d},${near.lat - d}`);
    }
    const data = await safeFetchJson<NominatimResult[]>(
      `https://nominatim.openstreetmap.org/search?${params.toString()}`,
      { headers: this.headers },
    );
    return (data ?? []).map((r) => ({
      id: String(r.place_id),
      name: r.name || (r.display_name ?? text).split(',')[0] || text,
      address: r.display_name ?? '',
      lat: Number(r.lat),
      lng: Number(r.lon),
    }));
  }

  async reverse(point: GeoPoint) {
    const params = new URLSearchParams({
      lat: String(point.lat),
      lon: String(point.lng),
      format: 'jsonv2',
      addressdetails: '1',
    });
    const data = await safeFetchJson<NominatimReverse>(
      `https://nominatim.openstreetmap.org/reverse?${params.toString()}`,
      { headers: this.headers },
    );
    const a = data.address ?? {};
    return {
      formatted: data.display_name ?? `${point.lat.toFixed(5)}, ${point.lng.toFixed(5)}`,
      line1: a.road ?? a.suburb,
      city: a.city ?? a.town ?? a.village ?? a.county,
      state: a.state,
      postcode: a.postcode,
      country: a.country,
      lat: point.lat,
      lng: point.lng,
    };
  }

  async placesNearby(point: GeoPoint, categories: string[], radiusMeters: number, limit = 20): Promise<PlaceResult[]> {
    const filter = osmAmenityFilter(categories);
    const query = `[out:json][timeout:20];(
      nwr(around:${Math.round(radiusMeters)},${point.lat},${point.lng})[${filter}];
    );out center ${limit};`;
    const res = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: { ...this.headers, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ data: query }).toString(),
    }).catch((error) => {
      throw serviceUnavailable('OpenStreetMap directory is unreachable', {
        provider: 'osm',
        error: error instanceof Error ? error.message : String(error),
      });
    });
    if (!res.ok) {
      throw serviceUnavailable('OpenStreetMap directory returned an error', { status: res.status });
    }
    const data = (await res.json()) as OverpassResponse;
    const results: PlaceResult[] = [];
    for (const el of data.elements ?? []) {
      const tags = el.tags ?? {};
      const name = tags.name ?? tags['name:en'];
      if (!name) continue; // unnamed geometry is not a usable directory listing
      const lat = el.lat ?? el.center?.lat;
      const lng = el.lon ?? el.center?.lon;
      if (lat === undefined || lng === undefined) continue;
      const addressBits = [tags['addr:housenumber'], tags['addr:street'], tags['addr:city'], tags['addr:postcode']]
        .filter(Boolean)
        .join(' ');
      const phone = tags.phone ?? tags['contact:phone'] ?? tags['contact:mobile'];
      results.push({
        id: `${el.type}/${el.id}`,
        name,
        address: {
          formatted: addressBits || name,
          line1: tags['addr:street'],
          city: tags['addr:city'],
          postcode: tags['addr:postcode'],
          country: tags['addr:country'],
        },
        location: { lat, lng },
        categories: osmCategories(tags),
        ...(phone ? { phone: String(phone) } : {}),
        provider: 'osm' as const,
      });
    }
    return results.slice(0, limit);
  }

  async route() {
    // Public OSM routing is not assumed available; callers must fall back gracefully.
    return null;
  }
}

/** Map MEDASTER category tokens (geoapify-style) onto an Overpass tag filter. */
function osmAmenityFilter(categories: string[]): string {
  const joined = categories.join(',').toLowerCase();
  if (joined.includes('pharmacy')) return 'amenity~"^(pharmacy)$"';
  if (joined.includes('laboratory') || joined.includes('lab')) {
    return 'amenity~"^(laboratory|clinic)$"';
  }
  if (joined.includes('clinic')) return 'amenity~"^(clinic|doctors)$"';
  // Default: any healthcare facility.
  return 'amenity~"^(hospital|clinic|doctors|pharmacy|laboratory)$"';
}

function osmCategories(tags: Record<string, string>): string[] {
  const out = new Set<string>();
  if (tags.amenity) out.add(`healthcare.${tags.amenity}`);
  if (tags.healthcare) out.add(`healthcare.${tags.healthcare}`);
  return [...out];
}

class NullProvider implements LocationProvider {
  readonly name = 'none';
  readonly configured = false;
  async autocomplete(): Promise<AutocompleteSuggestion[]> {
    return [];
  }
  async reverse(point: GeoPoint) {
    return { formatted: `${point.lat.toFixed(5)}, ${point.lng.toFixed(5)}`, lat: point.lat, lng: point.lng };
  }
  async placesNearby(): Promise<PlaceResult[]> {
    return [];
  }
  async route() {
    return null;
  }
}

function buildProvider(): LocationProvider {
  switch (env.locationProvider) {
    case 'geoapify':
      return new GeoapifyProvider(env.locationApiKey);
    case 'google':
      return new GoogleProvider(env.locationApiKey);
    case 'osm':
      return new OsmProvider();
    default:
      return new NullProvider();
  }
}

export const locationProvider: LocationProvider = buildProvider();

// --- raw provider response shapes ---
interface GeoapifyFeature {
  place_id?: string;
  name?: string;
  address_line1?: string;
  formatted?: string;
  lat: number;
  lon: number;
  city?: string;
  town?: string;
  village?: string;
  county?: string;
  state?: string;
  postcode?: string;
  country?: string;
}
interface GeoapifyPlaceFeature {
  properties: {
    place_id: string;
    name?: string;
    address_line1?: string;
    formatted?: string;
    city?: string;
    state?: string;
    postcode?: string;
    country?: string;
    lat: number;
    lon: number;
    categories?: string[];
    distance?: number;
    contact?: { phone?: string; email?: string };
    datasource?: { raw?: Record<string, unknown> };
  };
}
interface GooglePlace {
  place_id: string;
  name: string;
  vicinity?: string;
  geometry: { location: { lat: number; lng: number } };
}
interface NominatimResult {
  place_id: number | string;
  name?: string;
  display_name?: string;
  lat: string;
  lon: string;
}
interface NominatimReverse {
  display_name?: string;
  address?: {
    road?: string;
    suburb?: string;
    city?: string;
    town?: string;
    village?: string;
    county?: string;
    state?: string;
    postcode?: string;
    country?: string;
  };
}
interface OverpassResponse {
  elements?: {
    type: string;
    id: number;
    lat?: number;
    lon?: number;
    center?: { lat: number; lon: number };
    tags?: Record<string, string>;
  }[];
}
