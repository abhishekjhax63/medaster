import { useCallback, useEffect, useRef, useState } from 'react';
import * as Location from 'expo-location';
import { api } from './api';

export interface Coords {
  lat: number;
  lng: number;
}

export interface GeoState {
  coords: Coords | null;
  accuracyMeters: number | null;
  loading: boolean;
  error: string | null;
  permission: 'unknown' | 'granted' | 'denied';
  request: () => Promise<Coords | null>;
  setCoords: (coords: Coords | null) => void;
}

const FRIENDLY_ERRORS: Record<string, string> = {
  E_LOCATION_SERVICES_DISABLED:
    'Location services are turned off. Please enable GPS in your device settings.',
};

/** Foreground GPS helper backed by expo-location with friendly error copy. */
export function useGeolocation(options: { requestOnMount?: boolean } = {}): GeoState {
  const { requestOnMount = false } = options;
  const [coords, setCoords] = useState<Coords | null>(null);
  const [accuracyMeters, setAccuracy] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [permission, setPermission] = useState<GeoState['permission']>('unknown');
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const request = useCallback(async (): Promise<Coords | null> => {
    setLoading(true);
    setError(null);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (!mounted.current) return null;
      if (status !== 'granted') {
        setPermission('denied');
        setError('Location permission was denied. MEDASTER needs it to find help near you.');
        return null;
      }
      setPermission('granted');

      const enabled = await Location.hasServicesEnabledAsync();
      if (!enabled) {
        setError(FRIENDLY_ERRORS.E_LOCATION_SERVICES_DISABLED);
        return null;
      }

      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });
      if (!mounted.current) return null;
      const next = { lat: position.coords.latitude, lng: position.coords.longitude };
      setCoords(next);
      setAccuracy(position.coords.accuracy ?? null);
      return next;
    } catch (err) {
      if (mounted.current) {
        setError(err instanceof Error ? err.message : 'Unable to determine your location.');
      }
      return null;
    } finally {
      if (mounted.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (requestOnMount) void request();
  }, [requestOnMount, request]);

  return { coords, accuracyMeters, loading, error, permission, request, setCoords };
}

export interface LocationSuggestion {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
}

/** Debounced Geoapify autocomplete (through the MEDASTER backend) for city/PIN search. */
export function useLocationSearch(minChars = 3) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<LocationSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    const text = query.trim();
    if (text.length < minChars) {
      setResults([]);
      setLoading(false);
      setError(null);
      return;
    }
    setLoading(true);
    timer.current = setTimeout(async () => {
      try {
        const res = await api.searchLocations({ text, limit: 6 });
        setResults(res);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Location search failed.');
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 350);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [query, minChars]);

  return { query, setQuery, results, loading, error };
}
