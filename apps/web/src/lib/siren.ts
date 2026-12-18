'use client';

/**
 * Emergency siren used by the desktop SOS console.
 *
 * Plays the bundled danger sound effect (`public/sounds/danger.mp3`) on loop and
 * falls back to a synthesised wail if the asset cannot start. Browsers require a
 * user gesture before audio can start, which is satisfied because the siren is
 * always triggered by a button press.
 */
export const SIREN_OPTIONS = [
  { id: 'classic', label: 'Classic wail', low: 620, high: 1180, wave: 'sawtooth' as OscillatorType, speed: 1.6 },
  { id: 'pulse', label: 'Rapid pulse', low: 720, high: 1320, wave: 'square' as OscillatorType, speed: 3.2 },
  { id: 'deep', label: 'Deep alarm', low: 420, high: 820, wave: 'triangle' as OscillatorType, speed: 1.1 },
  { id: 'alert', label: 'Sharp alert', low: 880, high: 1580, wave: 'sawtooth' as OscillatorType, speed: 2.4 },
] as const;

export type SirenId = (typeof SIREN_OPTIONS)[number]['id'];

/** Bundled emergency sound effect served from the web `public/` folder. */
const DANGER_SOUND_URL = '/sounds/danger.mp3';

class SirenPlayer {
  private audio: HTMLAudioElement | null = null;
  private ctx: AudioContext | null = null;
  private carrier: OscillatorNode | null = null;
  private lfo: OscillatorNode | null = null;
  private gain: GainNode | null = null;

  /** Returns false only when neither the sound file nor the synthesiser starts. */
  start(sirenId: string, volume = 0.6): boolean {
    this.stop();

    // Preferred: the bundled danger sound effect.
    try {
      if (typeof window !== 'undefined') {
        const audio = new Audio(DANGER_SOUND_URL);
        audio.loop = true;
        audio.volume = Math.min(1, Math.max(0, volume));
        this.audio = audio;
        const play = audio.play();
        if (play && typeof play.catch === 'function') {
          play.catch(() => {
            // Playback/asset failure — fall back to a synthesised siren.
            if (this.audio === audio) {
              this.audio = null;
              this.startSynth(sirenId, volume);
            }
          });
        }
        return true;
      }
    } catch {
      /* fall through to the synthesiser */
    }
    return this.startSynth(sirenId, volume);
  }

  /** Synthesised fallback used when the sound asset cannot play. */
  private startSynth(sirenId: string, volume: number): boolean {
    const spec = SIREN_OPTIONS.find((s) => s.id === sirenId) ?? SIREN_OPTIONS[0];
    try {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return false;

      const ctx = new Ctor();
      this.ctx = ctx;

      const gain = ctx.createGain();
      gain.gain.value = 0;
      gain.connect(ctx.destination);
      this.gain = gain;

      const carrier = ctx.createOscillator();
      carrier.type = spec.wave;
      carrier.frequency.value = spec.low;
      carrier.connect(gain);
      this.carrier = carrier;

      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = spec.speed;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = (spec.high - spec.low) / 2;
      lfo.connect(lfoGain);
      lfoGain.connect(carrier.frequency);
      this.lfo = lfo;

      carrier.start();
      lfo.start();
      gain.gain.linearRampToValueAtTime(volume, ctx.currentTime + 0.12);
      return true;
    } catch {
      return false;
    }
  }

  stop(): void {
    try {
      if (this.audio) {
        this.audio.pause();
        this.audio.currentTime = 0;
      }
    } catch {
      /* ignore */
    }
    this.audio = null;

    try {
      if (this.gain && this.ctx) {
        this.gain.gain.cancelScheduledValues(this.ctx.currentTime);
        this.gain.gain.setValueAtTime(0, this.ctx.currentTime);
      }
      this.carrier?.stop();
      this.lfo?.stop();
      void this.ctx?.close();
    } catch {
      /* already stopped */
    } finally {
      this.carrier = null;
      this.lfo = null;
      this.gain = null;
      this.ctx = null;
    }
  }
}

export const siren = new SirenPlayer();

/** Short confirmation blip — used for countdown ticks and cancellations. */
export function blip(frequency = 880, durationMs = 110): void {
  try {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = frequency;
    gain.gain.value = 0.05;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + durationMs / 1000);
    setTimeout(() => void ctx.close(), durationMs + 120);
  } catch {
    /* non-fatal */
  }
}
