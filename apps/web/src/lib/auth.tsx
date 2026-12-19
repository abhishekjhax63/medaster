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
import { endSandbox, getSandboxSession, isSandboxActive, startSandbox } from './sandbox';

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  /** False until the initial session restore has completed. */
  ready: boolean;
  isAuthenticated: boolean;
  /** True while the current session is an isolated Hackathon Demo session. */
  isDemo: boolean;
  /**
   * True when the demo is running in the isolated client-side sandbox because
   * the backend API is unreachable. Sample data only — never real records.
   */
  isSandbox: boolean;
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
  const [isSandbox, setIsSandbox] = useState(false);

  const applySession = useCallback((res: AuthResponse, demo = false, sandbox = false) => {
    setStoredToken(res.accessToken);
    setStoredDemo(demo);
    setUser(res.user);
    setProfile(res.profile);
    setIsDemo(demo);
    setIsSandbox(sandbox);
  }, []);

  const refresh = useCallback(async () => {
    if (!getStoredToken()) {
      setUser(null);
      setProfile(null);
      return;
    }
    setIsSandbox(isSandboxActive());
    try {
      const me = await api.me();
      setUser(me.user);
      setProfile(me.profile);
    } catch {
      setStoredToken(null);
      setUser(null);
      setProfile(null);
      setIsSandbox(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const sandboxSession = getSandboxSession();
      if (sandboxSession) {
        // Restore the isolated sandbox session without touching the network.
        if (!cancelled) {
          setUser(sandboxSession.user);
          setProfile(sandboxSession.profile);
          setIsDemo(true);
          setIsSandbox(true);
        }
      } else if (getStoredToken()) {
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

  /**
   * Enter the Hackathon Demo. Tries the real demo endpoint first; if the
   * backend API is unreachable (or demo mode is disabled there) it falls back
   * to the isolated, client-side sandbox so the demo always works. The UI
   * clearly discloses which mode is active.
   */
  const enterDemo = useCallback(async () => {
    try {
      applySession(await api.demoLogin(), true, false);
    } catch {
      applySession(startSandbox(), true, true);
    }
  }, [applySession]);

  const demoLogin = enterDemo;

  const resetDemo = useCallback(async () => {
    endSandbox();
    try {
      await api.logout();
    } catch {
      /* ignore — the demo session is replaced regardless */
    }
    setStoredToken(null);
    await enterDemo();
  }, [enterDemo]);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      /* ignore — local session is cleared regardless */
    }
    endSandbox();
    setStoredToken(null);
    setStoredDemo(false);
    setUser(null);
    setProfile(null);
    setIsDemo(false);
    setIsSandbox(false);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      profile,
      ready,
      isAuthenticated: Boolean(user),
      isDemo,
      isSandbox,
      login,
      register,
      verifyOtp,
      demoLogin,
      resetDemo,
      logout,
      refresh,
    }),
    [user, profile, ready, isDemo, isSandbox, login, register, verifyOtp, demoLogin, resetDemo, logout, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
