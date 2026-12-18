import { useEffect, useState } from 'react';
import { useRouter } from 'expo-router';
import type { EmergencyProfile } from '@medaster/shared-types';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useShakeDetector } from '@/lib/shake';

/**
 * Watches for abnormal motion while the SOS feature is enabled and the app is
 * in the foreground. When a configured motion pattern is detected it opens the
 * emergency countdown.
 *
 * Motion monitoring when the app is closed or the phone is locked is limited by
 * the operating system, so a manual SOS trigger is always available too.
 */
export function ShakeWatcher() {
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const [profile, setProfile] = useState<EmergencyProfile | null>(null);

  useEffect(() => {
    if (!isAuthenticated) {
      setProfile(null);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const p = await api.getEmergencyProfile();
        if (!cancelled) setProfile(p);
      } catch {
        if (!cancelled) setProfile(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]);

  const enabled = Boolean(isAuthenticated && profile?.featureEnabled && profile?.setupCompletedAt);

  useShakeDetector({
    enabled,
    sensitivity: profile?.sensitivity ?? 'MEDIUM',
    onDetected: () => {
      router.push('/emergency/countdown?mode=SHAKE_DETECTED');
    },
  });

  return null;
}
