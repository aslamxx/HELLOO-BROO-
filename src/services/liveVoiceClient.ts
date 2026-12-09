import type {
  AudioSpectrumFrame,
  ConversationToneMode,
  EonVoiceName,
  VoiceSessionStatus,
} from '../types/eon';
import { MultiBandFftAnalyzer } from './audio/fftAnalyzer';

export interface LiveVoiceCallbacks {
  onStatusChange: (status: VoiceSessionStatus, detail?: string) => void;
  onInputTranscript: (text: string) => void;
  onOutputTranscript: (text: string) => void;
  onTurnComplete?: () => void;
  onToolCall: (call: { id?: string; name: string; args: Record<string, unknown> }) => void;
  onAudioSpectrum: (frame: AudioSpectrumFrame) => void;
}

function float32ToBase64Pcm16(float32: Float32Array): string {
  const buffer = new ArrayBuffer(float32.length * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < float32.length; i++) {
    const s = Math.max(-1, Math.min(1, float32[i]));
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64Pcm16ToFloat32(base64: string): Float32Array<ArrayBuffer> {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const sampleCount = Math.floor(bytes.byteLength / 2);
  const out = new Float32Array(new ArrayBuffer(sampleCount * 4));
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let i = 0; i < sampleCount; i++) {
    out[i] = view.getInt16(i * 2, true) / 32768;
  }
  return out;
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return buffer;
}

function downsampleTo16k(input: Float32Array, inputSampleRate: number): Float32Array {
  const targetRate = 16000;
  if (!inputSampleRate || inputSampleRate === targetRate || input.length === 0) {
    return input;
  }
  const ratio = inputSampleRate / targetRate;
  const outputLength = Math.max(1, Math.floor(input.length / ratio));
  const output = new Float32Array(outputLength);
  for (let i = 0; i < outputLength; i++) {
    const srcPos = i * ratio;
    const idx = Math.floor(srcPos);
    const nextIdx = Math.min(idx + 1, input.length - 1);
    const frac = srcPos - idx;
    output[i] = input[idx] * (1 - frac) + input[nextIdx] * frac;
  }
  return output;
}

async function tryResumeAudioContext(ctx: AudioContext, timeoutMs = 350): Promise<boolean> {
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

function createSafeAudioContext(preferredSampleRate?: number): AudioContext {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) {
    throw new Error('Web Audio API is not supported in this browser.');
  }
  if (preferredSampleRate) {
    try {
      return new AudioCtx({ sampleRate: preferredSampleRate });
    } catch {
      // Safari / mobile browsers may reject non-native hardware sample rates
    }
  }
  return new AudioCtx();
}

export class LiveVoiceClient {
  private ws: WebSocket | null = null;
  private inputCtx: AudioContext | null = null;
  private outputCtx: AudioContext | null = null;
  private outputGain: GainNode | null = null;
  private inputAnalyser: AnalyserNode | null = null;
  private outputAnalyser: AnalyserNode | null = null;
  private inputFft: MultiBandFftAnalyzer | null = null;
  private outputFft: MultiBandFftAnalyzer | null = null;
  private mediaStream: MediaStream | null = null;
  private workletNode: AudioWorkletNode | null = null;
  private fallbackProcessor: ScriptProcessorNode | null = null;
  private silentSinkGain: GainNode | null = null;
  private activeSources = new Set<AudioBufferSourceNode>();
  private nextStartTime = 0;
  private levelRaf = 0;
  private callbacks: LiveVoiceCallbacks;
  private muted = false;
  private paused = false;
  private liveReady = false;
  private hadSessionError = false;
  private pendingInitialPrompt: string | null = null;
  private volume = 0.92;
  private playbackSpeed = 1.0;
  private browserSpeechActive = false;
  private browserSpeechStartedMs = 0;
  private spectrumFrame: AudioSpectrumFrame = {
    mic: 0,
    micBass: 0,
    micMid: 0,
    micTreble: 0,
    agent: 0,
    agentBass: 0,
    agentMid: 0,
    agentTreble: 0,
    sibilance: 0,
    bins: new Array<number>(16).fill(0),
  };

  constructor(callbacks: LiveVoiceCallbacks) {
    this.callbacks = callbacks;
  }

  setMuted(muted: boolean) {
    this.muted = muted;
  }

  setPaused(paused: boolean) {
    this.paused = paused;
    if (paused) {
      this.stopOutputPlayback();
      if (this.outputCtx && this.outputCtx.state === 'running') {
        void this.outputCtx.suspend().catch(() => {});
      }
    } else if (this.outputCtx && this.outputCtx.state === 'suspended') {
      void this.outputCtx.resume().catch(() => {});
    }
  }

  setVolume(volume: number) {
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.outputGain && this.outputCtx) {
      this.outputGain.gain.setTargetAtTime(this.volume, this.outputCtx.currentTime, 0.04);
    }
  }

  setPlaybackSpeed(speed: number) {
    const clamped = Math.max(0.75, Math.min(2.0, Number.isFinite(speed) ? speed : 1.0));
    this.playbackSpeed = Math.round(clamped * 100) / 100;
    if (this.outputCtx) {
      const now = this.outputCtx.currentTime;
      for (const src of this.activeSources) {
        try {
          src.playbackRate.setTargetAtTime(this.playbackSpeed, now, 0.03);
        } catch {
          // ignore if source already ended
        }
      }
    }
  }

  private ensureOutputPipeline(): AudioContext {
    if (!this.outputCtx) {
      this.outputCtx = createSafeAudioContext(24000);
      this.outputGain = this.outputCtx.createGain();
      this.outputGain.gain.value = this.volume;
      this.outputAnalyser = this.outputCtx.createAnalyser();
      this.outputGain.connect(this.outputAnalyser);
      this.outputAnalyser.connect(this.outputCtx.destination);
      this.outputFft = new MultiBandFftAnalyzer(this.outputAnalyser, this.outputCtx.sampleRate, 16);
      this.nextStartTime = this.outputCtx.currentTime;
    }
    if (this.outputCtx.state === 'suspended') {
      void this.outputCtx.resume().catch(() => {});
    }
    return this.outputCtx;
  }

  /**
   * Call synchronously inside a user tap/click handler BEFORE async network calls
   * so iOS Safari and mobile Chrome unlock speech playback cleanly.
   */
  async unlockOutputAudio(): Promise<boolean> {
    try {
      const ctx = this.ensureOutputPipeline();
      return await tryResumeAudioContext(ctx, 350);
    } catch {
      return false;
    }
  }

  async playTtsWav(base64Wav: string): Promise<boolean> {
    const ctx = this.ensureOutputPipeline();
    if (!this.outputGain) return false;

    const running = await tryResumeAudioContext(ctx, 350);
    if (!running) {
      if (!this.ws) {
        this.callbacks.onStatusChange('idle');
      }
      return false;
    }

    this.stopOutputPlayback();

    const arrayBuffer = base64ToArrayBuffer(base64Wav);
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer.slice(0));
    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.playbackRate.value = this.playbackSpeed;
    source.connect(this.outputGain);

    this.ensureLevelLoopRunning();
    this.activeSources.add(source);
    source.onended = () => {
      this.activeSources.delete(source);
      try {
        source.disconnect();
      } catch {
        // ignore
      }
      if (this.activeSources.size === 0 && !this.ws) {
        this.callbacks.onStatusChange('idle');
      }
    };

    this.callbacks.onStatusChange('speaking', 'AEON speaking...');
    source.start(ctx.currentTime + 0.01);
    return true;
  }

  /**
   * Browser SpeechSynthesis fallback when Gemini TTS daily free-tier quota is exhausted.
   * Drives EON's 3D speaking state, jaw cadence, and music auto-ducking synchronously.
   */
  speakWithBrowserSpeech(text: string): Promise<boolean> {
    return new Promise((resolve) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text.trim()) {
        resolve(false);
        return;
      }

      this.stopOutputPlayback();

      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text.trim());
        utterance.volume = this.volume;
        utterance.rate = Math.max(0.5, Math.min(2.0, 0.96 * this.playbackSpeed));
        utterance.pitch = 0.96;

        const voices = window.speechSynthesis.getVoices();
        const preferred =
          voices.find((v) => /en/i.test(v.lang) && /female|samantha|victoria|karen|google uk english female|aria|zira/i.test(v.name)) ||
          voices.find((v) => /en/i.test(v.lang));
        if (preferred) {
          utterance.voice = preferred;
        }

        let settled = false;
        const finish = (started: boolean) => {
          if (settled) return;
          settled = true;
          resolve(started);
        };

        const cleanupSpeech = () => {
          this.browserSpeechActive = false;
          if (this.activeSources.size === 0 && !this.ws) {
            this.callbacks.onStatusChange('idle');
          }
        };

        utterance.onstart = () => {
          this.browserSpeechActive = true;
          this.browserSpeechStartedMs = performance.now();
          this.ensureLevelLoopRunning();
          this.callbacks.onStatusChange('speaking', 'AEON speaking...');
          finish(true);
        };

        utterance.onend = () => {
          cleanupSpeech();
          finish(true);
        };

        utterance.onerror = () => {
          cleanupSpeech();
          finish(false);
        };

        window.speechSynthesis.speak(utterance);
        // Safety resolve if browser delays firing onstart
        window.setTimeout(() => {
          if (!settled) {
            if (window.speechSynthesis.speaking) {
              this.browserSpeechActive = true;
              this.browserSpeechStartedMs = performance.now();
              this.ensureLevelLoopRunning();
              this.callbacks.onStatusChange('speaking', 'AEON speaking...');
              finish(true);
            } else {
              finish(false);
            }
          }
        }, 450);
      } catch {
        this.browserSpeechActive = false;
        resolve(false);
      }
    });
  }

  async connect(
    roomId: string,
    voiceName: EonVoiceName = 'Kore',
    micDeviceId?: string,
    options?: {
      tone?: ConversationToneMode;
      initialWakePrompt?: string;
    }
  ): Promise<void> {
    this.disconnect();
    this.hadSessionError = false;
    this.pendingInitialPrompt = options?.initialWakePrompt?.trim() || null;
    this.callbacks.onStatusChange('connecting', 'Linking microphone & awakening AEON...');

    // Unlock audio output synchronously inside the user tap stack BEFORE awaiting getUserMedia (iOS Safari requirement)
    const outputUnlockPromise = this.unlockOutputAudio();

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      this.hadSessionError = true;
      this.callbacks.onStatusChange(
        'error',
        'Microphone capture requires a secure HTTPS connection and a compatible browser.'
      );
      return;
    }

    const baseConstraints: MediaTrackConstraints = {
      channelCount: 1,
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    };

    try {
      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: micDeviceId
          ? { ...baseConstraints, deviceId: { exact: micDeviceId } }
          : baseConstraints,
      });
    } catch {
      // If a previously saved micDeviceId was unplugged or unavailable on mobile, retry with default mic
      if (micDeviceId) {
        try {
          this.mediaStream = await navigator.mediaDevices.getUserMedia({
            audio: baseConstraints,
          });
        } catch {
          this.hadSessionError = true;
          this.callbacks.onStatusChange(
            'error',
            'Microphone access was denied. Allow mic permission to speak with AEON.'
          );
          return;
        }
      } else {
        this.hadSessionError = true;
        this.callbacks.onStatusChange(
          'error',
          'Microphone access was denied. Allow mic permission to speak with AEON.'
        );
        return;
      }
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const toneParam = options?.tone || 'adaptive';
    const wsUrl = `${protocol}//${window.location.host}/ws/live?room=${encodeURIComponent(
      roomId
    )}&voice=${encodeURIComponent(voiceName)}&tone=${encodeURIComponent(toneParam)}`;

    try {
      this.inputCtx = createSafeAudioContext(16000);
    } catch (err) {
      this.cleanupInputOnly();
      this.hadSessionError = true;
      this.callbacks.onStatusChange(
        'error',
        err instanceof Error ? err.message : 'Unable to initialize audio input.'
      );
      return;
    }
    await outputUnlockPromise;

    let ws: WebSocket;
    try {
      ws = new WebSocket(wsUrl);
    } catch {
      this.cleanupInputOnly();
      this.hadSessionError = true;
      this.callbacks.onStatusChange('error', 'Live voice WebSocket connection could not be opened.');
      return;
    }
    this.ws = ws;

    ws.onopen = async () => {
      if (!this.inputCtx || !this.mediaStream || this.ws !== ws) return;
      await tryResumeAudioContext(this.inputCtx, 400);
      if (!this.inputCtx || !this.mediaStream || this.ws !== ws) return;

      const captureSampleRate = this.inputCtx.sampleRate || 16000;
      const source = this.inputCtx.createMediaStreamSource(this.mediaStream);
      this.inputAnalyser = this.inputCtx.createAnalyser();
      this.inputFft = new MultiBandFftAnalyzer(this.inputAnalyser, captureSampleRate, 16);
      source.connect(this.inputAnalyser);

      const handlePcmChunk = (chunk: Float32Array) => {
        if (this.muted || this.paused || !this.liveReady) return;
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
          const pcm16k =
            captureSampleRate !== 16000 ? downsampleTo16k(chunk, captureSampleRate) : chunk;
          const base64 = float32ToBase64Pcm16(pcm16k);
          this.ws.send(JSON.stringify({ audio: base64 }));
        }
      };

      // Prefer off-main-thread AudioWorkletNode with ScriptProcessorNode fallback
      let workletAttached = false;
      if (this.inputCtx.audioWorklet) {
        try {
          await this.inputCtx.audioWorklet.addModule('/worklets/pcmCaptureProcessor.js');
          if (!this.inputCtx || this.ws !== ws) return;
          const worklet = new AudioWorkletNode(this.inputCtx, 'eon-pcm-capture');
          worklet.port.onmessage = (event: MessageEvent<Float32Array>) => {
            if (event.data instanceof Float32Array) {
              handlePcmChunk(event.data);
            }
          };
          const silentGain = this.inputCtx.createGain();
          silentGain.gain.value = 0;
          source.connect(worklet);
          worklet.connect(silentGain);
          silentGain.connect(this.inputCtx.destination);
          this.workletNode = worklet;
          this.silentSinkGain = silentGain;
          workletAttached = true;
        } catch {
          workletAttached = false;
        }
      }

      if (!workletAttached && this.inputCtx) {
        const processor = this.inputCtx.createScriptProcessor(4096, 1, 1);
        processor.onaudioprocess = (event) => {
          handlePcmChunk(event.inputBuffer.getChannelData(0));
        };
        const silentGain = this.inputCtx.createGain();
        silentGain.gain.value = 0;
        source.connect(processor);
        processor.connect(silentGain);
        silentGain.connect(this.inputCtx.destination);
        this.fallbackProcessor = processor;
        this.silentSinkGain = silentGain;
      }

      this.ensureLevelLoopRunning();
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(String(event.data)) as {
          type: string;
          audio?: string;
          text?: string;
          error?: string;
          call?: { id?: string; name: string; args: Record<string, unknown> };
        };

        if (msg.type === 'ready') {
          this.liveReady = true;
          this.hadSessionError = false;
          this.callbacks.onStatusChange('listening', 'AEON is awake — speak naturally');
          if (this.pendingInitialPrompt) {
            const promptToSend = this.pendingInitialPrompt;
            this.pendingInitialPrompt = null;
            this.sendTextPrompt(promptToSend);
          }
        } else if (msg.type === 'audio' && msg.audio) {
          if (this.paused) return;
          this.callbacks.onStatusChange('speaking');
          this.schedulePcmPlayback(msg.audio);
        } else if (msg.type === 'interrupted') {
          this.stopOutputPlayback();
          this.callbacks.onTurnComplete?.();
          this.callbacks.onStatusChange('listening');
        } else if (msg.type === 'turn_complete') {
          this.callbacks.onTurnComplete?.();
          this.callbacks.onStatusChange('listening');
        } else if (msg.type === 'input_transcript' && msg.text) {
          this.callbacks.onInputTranscript(msg.text);
        } else if (msg.type === 'output_transcript' && msg.text) {
          this.callbacks.onOutputTranscript(msg.text);
        } else if (msg.type === 'tool_call' && msg.call) {
          this.callbacks.onToolCall(msg.call);
        } else if (msg.type === 'error') {
          this.hadSessionError = true;
          this.callbacks.onStatusChange('error', msg.error || 'Voice stream interrupted.');
        } else if (msg.type === 'closed') {
          this.disconnect();
        }
      } catch {
        // ignore parse errors
      }
    };

    ws.onerror = () => {
      this.hadSessionError = true;
      this.callbacks.onStatusChange('error', 'Live voice WebSocket connection failed.');
    };

    ws.onclose = () => {
      this.cleanupInputOnly();
      if (!this.hadSessionError && this.activeSources.size === 0) {
        this.callbacks.onStatusChange('idle');
      }
    };
  }

  sendTextPrompt(text: string) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ text }));
    }
  }

  private schedulePcmPlayback(base64Audio: string) {
    const ctx = this.ensureOutputPipeline();
    if (!this.outputGain) return;

    const float32 = base64Pcm16ToFloat32(base64Audio);
    if (float32.length === 0) return;

    const audioBuffer = ctx.createBuffer(1, float32.length, 24000);
    audioBuffer.copyToChannel(float32, 0);

    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    const rate = this.playbackSpeed;
    source.playbackRate.value = rate;
    source.connect(this.outputGain);

    const now = ctx.currentTime;
    const startAt = Math.max(now + 0.01, this.nextStartTime);
    source.start(startAt);
    this.nextStartTime = startAt + audioBuffer.duration / Math.max(0.5, rate);

    this.activeSources.add(source);
    source.onended = () => {
      this.activeSources.delete(source);
    };
  }

  stopOutputPlayback() {
    if (this.browserSpeechActive && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    this.browserSpeechActive = false;

    for (const src of this.activeSources) {
      try {
        src.stop();
      } catch {
        // already stopped
      }
    }
    this.activeSources.clear();
    if (this.outputCtx) {
      this.nextStartTime = this.outputCtx.currentTime;
    }
  }

  private ensureLevelLoopRunning() {
    if (this.levelRaf) return;
    const tick = () => {
      const micActive = Boolean(this.inputFft && this.mediaStream && !this.muted && !this.paused);
      const agentActive = Boolean(this.outputFft && this.activeSources.size > 0 && !this.paused);
      const synthActive =
        this.browserSpeechActive &&
        typeof window !== 'undefined' &&
        'speechSynthesis' in window &&
        window.speechSynthesis.speaking;

      if (this.browserSpeechActive && !synthActive && performance.now() - this.browserSpeechStartedMs > 600) {
        this.browserSpeechActive = false;
        if (this.activeSources.size === 0 && !this.ws) {
          this.callbacks.onStatusChange('idle');
        }
      }

      const micBands = this.inputFft ? this.inputFft.sample(micActive) : null;
      const agentBands = this.outputFft ? this.outputFft.sample(agentActive) : null;

      this.spectrumFrame.mic = micBands ? micBands.overall : 0;
      this.spectrumFrame.micBass = micBands ? micBands.bass : 0;
      this.spectrumFrame.micMid = micBands ? micBands.mid : 0;
      this.spectrumFrame.micTreble = micBands ? micBands.treble : 0;

      if (agentActive && agentBands) {
        this.spectrumFrame.agent = agentBands.overall;
        this.spectrumFrame.agentBass = agentBands.bass;
        this.spectrumFrame.agentMid = agentBands.mid;
        this.spectrumFrame.agentTreble = agentBands.treble;
        this.spectrumFrame.sibilance = agentBands.sibilance;
      } else if (synthActive) {
        const t = (performance.now() - this.browserSpeechStartedMs) / 1000;
        const syll = Math.max(0.08, Math.abs(Math.sin(t * 7.8) * 0.55 + Math.sin(t * 13.4) * 0.35));
        this.spectrumFrame.agent = Math.min(0.85, syll * 0.72);
        this.spectrumFrame.agentBass = syll * 0.48;
        this.spectrumFrame.agentMid = syll * 0.68;
        this.spectrumFrame.agentTreble = syll * 0.42;
        this.spectrumFrame.sibilance = Math.max(0, Math.sin(t * 19.2) * 0.3);
      } else {
        this.spectrumFrame.agent = 0;
        this.spectrumFrame.agentBass = 0;
        this.spectrumFrame.agentMid = 0;
        this.spectrumFrame.agentTreble = 0;
        this.spectrumFrame.sibilance = 0;
      }

      const dominantBins =
        agentActive && agentBands
          ? agentBands.bins
          : micActive && micBands
            ? micBands.bins
            : null;
      for (let i = 0; i < 16; i++) {
        if (dominantBins) {
          this.spectrumFrame.bins[i] = dominantBins[i];
        } else if (synthActive) {
          const t = (performance.now() - this.browserSpeechStartedMs) / 1000;
          const env = Math.sin(((i + 1) / 17) * Math.PI);
          this.spectrumFrame.bins[i] =
            Math.max(0.04, (Math.sin(t * (9 + i * 0.65) + i) * 0.5 + 0.5) * 0.55) * env;
        } else {
          this.spectrumFrame.bins[i] = 0;
        }
      }

      this.callbacks.onAudioSpectrum(this.spectrumFrame);

      if (this.ws || this.activeSources.size > 0 || this.browserSpeechActive) {
        this.levelRaf = requestAnimationFrame(tick);
      } else {
        this.levelRaf = 0;
      }
    };
    this.levelRaf = requestAnimationFrame(tick);
  }

  private cleanupInputOnly() {
    if (this.workletNode) {
      this.workletNode.port.onmessage = null;
      this.workletNode.disconnect();
      this.workletNode = null;
    }
    if (this.fallbackProcessor) {
      this.fallbackProcessor.disconnect();
      this.fallbackProcessor.onaudioprocess = null;
      this.fallbackProcessor = null;
    }
    if (this.silentSinkGain) {
      this.silentSinkGain.disconnect();
      this.silentSinkGain = null;
    }
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((t) => t.stop());
      this.mediaStream = null;
    }
    if (this.inputCtx) {
      void this.inputCtx.close();
      this.inputCtx = null;
    }
    this.inputAnalyser = null;
    this.inputFft = null;
    this.liveReady = false;
  }

  disconnect() {
    if (this.ws) {
      const ws = this.ws;
      this.ws = null;
      ws.onclose = null;
      ws.onerror = null;
      ws.onmessage = null;
      try {
        ws.close();
      } catch {
        // ignore
      }
    }
    this.paused = false;
    this.pendingInitialPrompt = null;
    this.stopOutputPlayback();
    this.cleanupInputOnly();
    if (this.levelRaf) {
      cancelAnimationFrame(this.levelRaf);
      this.levelRaf = 0;
    }
    this.spectrumFrame.mic = 0;
    this.spectrumFrame.micBass = 0;
    this.spectrumFrame.micMid = 0;
    this.spectrumFrame.micTreble = 0;
    this.spectrumFrame.agent = 0;
    this.spectrumFrame.agentBass = 0;
    this.spectrumFrame.agentMid = 0;
    this.spectrumFrame.agentTreble = 0;
    this.spectrumFrame.sibilance = 0;
    this.spectrumFrame.bins.fill(0);
    this.callbacks.onAudioSpectrum(this.spectrumFrame);
    this.callbacks.onStatusChange('idle');
  }

  dispose() {
    this.disconnect();
    if (this.outputCtx) {
      void this.outputCtx.close();
      this.outputCtx = null;
    }
    this.outputGain = null;
    this.outputAnalyser = null;
    this.outputFft = null;
  }
}
