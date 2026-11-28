import type { VoiceSessionStatus } from '../types/hellobro';

export interface LiveVoiceCallbacks {
  onStatusChange: (status: VoiceSessionStatus, detail?: string) => void;
  onInputTranscript: (text: string) => void;
  onOutputTranscript: (text: string) => void;
  onToolCall: (call: { id?: string; name: string; args: Record<string, unknown> }) => void;
  onAudioLevels: (levels: { mic: number; agent: number }) => void;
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

export class LiveVoiceClient {
  private ws: WebSocket | null = null;
  private inputCtx: AudioContext | null = null;
  private outputCtx: AudioContext | null = null;
  private mediaStream: MediaStream | null = null;
  private processor: ScriptProcessorNode | null = null;
  private outputAnalyser: AnalyserNode | null = null;
  private activeSources = new Set<AudioBufferSourceNode>();
  private nextStartTime = 0;
  private levelRaf = 0;
  private micLevel = 0;
  private outputBins = new Uint8Array(32);
  private callbacks: LiveVoiceCallbacks;
  private muted = false;
  private liveReady = false;

  constructor(callbacks: LiveVoiceCallbacks) {
    this.callbacks = callbacks;
  }

  setMuted(muted: boolean) {
    this.muted = muted;
  }

  async connect(roomId: string, voiceName = 'Puck'): Promise<void> {
    this.disconnect();
    this.callbacks.onStatusChange('connecting', 'Requesting microphone & linking HELLO BRO...');

    try {
      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
    } catch {
      this.callbacks.onStatusChange(
        'error',
        'Microphone access was denied. Allow mic permission in Chrome/Edge to talk to HELLO BRO.'
      );
      return;
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws/live?room=${encodeURIComponent(
      roomId
    )}&voice=${encodeURIComponent(voiceName)}`;

    this.inputCtx = new AudioContext({ sampleRate: 16000 });
    this.outputCtx = new AudioContext({ sampleRate: 24000 });
    this.outputAnalyser = this.outputCtx.createAnalyser();
    this.outputAnalyser.fftSize = 64;
    this.outputAnalyser.connect(this.outputCtx.destination);
    this.nextStartTime = this.outputCtx.currentTime;

    const ws = new WebSocket(wsUrl);
    this.ws = ws;

    ws.onopen = () => {
      if (!this.inputCtx || !this.mediaStream) return;
      if (this.inputCtx.state === 'suspended') {
        void this.inputCtx.resume();
      }
      const source = this.inputCtx.createMediaStreamSource(this.mediaStream);
      const processor = this.inputCtx.createScriptProcessor(4096, 1, 1);
      this.processor = processor;

      processor.onaudioprocess = (event) => {
        const input = event.inputBuffer.getChannelData(0);
        if (this.muted) {
          this.micLevel = 0;
          return;
        }
        let sum = 0;
        for (let i = 0; i < input.length; i++) {
          sum += input[i] * input[i];
        }
        const rms = Math.sqrt(sum / input.length);
        this.micLevel = Math.min(1, rms * 5.2);

        if (this.liveReady && this.ws && this.ws.readyState === WebSocket.OPEN) {
          const base64 = float32ToBase64Pcm16(input);
          this.ws.send(JSON.stringify({ audio: base64 }));
        }
      };

      source.connect(processor);
      processor.connect(this.inputCtx.destination);
      this.startLevelLoop();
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
          this.callbacks.onStatusChange('listening', 'Say "Hello Bro" — live voice active');
        } else if (msg.type === 'audio' && msg.audio) {
          this.callbacks.onStatusChange('speaking');
          this.schedulePcmPlayback(msg.audio);
        } else if (msg.type === 'interrupted') {
          this.stopOutputPlayback();
          this.callbacks.onStatusChange('listening');
        } else if (msg.type === 'turn_complete') {
          this.callbacks.onStatusChange('listening');
        } else if (msg.type === 'input_transcript' && msg.text) {
          this.callbacks.onInputTranscript(msg.text);
        } else if (msg.type === 'output_transcript' && msg.text) {
          this.callbacks.onOutputTranscript(msg.text);
        } else if (msg.type === 'tool_call' && msg.call) {
          this.callbacks.onToolCall(msg.call);
        } else if (msg.type === 'error') {
          this.callbacks.onStatusChange('error', msg.error || 'Voice stream interrupted');
        }
      } catch {
        // ignore parse errors
      }
    };

    ws.onerror = () => {
      this.callbacks.onStatusChange('error', 'Live voice WebSocket connection failed.');
    };

    ws.onclose = () => {
      this.cleanupAudioOnly();
      this.callbacks.onStatusChange('idle');
    };
  }

  sendTextPrompt(text: string) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ text }));
    }
  }

  private schedulePcmPlayback(base64Audio: string) {
    if (!this.outputCtx || !this.outputAnalyser) return;
    if (this.outputCtx.state === 'suspended') {
      void this.outputCtx.resume();
    }
    const float32 = base64Pcm16ToFloat32(base64Audio);
    if (float32.length === 0) return;

    const audioBuffer = this.outputCtx.createBuffer(1, float32.length, 24000);
    audioBuffer.copyToChannel(float32, 0);

    const source = this.outputCtx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(this.outputAnalyser);

    const now = this.outputCtx.currentTime;
    const startAt = Math.max(now + 0.01, this.nextStartTime);
    source.start(startAt);
    this.nextStartTime = startAt + audioBuffer.duration;

    this.activeSources.add(source);
    source.onended = () => {
      this.activeSources.delete(source);
    };
  }

  private stopOutputPlayback() {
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

  private startLevelLoop() {
    const tick = () => {
      let agentLevel = 0;
      if (this.outputAnalyser && this.activeSources.size > 0) {
        this.outputAnalyser.getByteFrequencyData(this.outputBins);
        let sum = 0;
        for (let i = 0; i < this.outputBins.length; i++) {
          sum += this.outputBins[i];
        }
        agentLevel = Math.min(1, sum / (this.outputBins.length * 165));
      }
      this.callbacks.onAudioLevels({ mic: this.micLevel, agent: agentLevel });
      this.levelRaf = requestAnimationFrame(tick);
    };
    this.levelRaf = requestAnimationFrame(tick);
  }

  private cleanupAudioOnly() {
    if (this.levelRaf) {
      cancelAnimationFrame(this.levelRaf);
      this.levelRaf = 0;
    }
    this.stopOutputPlayback();
    if (this.processor) {
      this.processor.disconnect();
      this.processor.onaudioprocess = null;
      this.processor = null;
    }
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((t) => t.stop());
      this.mediaStream = null;
    }
    if (this.inputCtx) {
      void this.inputCtx.close();
      this.inputCtx = null;
    }
    if (this.outputCtx) {
      void this.outputCtx.close();
      this.outputCtx = null;
    }
    this.outputAnalyser = null;
    this.micLevel = 0;
    this.liveReady = false;
    this.callbacks.onAudioLevels({ mic: 0, agent: 0 });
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
    this.cleanupAudioOnly();
    this.callbacks.onStatusChange('idle');
  }
}
