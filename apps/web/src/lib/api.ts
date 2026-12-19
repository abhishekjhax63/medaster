import { createMedasterClient, MedasterApiError } from '@medaster/api-client';
import { isSandboxActive, sandboxFetch } from './sandbox';

// Browser requests are made same-origin (`/api/v1/...`) and proxied to the API
// by the Next.js rewrite in next.config.mjs. This avoids mixed-content /
// private-network blocking when the site is served over HTTPS. Override with
// NEXT_PUBLIC_API_URL to point directly at an absolute API origin.
export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? '';
export const MAPS_API_KEY = process.env.NEXT_PUBLIC_MAPS_API_KEY ?? '';
export const TOKEN_KEY = 'medaster.token';
export const DEMO_KEY = 'medaster.demo';

/** Read the persisted access token (browser only). */
export function getStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (typeof window === 'undefined') return;
  if (token) window.localStorage.setItem(TOKEN_KEY, token);
  else window.localStorage.removeItem(TOKEN_KEY);
}

/** True while the browser holds an isolated Hackathon Demo session. */
export function getStoredDemo(): boolean {
  if (typeof window === 'undefined') return false;
  return window.localStorage.getItem(DEMO_KEY) === '1';
}

export function setStoredDemo(demo: boolean): void {
  if (typeof window === 'undefined') return;
  if (demo) window.localStorage.setItem(DEMO_KEY, '1');
  else window.localStorage.removeItem(DEMO_KEY);
}

/**
 * Single shared, typed API client. The token is read lazily from localStorage
 * on every request so no React re-render is required to stay authenticated.
 */
export const api = createMedasterClient({
  baseUrl: API_URL,
  getToken: getStoredToken,
  // While an isolated sandbox session is active, every request is served from
  // the in-browser demonstration layer — never the network. See `sandbox.ts`.
  fetchImpl: (input, init) => (isSandboxActive() ? sandboxFetch(input, init) : fetch(input, init)),
  isSandbox: isSandboxActive,
  onUnauthorized: () => {
    setStoredToken(null);
    if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/login')) {
      window.location.assign('/login?reason=session-expired');
    }
  },
});

export { MedasterApiError };

/** Human-readable message from any thrown error. */
export function errorMessage(err: unknown): string {
  if (err instanceof MedasterApiError) {
    if (err.code === 'NETWORK_ERROR') {
      return 'Cannot reach the MEDASTER service. Make sure the API server is running.';
    }
    return err.message;
  }
  if (err instanceof Error) return err.message;
  return 'Something went wrong. Please try again.';
}
