'use client';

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
  AuthResponse,
  LoginRequest,
  OtpVerifyRequest,
  RegisterRequest,
  User,
  UserProfile,
} from '@medaster/shared-types';
import { api, errorMessage, getStoredDemo, getStoredToken, setStoredDemo, setStoredToken } from './api';

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  /** False until the initial session restore has completed. */
  ready: boolean;
  isAuthenticated: boolean;
  /** True while the current session is an isolated Hackathon Demo session. */
  isDemo: boolean;
  login: (body: LoginRequest) => Promise<void>;
  register: (body: RegisterRequest) => Promise<void>;
  verifyOtp: (body: OtpVerifyRequest) => Promise<void>;
  /** One-click Hackathon Demo Login — enters the isolated demo patient. */
  demoLogin: () => Promise<void>;
  /** Restart the demo from a clean session. */
  resetDemo: () => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [ready, setReady] = useState(false);
  const [isDemo, setIsDemo] = useState(false);

  const applySession = useCallback((res: AuthResponse, demo = false) => {
    setStoredToken(res.accessToken);
    setStoredDemo(demo);
    setUser(res.user);
    setProfile(res.profile);
    setIsDemo(demo);
  }, []);

  const refresh = useCallback(async () => {
    if (!getStoredToken()) {
      setUser(null);
      setProfile(null);
      return;
    }
    try {
      const me = await api.me();
      setUser(me.user);
      setProfile(me.profile);
    } catch {
      setStoredToken(null);
      setUser(null);
      setProfile(null);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (getStoredToken()) {
        setIsDemo(getStoredDemo());
        try {
          const me = await api.me();
          if (!cancelled) {
            setUser(me.user);
            setProfile(me.profile);
          }
        } catch {
          setStoredToken(null);
        }
      }
      if (!cancelled) setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(
    async (body: LoginRequest) => {
      try {
        applySession(await api.login(body));
      } catch (err) {
        throw new Error(errorMessage(err));
      }
    },
    [applySession],
  );

  const register = useCallback(
    async (body: RegisterRequest) => {
      try {
        applySession(await api.register(body));
      } catch (err) {
        throw new Error(errorMessage(err));
      }
    },
    [applySession],
  );

  const verifyOtp = useCallback(
    async (body: OtpVerifyRequest) => {
      try {
        applySession(await api.verifyOtp(body));
      } catch (err) {
        throw new Error(errorMessage(err));
      }
    },
    [applySession],
  );

  const demoLogin = useCallback(async () => {
    try {
      applySession(await api.demoLogin(), true);
    } catch (err) {
      throw new Error(errorMessage(err));
    }
  }, [applySession]);

  const resetDemo = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      /* ignore — the demo session is replaced regardless */
    }
    try {
      applySession(await api.demoLogin(), true);
    } catch (err) {
      setStoredToken(null);
      setStoredDemo(false);
      setUser(null);
      setProfile(null);
      setIsDemo(false);
      throw new Error(errorMessage(err));
    }
  }, [applySession]);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      /* ignore — local session is cleared regardless */
    }
    setStoredToken(null);
    setStoredDemo(false);
    setUser(null);
    setProfile(null);
    setIsDemo(false);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      profile,
      ready,
      isAuthenticated: Boolean(user),
      isDemo,
      login,
      register,
      verifyOtp,
      demoLogin,
      resetDemo,
      logout,
      refresh,
    }),
    [user, profile, ready, isDemo, login, register, verifyOtp, demoLogin, resetDemo, logout, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
