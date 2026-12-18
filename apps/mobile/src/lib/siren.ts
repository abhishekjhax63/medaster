import { Audio, type AVPlaybackStatus } from 'expo-av';
import * as Haptics from 'expo-haptics';
import { Platform, Vibration } from 'react-native';

/**
 * Siren configuration system.
 *
 * The audio for each siren can be supplied later without touching any screen
 * logic: register a bundled asset against the siren id in `SIREN_SOURCES`.
 * When no audio asset is registered MEDASTER still alerts the user with a
 * vibration pattern (which always works), and the UI is told that audio is
 * unavailable so it never claims the siren played.
 */
export interface SirenOption {
  id: string;
  label: string;
  description: string;
}

export const SIREN_OPTIONS: SirenOption[] = [
  { id: 'classic', label: 'Classic siren', description: 'Continuous rising and falling wail.' },
  { id: 'pulse', label: 'Pulse', description: 'Short repeating beeps — good in quiet places.' },
  { id: 'deep', label: 'Deep tone', description: 'Low, penetrating tone that carries far.' },
  { id: 'alert', label: 'Alert', description: 'Sharp, attention-grabbing triple beep.' },
];

/**
 * Bundled danger sound effect used for every siren option. The countdown screen
 * still reports whether audio actually started, so the UI never claims a sound
 * played when it did not.
 */
const DANGER_SOUND = require('../../assets/sounds/danger.mp3') as number;

/** Map of siren id -> bundled audio module. */
export const SIREN_SOURCES: Record<string, number | { uri: string } | undefined> = {
  classic: DANGER_SOUND,
  pulse: DANGER_SOUND,
  deep: DANGER_SOUND,
  alert: DANGER_SOUND,
};

/** Vibration patterns per siren (milliseconds), used when audio is unavailable. */
const VIBRATION_PATTERNS: Record<string, number[]> = {
  classic: [0, 700, 400, 700, 400],
  pulse: [0, 200, 200, 200, 200],
  deep: [0, 1000, 500],
  alert: [0, 150, 100, 150, 100, 150],
};

export function sirenHasAudio(id: string): boolean {
  return Boolean(SIREN_SOURCES[id]);
}

export class SirenController {
  private sound: Audio.Sound | null = null;
  private currentId: string | null = null;
  private vibrationTimer: ReturnType<typeof setInterval> | null = null;

  /** Starts the alert. Returns true when audio is actually playing. */
  async start(id: string, volume = 1): Promise<boolean> {
    await this.stop();
    this.currentId = id;
    this.startVibration(id);

    const source = SIREN_SOURCES[id];
    if (!source) return false;

    try {
      const { sound } = await Audio.Sound.createAsync(
        typeof source === 'number' ? source : { uri: source.uri },
        { shouldPlay: true, isLooping: true, volume },
      );
      this.sound = sound;
      return true;
    } catch {
      return false;
    }
  }

  private startVibration(id: string) {
    const pattern = VIBRATION_PATTERNS[id] ?? VIBRATION_PATTERNS.classic;
    const fire = () => {
      try {
        Vibration.vibrate(pattern);
      } catch {
        // Vibration can be unavailable on some simulators — never fatal.
      }
    };
    fire();
    const cycle = pattern.reduce((sum, ms) => sum + ms, 0) || 1500;
    this.vibrationTimer = setInterval(fire, cycle);
  }

  /** A single confirmation blip — used for the final countdown seconds. */
  async blip(style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Heavy) {
    try {
      await Haptics.impactAsync(style);
    } catch {
      // Haptics are optional.
    }
  }

  async stop(): Promise<void> {
    if (this.vibrationTimer) {
      clearInterval(this.vibrationTimer);
      this.vibrationTimer = null;
    }
    try {
      Vibration.cancel();
    } catch {
      // ignore
    }
    const sound = this.sound;
    this.sound = null;
    this.currentId = null;
    if (sound) {
      try {
        await sound.stopAsync();
      } catch {
        // ignore
      }
      await sound.unloadAsync().catch(() => undefined);
    }
  }

  get activeId(): string | null {
    return this.currentId;
  }
}

/** Play a one-off system-level success feedback where supported. */
export async function successFeedback() {
  if (Platform.OS === 'ios') {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
  } else {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
  }
}

export type { AVPlaybackStatus };
