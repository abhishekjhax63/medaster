import Constants from 'expo-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { MedasterApiError, MedasterClient } from '@medaster/api-client';

const TOKEN_KEY = 'medaster.token';

let currentToken: string | null = null;
let onUnauthorizedHandler: (() => void) | null = null;

/**
 * Resolve the API base URL. Prefers EXPO_PUBLIC_API_URL (set in the mobile
 * .env) and falls back to the value shipped in app.json `extra.apiUrl`.
 */
export function resolveApiUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL;
  if (fromEnv) return fromEnv;
  const extra = Constants.expoConfig?.extra as { apiUrl?: string } | undefined;
  return extra?.apiUrl ?? 'http://localhost:4000';
}

export const api = new MedasterClient({
  baseUrl: resolveApiUrl(),
  getToken: () => currentToken,
  onUnauthorized: () => onUnauthorizedHandler?.(),
});

/** Called by the auth provider so a 401 can clear the session. */
export function setUnauthorizedHandler(fn: (() => void) | null) {
  onUnauthorizedHandler = fn;
}

export async function loadStoredToken(): Promise<string | null> {
  const token = await AsyncStorage.getItem(TOKEN_KEY);
  currentToken = token;
  return token;
}

export async function setStoredToken(token: string | null): Promise<void> {
  currentToken = token;
  if (token) await AsyncStorage.setItem(TOKEN_KEY, token);
  else await AsyncStorage.removeItem(TOKEN_KEY);
}

export function getStoredToken(): string | null {
  return currentToken;
}

/** Turn any thrown value into a human-readable, non-technical message. */
export function errorMessage(err: unknown): string {
  if (err instanceof MedasterApiError) {
    if (err.code === 'NETWORK_ERROR') {
      return 'Unable to reach the MEDASTER service. Check your internet connection and try again.';
    }
    return err.message;
  }
  if (err instanceof Error) return err.message;
  return 'Something went wrong. Please try again.';
}
