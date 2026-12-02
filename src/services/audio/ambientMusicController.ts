import type { AmbientTrackId } from '../../types/eon';

export type MusicDuckState = 'normal' | 'listening' | 'speaking';
export type MusicDuckMode = 'duck' | 'pause';

export interface AmbientTrackMeta {
  id: AmbientTrackId;
  name: string;
  subtitle: string;
  mood: string;
  accentHex: string;
}

export const AMBIENT_TRACKS: AmbientTrackMeta[] = [
  {
    id: 'neural_cosmos',
    name: 'Neural Cosmos',
    subtitle: 'Deep Cosmic Ambient',
    mood: 'Expansive obsidian sub-drones & iridescent pads',
    accentHex: '#22D3EE',
  },
  {
    id: 'cybernetic_intelligence',
    name: 'Cybernetic Intelligence',
    subtitle: 'Restrained Synthwave',
    mood: 'Controlled analog pulse & nocturnal arpeggios',
    accentHex: '#8B5CF6',
  },
  {
    id: 'celestial_realm',
    name: 'Celestial Realm',
    subtitle: 'Ethereal',
    mood: 'Luminous Lydian harmonic choir & crystal chimes',
    accentHex: '#67E8F9',
  },
  {
    id: 'intelligence_core',
    name: 'Intelligence Core',
    subtitle: 'Minimal Technological',
    mood: 'Precision micro-pulses & glass FM resonances',
    accentHex: '#E040A0',
  },
  {
    id: 'spatial_architecture',
    name: 'Spatial Architecture',
    subtitle: 'Precise Electronic',
    mood: 'Geometric fifths, velvet bass & clean harmonics',
    accentHex: '#B4F82A',
  },
];

type InternalTrackKey = AmbientTrackId | 'awakening_intro';

interface ActiveSoundscapeHandle {
  key: InternalTrackKey;
  bus: GainNode;
  stop: () => void;
}

export interface AmbientMusicCallbacks {
  onPlaybackStateChange?: (info: {
    isPlaying: boolean;
    autoplayBlocked: boolean;
    activeKey: InternalTrackKey | null;
  }) => void;
}

/**
 * Single shared Web Audio generative soundscape engine for HELLO EON.
 * Synthesizes the separate Awakening Intro motif plus all 5 seamlessly looping
 * environment soundscapes with click-free crossfading, independent volume/mute,
 * browser autoplay recovery, and voice-aware auto-ducking.
 */
export class AmbientMusicController {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private duckGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;

  private activeHandle: ActiveSoundscapeHandle | null = null;
  private fadingHandles = new Set<ActiveSoundscapeHandle>();

  private currentTrack: AmbientTrackId = 'neural_cosmos';
  private desiredKey: InternalTrackKey | null = null;
  private playing = false;
  private volume = 0.42;
  private muted = false;
  private duckState: MusicDuckState = 'normal';
  private duckMode: MusicDuckMode = 'duck';
  private autoplayBlocked = false;
  private gestureBound = false;
  private unlockCleanup: (() => void) | null = null;
  private fadeTimers = new Set<number>();
  private disposed = false;

  private callbacks: AmbientMusicCallbacks;

  constructor(callbacks: AmbientMusicCallbacks = {}) {
    this.callbacks = callbacks;
  }

  private emitState() {
    this.callbacks.onPlaybackStateChange?.({
      isPlaying: this.playing && !this.autoplayBlocked,
      autoplayBlocked: this.autoplayBlocked,
      activeKey: this.activeHandle?.key ?? this.desiredKey,
    });
  }

  private ensureContext(): AudioContext | null {
    if (this.disposed || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;

      const ctx = new AudioCtx();
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -16;
      compressor.knee.value = 18;
      compressor.ratio.value = 3.5;
      compressor.attack.value = 0.02;
      compressor.release.value = 0.25;

      const duckGain = ctx.createGain();
      duckGain.gain.value = this.computeDuckTarget();

      const masterGain = ctx.createGain();
      masterGain.gain.value = this.muted ? 0.0001 : this.volume * 0.45;

      compressor.connect(duckGain);
      duckGain.connect(masterGain);
      masterGain.connect(ctx.destination);

      this.ctx = ctx;
      this.compressor = compressor;
      this.duckGain = duckGain;
      this.masterGain = masterGain;
    }
    return this.ctx;
  }

