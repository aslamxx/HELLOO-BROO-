import type { AeonPedestalMode } from '../../types/eon';

/**
 * Procedural Web Audio UI synthesis engine for AEON.
 * Generates zero-asset, ultra-clean crystalline ticks, mic engagement chimes,
 * and ascending memory-absorbed shimmers while strictly respecting the UI SFX mute setting.
 */
class AeonSoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  setMuted(muted: boolean) {
    this.muted = muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  /**
   * Subtle tactile harmonic tick tuned to each conversational mode:
   * - pulse: crisp high-definition cyan double-ping
   * - unknot: warm reflective violet fifth chime
   * - spark: bright exploratory magenta rising triad micro-arpeggio
   */
  playMoodTick(mode: AeonPedestalMode) {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.08, now);
    master.connect(ctx.destination);

    if (mode === 'pulse') {
      this.tone(ctx, master, 'sine', 880, 1174.66, now, 0.085, 0.55);
      this.tone(ctx, master, 'triangle', 1760, 1760, now + 0.015, 0.055, 0.22);
    } else if (mode === 'unknot') {
      this.tone(ctx, master, 'sine', 440, 440, now, 0.16, 0.45);
      this.tone(ctx, master, 'sine', 659.25, 659.25, now + 0.03, 0.17, 0.32);
    } else {
      // spark
      this.tone(ctx, master, 'sine', 587.33, 659.25, now, 0.09, 0.38);
      this.tone(ctx, master, 'triangle', 880, 1174.66, now + 0.04, 0.11, 0.34);
      this.tone(ctx, master, 'sine', 1318.5, 1396.9, now + 0.075, 0.12, 0.24);
    }
  }

  /**
   * Tactile mic-engagement harmonic sweep played when clicking Start Talking or a Memory Spark.
   */
  playMicEngage() {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.09, now);
    master.connect(ctx.destination);

    this.tone(ctx, master, 'sine', 392.0, 587.33, now, 0.14, 0.48);
    this.tone(ctx, master, 'sine', 587.33, 880.0, now + 0.055, 0.16, 0.36);
    this.tone(ctx, master, 'triangle', 1174.66, 1318.5, now + 0.095, 0.12, 0.18);
  }

  /**
   * ~1.1s ascending ethereal crystal shimmer synced with the Return-Visit Memory Absorbed filament.
   */
  playMemoryShimmer() {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.085, now);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1600, now);
    filter.frequency.exponentialRampToValueAtTime(4800, now + 0.55);
    filter.frequency.exponentialRampToValueAtTime(2200, now + 1.15);

    master.connect(filter);
    filter.connect(ctx.destination);

    // Ascending pentatonic crystalline overtones spanning ~1.1s
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.11;
      const dur = 0.48 + idx * 0.04;
      this.tone(ctx, master, 'sine', freq, freq * 1.006, start, dur, 0.24 - idx * 0.015);
      this.tone(ctx, master, 'triangle', freq * 2, freq * 2.01, start + 0.02, dur * 0.7, 0.07);
    });
  }

  private tone(
    ctx: AudioContext,
    dest: AudioNode,
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    startTime: number,
    durationSec: number,
    peakGain: number
  ) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, startFreq), startTime);
    if (Math.abs(endFreq - startFreq) > 0.5) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), startTime + durationSec);
    }

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(Math.max(0.0002, peakGain), startTime + Math.min(0.022, durationSec * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(startTime);
    osc.stop(startTime + durationSec + 0.03);
  }
}

export const aeonSoundEngine = new AeonSoundEngine();
