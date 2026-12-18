import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type {
  LoginRequest,
  RegisterRequest,
  User,
  UserProfile,
} from '@medaster/shared-types';
import {
  api,
  loadStoredToken,
  setStoredToken,
  setUnauthorizedHandler,
} from './api';

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  ready: boolean;
  isAuthenticated: boolean;
  login: (body: LoginRequest) => Promise<void>;
  register: (body: RegisterRequest) => Promise<void>;
  requestOtp: (identifier: string, purpose?: 'LOGIN' | 'SIGNUP') => Promise<{ devCode?: string }>;
  verifyOtp: (identifier: string, code: string, purpose?: 'LOGIN' | 'SIGNUP') => Promise<void>;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const token = await loadStoredToken();
      if (!token) {
        if (!cancelled) setReady(true);
        return;
      }
      try {
        const me = await api.me();
        if (cancelled) return;
        setUser(me.user);
        setProfile(me.profile);
      } catch {
        await setStoredToken(null);
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null);
      setProfile(null);
      void setStoredToken(null);
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  const login = useCallback(async (body: LoginRequest) => {
    const res = await api.login(body);
    await setStoredToken(res.accessToken);
    setUser(res.user);
    setProfile(res.profile);
  }, []);

  const register = useCallback(async (body: RegisterRequest) => {
    const res = await api.register(body);
    await setStoredToken(res.accessToken);
    setUser(res.user);
    setProfile(res.profile);
  }, []);

  const requestOtp = useCallback(
    async (identifier: string, purpose: 'LOGIN' | 'SIGNUP' = 'LOGIN') => {
      const res = await api.requestOtp({ identifier, purpose });
      if (!res.sent && !res.devCode) {
        throw new Error('No OTP delivery provider is configured for this address. Use password sign-in or contact the platform administrator.');
      }
      return { devCode: res.devCode };
    },
    [],
  );

  const verifyOtp = useCallback(
    async (identifier: string, code: string, purpose: 'LOGIN' | 'SIGNUP' = 'LOGIN') => {
      const res = await api.verifyOtp({ identifier, code, purpose });
      await setStoredToken(res.accessToken);
      setUser(res.user);
      setProfile(res.profile);
    },
    [],
  );

  const refresh = useCallback(async () => {
    const me = await api.me();
    setUser(me.user);
    setProfile(me.profile);
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      // Signing out locally always succeeds, even if the server call fails.
    }
    await setStoredToken(null);
    setUser(null);
    setProfile(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      profile,
      ready,
      isAuthenticated: Boolean(user),
      login,
      register,
      requestOtp,
      verifyOtp,
      refresh,
      logout,
    }),
    [user, profile, ready, login, register, requestOtp, verifyOtp, refresh, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