  private bindAutoplayUnlockListener() {
    if (this.gestureBound || this.disposed || typeof window === 'undefined') return;
    this.gestureBound = true;
    const cleanup = () => {
      window.removeEventListener('pointerdown', onGesture, true);
      window.removeEventListener('keydown', onGesture, true);
      window.removeEventListener('touchstart', onGesture, true);
      this.gestureBound = false;
      this.unlockCleanup = null;
    };
    const onGesture = () => {
      cleanup();
      void this.unlockAudio();
    };
    this.unlockCleanup = cleanup;
    window.addEventListener('pointerdown', onGesture, true);
    window.addEventListener('keydown', onGesture, true);
    window.addEventListener('touchstart', onGesture, true);
  }

  private async tryResumeWithTimeout(ctx: AudioContext, timeoutMs = 260): Promise<boolean> {
    if (ctx.state === 'running') return true;
    let timerId: number | undefined;
    try {
      await Promise.race([
        ctx.resume(),
        new Promise<void>((resolve) => {
          timerId = window.setTimeout(resolve, timeoutMs);
        }),
      ]);
    } catch {
      return false;
    } finally {
      if (timerId !== undefined) {
        window.clearTimeout(timerId);
      }
    }
    return (ctx.state as AudioContextState) === 'running';
  }

  async unlockAudio(): Promise<boolean> {
    if (this.disposed) return false;
    const ctx = this.ensureContext();
    if (!ctx) return false;

    const unlocked = await this.tryResumeWithTimeout(ctx, 350);
    this.autoplayBlocked = !unlocked;
    if (!unlocked) {
      this.bindAutoplayUnlockListener();
    } else if (this.playing && this.desiredKey && !this.activeHandle) {
      this.crossfadeTo(this.desiredKey, 1.2);
    }
    this.emitState();
    return unlocked;
  }

  private computeDuckTarget(): number {
    if (this.duckState === 'listening') return 0.12;
    if (this.duckState === 'speaking') return this.duckMode === 'pause' ? 0.0001 : 0.075;
    return 1.0;
  }

  private applyMasterVolume() {
    if (!this.ctx || !this.masterGain) return;
    const target = this.muted || !this.playing ? 0.0001 : Math.max(0.0001, this.volume * 0.45);
    this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
  }

  private applyDucking() {
    if (!this.ctx || !this.duckGain) return;
    const target = this.computeDuckTarget();
    const tc = this.duckState === 'normal' ? 0.45 : 0.14;
    this.duckGain.gain.setTargetAtTime(target, this.ctx.currentTime, tc);
  }

  setVolume(volume: number) {
    this.volume = Math.max(0, Math.min(1, volume));
    this.applyMasterVolume();
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    this.applyMasterVolume();
  }

  setDuckMode(mode: MusicDuckMode) {
    this.duckMode = mode;
    this.applyDucking();
  }

  setVoiceDuckState(state: MusicDuckState) {
    if (this.duckState === state) return;
    this.duckState = state;
    this.applyDucking();
  }

  async startIntroTheme(): Promise<boolean> {
    this.playing = true;
    this.desiredKey = 'awakening_intro';
    const ctx = this.ensureContext();
    if (!ctx) return false;

    const running = await this.tryResumeWithTimeout(ctx, 240);
    if (!running) {
      this.autoplayBlocked = true;
      this.bindAutoplayUnlockListener();
      this.emitState();
      return false;
    }

    this.autoplayBlocked = false;
    this.applyMasterVolume();
    this.crossfadeTo('awakening_intro', 0.9);
    this.emitState();
    return true;
  }

  transitionIntroToEnvironment(trackId: AmbientTrackId, enabled: boolean) {
    this.currentTrack = trackId;
    if (!enabled) {
      this.stopAll(1.2);
      return;
    }
    this.playing = true;
    this.desiredKey = trackId;
    if (this.ctx?.state === 'running') {
      this.autoplayBlocked = false;
      this.applyMasterVolume();
      this.crossfadeTo(trackId, 1.8);
    } else {
      this.autoplayBlocked = true;
      this.bindAutoplayUnlockListener();
    }
    this.emitState();
  }

  async setTrack(trackId: AmbientTrackId, autoPlay = true) {
    this.currentTrack = trackId;
    if (!autoPlay && !this.playing) {
      this.desiredKey = trackId;
      return;
    }
    this.playing = true;
    this.desiredKey = trackId;
    const ok = await this.unlockAudio();
    if (ok) {
      this.applyMasterVolume();
      this.crossfadeTo(trackId, 1.4);
    }
    this.emitState();
  }

