'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { GeoPoint } from '@medaster/shared-types';
import { api } from './api';

export interface LocationSuggestion {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
}

export interface UseGeolocationResult {
  coords: GeoPoint | null;
  accuracyMeters: number | null;
  loading: boolean;
  error: string | null;
  request: () => Promise<GeoPoint | null>;
  setCoords: (p: GeoPoint | null) => void;
}

/** Browser geolocation with a friendly error surface. */
export function useGeolocation(): UseGeolocationResult {
  const [coords, setCoords] = useState<GeoPoint | null>(null);
  const [accuracyMeters, setAccuracy] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const request = useCallback(() => {
    return new Promise<GeoPoint | null>((resolve) => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        setError('Geolocation is not supported by this browser.');
        resolve(null);
        return;
      }
      setLoading(true);
      setError(null);
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const point = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          setCoords(point);
          setAccuracy(pos.coords.accuracy ?? null);
          setLoading(false);
          resolve(point);
        },
        (err) => {
          setLoading(false);
          setError(
            err.code === err.PERMISSION_DENIED
              ? 'Location permission was denied. Enable it in your browser settings.'
              : 'Could not determine your location right now.',
          );
          resolve(null);
        },
        { enableHighAccuracy: true, timeout: 12_000, maximumAge: 60_000 },
      );
    });
  }, []);

  return { coords, accuracyMeters, loading, error, request, setCoords };
}

/** Debounced Geoapify-backed place autocomplete (via the MEDASTER location adapter). */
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
      setError(null);
      return;
    }
    timer.current = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const items = await api.searchLocations({ text, limit: 6 });
        setResults(items);
      } catch {
        setResults([]);
        setError('Location search is unavailable right now.');
      } finally {
        setLoading(false);
      }
    }, 320);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [query, minChars]);

  return { query, setQuery, results, loading, error, clear: () => setResults([]) };
}
