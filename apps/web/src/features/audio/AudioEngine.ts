/**
 * AudioEngine - Singleton managing Web Audio API for synthesized chess sounds.
 * Created on first user gesture (autoplay policy).
 * Sound specs per UI-SPEC §Audio & Motion.
 */

type SoundType = 'move' | 'capture' | 'check' | 'win' | 'blunder-buzz';

interface SoundSpec {
  type: OscillatorType;
  frequency: number | [number, number];
  duration: number; // seconds
  gain: number;
}

const SOUND_SPECS: Record<SoundType, SoundSpec> = {
  move: { type: 'sine', frequency: 440, duration: 0.08, gain: 0.1 },
  capture: { type: 'triangle', frequency: 220, duration: 0.12, gain: 0.2 },
  check: { type: 'square', frequency: 880, duration: 0.15, gain: 0.15 },
  win: { type: 'sine', frequency: [660, 880], duration: 0.3, gain: 0.2 },
  'blunder-buzz': { type: 'sawtooth', frequency: 110, duration: 0.2, gain: 0.15 },
};

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private gestureResolved = false;
  private blocked = false;

  async ensureContext(): Promise<void> {
    if (this.ctx || this.blocked) return;
    if (typeof window === 'undefined') return;

    try {
      const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioContextClass();

      // Resume if suspended (autoplay policy)
      if (this.ctx.state === 'suspended') {
        await this.ctx.resume();
      }

      this.gestureResolved = true;
    } catch {
      // AudioContext creation failed (blocked by autoplay policy)
      this.ctx = null;
      this.blocked = true;
    }
  }

  private createOscillator(spec: SoundSpec): void {
    if (!this.ctx || this.muted) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.type = spec.type;

    const now = this.ctx.currentTime;
    if (Array.isArray(spec.frequency)) {
      osc.frequency.setValueAtTime(spec.frequency[0], now);
      osc.frequency.exponentialRampToValueAtTime(spec.frequency[1], now + spec.duration);
    } else {
      osc.frequency.setValueAtTime(spec.frequency, now);
    }

    gain.gain.setValueAtTime(spec.gain, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + spec.duration);

    osc.start(now);
    osc.stop(now + spec.duration);
  }

  playSound(type: SoundType): void {
    if (this.muted || !this.ctx) return;

    const spec = SOUND_SPECS[type];
    if (!spec) return;

    this.createOscillator(spec);
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    if (typeof window !== 'undefined') {
      localStorage.setItem('chess.audioMuted', String(this.muted));
    }
    return this.muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  isBlocked(): boolean {
    return this.blocked;
  }

  initFromStorage(): void {
    if (typeof window !== 'undefined') {
      this.muted = localStorage.getItem('chess.audioMuted') === 'true';
    }
  }
}

// Singleton instance
export const audioEngine = new AudioEngine();