  async setPlaying(enabled: boolean) {
    this.playing = enabled;
    if (!enabled) {
      this.stopAll(0.75);
      this.emitState();
      return;
    }
    this.desiredKey = this.currentTrack;
    const ok = await this.unlockAudio();
    if (ok) {
      this.applyMasterVolume();
      this.crossfadeTo(this.currentTrack, 1.0);
    }
    this.emitState();
  }

  private stopAll(fadeSec: number) {
    this.playing = false;
    const ctx = this.ctx;
    if (this.activeHandle && ctx) {
      const h = this.activeHandle;
      this.activeHandle = null;
      this.fadeOutAndDispose(h, fadeSec);
    }
  }

  private fadeOutAndDispose(handle: ActiveSoundscapeHandle, fadeSec: number) {
    const ctx = this.ctx;
    if (!ctx) {
      handle.stop();
      return;
    }
    this.fadingHandles.add(handle);
    const now = ctx.currentTime;
    try {
      handle.bus.gain.cancelScheduledValues(now);
      handle.bus.gain.setValueAtTime(Math.max(0.0001, handle.bus.gain.value), now);
      handle.bus.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(0.08, fadeSec));
    } catch {
      // ignore ramp edge cases
    }
    const timerId = window.setTimeout(() => {
      this.fadeTimers.delete(timerId);
      handle.stop();
      this.fadingHandles.delete(handle);
    }, Math.round((fadeSec + 0.15) * 1000));
    this.fadeTimers.add(timerId);
  }

  private crossfadeTo(key: InternalTrackKey, fadeSec: number) {
    const ctx = this.ctx;
    const dest = this.compressor;
    if (!ctx || !dest) return;

    if (this.activeHandle && this.activeHandle.key === key) {
      return;
    }

    if (this.activeHandle) {
      this.fadeOutAndDispose(this.activeHandle, fadeSec);
      this.activeHandle = null;
    }

    const handle = this.buildSoundscape(ctx, dest, key);
    const now = ctx.currentTime;
    handle.bus.gain.setValueAtTime(0.0001, now);
    handle.bus.gain.exponentialRampToValueAtTime(1.0, now + Math.max(0.15, fadeSec));
    this.activeHandle = handle;
  }

  /**
   * Builds a rich, seamlessly looping procedural Web Audio graph for each of
   * HELLO EON's 5 environment tracks plus the separate Awakening Intro motif.
   */
  private buildSoundscape(
    ctx: AudioContext,
    destination: AudioNode,
    key: InternalTrackKey
  ): ActiveSoundscapeHandle {
    const bus = ctx.createGain();
    bus.gain.value = 0.0001;
    bus.connect(destination);

    const oscs: OscillatorNode[] = [];
    const timers = new Set<number>();
    const nodes: AudioNode[] = [bus];

    const trackNode = <T extends AudioNode>(n: T): T => {
      nodes.push(n);
      return n;
    };

    const spawnDrone = (
      freq: number,
      type: OscillatorType,
      gainVal: number,
      detuneCents = 0,
      target: AudioNode = bus
    ) => {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = freq;
      osc.detune.value = detuneCents;
      const g = trackNode(ctx.createGain());
      g.gain.value = gainVal;
      osc.connect(g);
      g.connect(target);
      osc.start();
      oscs.push(osc);
      return { osc, gain: g };
    };

    const spawnPluck = (
      freq: number,
      type: OscillatorType,
      peakGain: number,
      attackSec: number,
      decaySec: number,
      target: AudioNode
    ) => {
      if (this.disposed || ctx.state !== 'running') return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(peakGain, now + attackSec);
      env.gain.exponentialRampToValueAtTime(0.0001, now + attackSec + decaySec);
      osc.connect(env);
      env.connect(target);
      osc.onended = () => {
        try {
          osc.disconnect();
          env.disconnect();
        } catch {
          // ignore
        }
      };
      osc.start(now);
      osc.stop(now + attackSec + decaySec + 0.06);
    };

    // Shared warm delay feedback helper for spaciousness
    const createSpaceBus = (delaySec: number, feedback: number, filterHz: number) => {
      const input = trackNode(ctx.createGain());
      const dry = trackNode(ctx.createGain());
      const delay = trackNode(ctx.createDelay(1.5));
      delay.delayTime.value = delaySec;
      const fb = trackNode(ctx.createGain());
      fb.gain.value = feedback;
      const lp = trackNode(ctx.createBiquadFilter());
      lp.type = 'lowpass';
      lp.frequency.value = filterHz;

      input.connect(dry);
      dry.connect(bus);
      input.connect(delay);
      delay.connect(lp);
      lp.connect(fb);
      fb.connect(delay);
      lp.connect(bus);
      return input;
    };

    if (key === 'awakening_intro') {
      // Dramatic 7s cosmic awakening swell: deep obsidian D1 sub + rising D-minor-9 crystalline shimmer
      const lp = trackNode(ctx.createBiquadFilter());
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(160, ctx.currentTime);
      lp.frequency.exponentialRampToValueAtTime(2200, ctx.currentTime + 5.8);
      lp.Q.value = 2.4;
      lp.connect(bus);

      spawnDrone(55.0, 'sine', 0.34, 0, bus); // A1 sub foundation
      spawnDrone(110.0, 'sawtooth', 0.11, -7, lp);
      spawnDrone(164.81, 'triangle', 0.12, 6, lp); // E3
      spawnDrone(220.0, 'sine', 0.13, 0, lp); // A3
      spawnDrone(261.63, 'sine', 0.09, 5, lp); // C4
      spawnDrone(329.63, 'triangle', 0.08, -4, lp); // E4

      // Ascending shimmer chimes timed to face materialization & eye ignition
      const space = createSpaceBus(0.38, 0.48, 3200);
      const chimeNotes = [440, 523.25, 659.25, 880, 1046.5];
      chimeNotes.forEach((hz, i) => {
        const id = window.setTimeout(() => {
          timers.delete(id);
          spawnPluck(hz, 'sine', 0.09, 0.12, 2.4, space);
        }, 900 + i * 950);
        timers.add(id);
      });
    } else if (key === 'neural_cosmos') {
      // Deep Cosmic Ambient: C-minor-9 sweeping obsidian pad + slow celestial harmonics
      const lp = trackNode(ctx.createBiquadFilter());
      lp.type = 'lowpass';
      lp.frequency.value = 520;
      lp.Q.value = 1.6;
      lp.connect(bus);

      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.065;
      const lfoDepth = trackNode(ctx.createGain());
      lfoDepth.gain.value = 340;
      lfo.connect(lfoDepth);
      lfoDepth.connect(lp.frequency);
      lfo.start();
      oscs.push(lfo);

      spawnDrone(65.41, 'sine', 0.32, 0, bus); // C2 deep sub
      spawnDrone(130.81, 'sawtooth', 0.085, -8, lp);
      spawnDrone(196.0, 'sawtooth', 0.07, 7, lp); // G3
      spawnDrone(233.08, 'triangle', 0.09, -4, lp); // Bb3
      spawnDrone(293.66, 'sine', 0.075, 5, lp); // D4

      const space = createSpaceBus(0.52, 0.46, 2400);
      const notes = [392.0, 466.16, 523.25, 587.33, 783.99];
      let step = 0;
      const id = window.setInterval(() => {
        const hz = notes[(step * 2 + (step % 3)) % notes.length];
        spawnPluck(hz, 'sine', 0.065, 0.45, 3.6, space);
        step++;
      }, 3600);
      timers.add(id);
    } else if (key === 'cybernetic_intelligence') {
      // Restrained Synthwave: 92 BPM dark analog pulse + soft nocturnal arpeggio
      const padFilter = trackNode(ctx.createBiquadFilter());
      padFilter.type = 'lowpass';
      padFilter.frequency.value = 680;
      padFilter.connect(bus);

      spawnDrone(55.0, 'sawtooth', 0.11, -5, padFilter); // A1
      spawnDrone(110.0, 'triangle', 0.14, 4, padFilter);
      spawnDrone(164.81, 'sine', 0.09, 0, padFilter);

      const arpFilter = trackNode(ctx.createBiquadFilter());
      arpFilter.type = 'lowpass';
      arpFilter.frequency.value = 1450;
      arpFilter.Q.value = 2.0;
      const space = createSpaceBus(0.326, 0.38, 2200);
      arpFilter.connect(space);

      const bassSeq = [55.0, 55.0, 65.41, 49.0]; // A1 -> C2 -> G1
      const arpSeq = [220.0, 261.63, 329.63, 392.0, 329.63, 261.63, 293.66, 329.63];
      let step = 0;
      const stepMs = 326; // 8th note at ~92 BPM
      const id = window.setInterval(() => {
        const arpHz = arpSeq[step % arpSeq.length];
        spawnPluck(arpHz, 'triangle', 0.065, 0.015, 0.42, arpFilter);
        if (step % 2 === 0) {
          const bassHz = bassSeq[Math.floor(step / 8) % bassSeq.length];
          spawnPluck(bassHz, 'sawtooth', 0.12, 0.01, 0.38, padFilter);
        }
        step++;
      }, stepMs);
      timers.add(id);
    } else if (key === 'celestial_realm') {
      // Ethereal: Luminous F-Lydian harmonic choir + shimmering crystalline bells
      const choirFilter = trackNode(ctx.createBiquadFilter());
      choirFilter.type = 'lowpass';
      choirFilter.frequency.value = 1350;
      choirFilter.connect(bus);

      const vib = ctx.createOscillator();
      vib.frequency.value = 0.22;
      const vibGain = trackNode(ctx.createGain());
      vibGain.gain.value = 4.5;
      vib.connect(vibGain);
      vib.start();
      oscs.push(vib);

      const chord = [174.61, 220.0, 261.63, 329.63, 392.0, 493.88]; // Fmaj9#11
      chord.forEach((hz, idx) => {
        const d = spawnDrone(hz, 'sine', idx === 0 ? 0.16 : 0.075, (idx - 2.5) * 4, choirFilter);
        vibGain.connect(d.osc.detune);
      });

      const space = createSpaceBus(0.62, 0.55, 3600);
      const bells = [659.25, 783.99, 987.77, 1046.5, 1318.51];
      let idx = 0;
      const id = window.setInterval(() => {
        spawnPluck(bells[idx % bells.length], 'sine', 0.055, 0.18, 4.2, space);
        idx += 2;
      }, 2900);
      timers.add(id);
    } else if (key === 'intelligence_core') {
      // Minimal Technological: 112 BPM subtle micro-pulse + crisp glass harmonics
      spawnDrone(73.42, 'sine', 0.24, 0, bus); // D2 steady core
      spawnDrone(146.83, 'triangle', 0.075, 0, bus);

      const space = createSpaceBus(0.268, 0.34, 2800);
      const scale = [293.66, 329.63, 440.0, 523.25, 587.33, 659.25];
      let tick = 0;
      const id = window.setInterval(() => {
        if (tick % 4 === 0) {
          spawnPluck(146.83, 'sine', 0.1, 0.005, 0.22, bus);
        }
        if (tick % 2 === 0 || tick % 7 === 0) {
          const note = scale[(tick * 3) % scale.length];
          spawnPluck(note, 'sine', 0.055, 0.008, 0.55, space);
        }
        tick++;
      }, 268);
      timers.add(id);
    } else {
      // spatial_architecture: Precise Electronic geometric fifths & airy structured motion
      const lp = trackNode(ctx.createBiquadFilter());
      lp.type = 'lowpass';
      lp.frequency.value = 920;
      lp.Q.value = 1.4;
      lp.connect(bus);

      spawnDrone(82.41, 'sine', 0.26, 0, bus); // E2
      spawnDrone(123.47, 'triangle', 0.1, -3, lp); // B2
      spawnDrone(164.81, 'triangle', 0.085, 3, lp); // E3

      const space = createSpaceBus(0.41, 0.42, 2600);
      const motifs = [
        [246.94, 329.63, 493.88],
        [293.66, 369.99, 587.33],
        [220.0, 329.63, 440.0],
        [246.94, 369.99, 493.88],
      ];
      let bar = 0;
      const id = window.setInterval(() => {
        const triad = motifs[bar % motifs.length];
        triad.forEach((hz, i) => {
          const tId = window.setTimeout(() => {
            timers.delete(tId);
            spawnPluck(hz, 'triangle', 0.06, 0.03, 1.45, space);
          }, i * 190);
          timers.add(tId);
        });
        bar++;
      }, 2100);
      timers.add(id);
    }

    const stop = () => {
      timers.forEach((id) => {
        window.clearInterval(id);
        window.clearTimeout(id);
      });
      timers.clear();
      oscs.forEach((osc) => {
        try {
          osc.stop();
          osc.disconnect();
        } catch {
          // already stopped
        }
      });
      nodes.forEach((n) => {
        try {
          n.disconnect();
        } catch {
          // ignore
        }
      });
    };

    return { key, bus, stop };
  }

  dispose() {
    this.disposed = true;
    this.unlockCleanup?.();
    this.unlockCleanup = null;
    this.fadeTimers.forEach((id) => window.clearTimeout(id));
    this.fadeTimers.clear();
    this.activeHandle?.stop();
    this.activeHandle = null;
    this.fadingHandles.forEach((h) => h.stop());
    this.fadingHandles.clear();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.masterGain = null;
    this.duckGain = null;
    this.compressor = null;
  }
}
