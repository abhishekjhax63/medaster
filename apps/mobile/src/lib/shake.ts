import { useEffect, useMemo, useRef, useState } from 'react';
import { Accelerometer } from 'expo-sensors';
import type { SensorSensitivity } from '@medaster/shared-types';

/**
 * Accelerometer-based abnormal-motion detection.
 *
 * The detector intentionally ignores everyday movement:
 *  - a moving baseline (EMA) absorbs slow motion such as walking,
 *  - a spike must exceed a sensitivity threshold *and* repeat several times
 *    inside a short window, so a single bump never fires,
 *  - a cool-down period after a detection prevents duplicate alerts,
 *  - a debounce ignores samples arriving faster than the sampling interval.
 *
 * This runs while the app is in the foreground. Continuous monitoring when the
 * app is backgrounded is limited by the OS (see the in-app platform note).
 */

const SAMPLE_INTERVAL_MS = 80;
const SPIKE_WINDOW_MS = 900;
const COOLDOWN_MS = 6000;

interface SensitivityProfile {
  /** Minimum magnitude deviation from the moving baseline, in g. */
  threshold: number;
  /** Number of spikes required inside the window. */
  requiredSpikes: number;
}

const PROFILES: Record<SensorSensitivity, SensitivityProfile> = {
  HIGH: { threshold: 0.9, requiredSpikes: 3 },
  MEDIUM: { threshold: 1.3, requiredSpikes: 4 },
  LOW: { threshold: 1.9, requiredSpikes: 5 },
};

export interface MotionLogEntry {
  at: number;
  magnitude: number;
  peakDeviation: number;
}

export interface ShakeDetectorState {
  available: boolean;
  calibrating: boolean;
  baseline: number;
  lastDetectionAt: number | null;
  log: MotionLogEntry[];
  /** Trigger a calibration pass (hold the phone steady). */
  calibrate: () => Promise<void>;
}

export interface UseShakeDetectorOptions {
  enabled: boolean;
  sensitivity: SensorSensitivity;
  onDetected: (meta: { magnitude: number; peakDeviation: number; at: number }) => void;
}

export function useShakeDetector({
  enabled,
  sensitivity,
  onDetected,
}: UseShakeDetectorOptions): ShakeDetectorState {
  const [available, setAvailable] = useState(true);
  const [baseline, setBaseline] = useState(1);
  const [calibrating, setCalibrating] = useState(false);
  const [lastDetectionAt, setLastDetectionAt] = useState<number | null>(null);
  const [log, setLog] = useState<MotionLogEntry[]>([]);

  const baselineRef = useRef(1);
  const spikesRef = useRef<number[]>([]);
  const lastSampleRef = useRef(0);
  const cooldownUntilRef = useRef(0);
  const onDetectedRef = useRef(onDetected);
  onDetectedRef.current = onDetected;

  const profile = useMemo(() => PROFILES[sensitivity] ?? PROFILES.MEDIUM, [sensitivity]);

  useEffect(() => {
    let subscription: { remove: () => void } | null = null;
    let cancelled = false;

    void (async () => {
      const isAvailable = await Accelerometer.isAvailableAsync().catch(() => false);
      if (cancelled) return;
      setAvailable(isAvailable);
      if (!isAvailable || !enabled) return;

      Accelerometer.setUpdateInterval(SAMPLE_INTERVAL_MS);
      subscription = Accelerometer.addListener(({ x, y, z }) => {
        const now = Date.now();
        if (now - lastSampleRef.current < SAMPLE_INTERVAL_MS - 5) return; // debounce
        lastSampleRef.current = now;

        const magnitude = Math.sqrt(x * x + y * y + z * z);
        // Moving baseline absorbs slow, normal movement.
        const nextBaseline = baselineRef.current * 0.9 + magnitude * 0.1;
        baselineRef.current = nextBaseline;
        const deviation = Math.abs(magnitude - nextBaseline);

        if (deviation >= profile.threshold) {
          spikesRef.current = [...spikesRef.current, now].filter((t) => now - t <= SPIKE_WINDOW_MS);
          if (spikesRef.current.length >= profile.requiredSpikes && now > cooldownUntilRef.current) {
            cooldownUntilRef.current = now + COOLDOWN_MS;
            spikesRef.current = [];
            setLastDetectionAt(now);
            setLog((prev) =>
              [{ at: now, magnitude, peakDeviation: deviation }, ...prev].slice(0, 20),
            );
            onDetectedRef.current({ magnitude, peakDeviation: deviation, at: now });
          }
        } else {
          spikesRef.current = spikesRef.current.filter((t) => now - t <= SPIKE_WINDOW_MS);
        }
      });
    })();

    return () => {
      cancelled = true;
      subscription?.remove();
    };
  }, [enabled, profile]);

  const calibrate = useMemo(
    () => async () => {
      setCalibrating(true);
      const startedAt = Date.now();
      let sum = 0;
      let samples = 0;
      const sub = Accelerometer.addListener(({ x, y, z }) => {
        sum += Math.sqrt(x * x + y * y + z * z);
        samples += 1;
      });
      await new Promise((resolve) => setTimeout(resolve, 1500));
      sub.remove();
      if (samples > 0) {
        const avg = sum / samples;
        baselineRef.current = avg;
        setBaseline(avg);
      }
      setCalibrating(false);
      // Keep a minimum calibration time so the UI reads consistently.
      const elapsed = Date.now() - startedAt;
      if (elapsed < 1400) await new Promise((resolve) => setTimeout(resolve, 1400 - elapsed));
    },
    [],
  );

  return { available, calibrating, baseline, lastDetectionAt, log, calibrate };
}
