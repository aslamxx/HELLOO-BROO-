export type WakeWordStatus =
  | 'off'
  | 'unsupported'
  | 'needs_gesture'
  | 'listening'
  | 'paused'
  | 'waking'
  | 'permission_denied';

export interface WakeWordTriggerPayload {
  rawTranscript: string;
  trailingCommand: string;
  matchedAlias: string;
}

export interface AlwaysOnWakeWordCallbacks {
  onStatusChange: (status: WakeWordStatus, detail?: string) => void;
  onHeardPreview?: (snippet: string) => void;
  onWake: (payload: WakeWordTriggerPayload) => void;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
  message?: string;
}

interface SpeechRecognitionLike extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  maxAlternatives: number;
  onstart: ((this: SpeechRecognitionLike, ev: Event) => unknown) | null;
  onend: ((this: SpeechRecognitionLike, ev: Event) => unknown) | null;
  onerror: ((this: SpeechRecognitionLike, ev: SpeechRecognitionErrorEventLike) => unknown) | null;
  onresult: ((this: SpeechRecognitionLike, ev: SpeechRecognitionEventLike) => unknown) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

/**
 * Matches spoken "AEON" (and common browser speech-to-text phonetic spellings of "AEON")
 * and extracts any trailing command spoken in the same breath.
 */
export function matchAeonWakePhrase(rawTranscript: string): {
  matched: boolean;
  matchedAlias: string;
  trailingCommand: string;
} {
  const cleaned = rawTranscript.replace(/\s+/g, ' ').trim();
  if (!cleaned) {
    return { matched: false, matchedAlias: '', trailingCommand: '' };
  }

  // 1. High-confidence matches for "AEON" / "EON" anywhere in the phrase (with optional greeting prefix)
  const primaryRegex =
    /(?:^|[\s,.;:!?])(?:(?:hey|hi|hello|yo|ok|okay)\s+)?(aeon|aeons|eon|eons|e-on|a-on|ayon|aion|iyon|ae-on|eyon)(?=$|[\s,.;:!?])/i;
  const primaryMatch = primaryRegex.exec(cleaned);
  if (primaryMatch && primaryMatch.index !== undefined) {
    const alias = primaryMatch[1];
    const afterIdx = primaryMatch.index + primaryMatch[0].length;
    const trailing = cleaned.slice(afterIdx).replace(/^[\s,.;:!?-]+/, '').trim();
    return { matched: true, matchedAlias: alias, trailingCommand: trailing };
  }

  // 2. Greeting + common Chrome STT phonetic slips for "AEON" ("Hey Ian", "Hey Ion", "Hey A on", "Hey Neon")
  const greetedPhoneticRegex =
    /(?:^|[\s,.;:!?])(?:hey|hi|hello|yo|ok|okay)\s+(ion|ian|a\s+on|e\s+on|neon|leon|ae\s+on)(?=$|[\s,.;:!?])/i;
  const greetedMatch = greetedPhoneticRegex.exec(cleaned);
  if (greetedMatch && greetedMatch.index !== undefined) {
    const alias = greetedMatch[1];
    const afterIdx = greetedMatch.index + greetedMatch[0].length;
    const trailing = cleaned.slice(afterIdx).replace(/^[\s,.;:!?-]+/, '').trim();
    return { matched: true, matchedAlias: alias, trailingCommand: trailing };
  }

  // 3. Standalone short utterance where user simply said "AEON" and browser heard "ion" / "ian" / "a on" / "e on"
  const standalonePhoneticRegex = /^(?:ion|ian|a\s+on|e\s+on|ae\s+on)[.!?,]*$/i;
  const standaloneMatch = standalonePhoneticRegex.exec(cleaned);
  if (standaloneMatch) {
    return {
      matched: true,
      matchedAlias: standaloneMatch[0].replace(/[.!?,]+$/, ''),
      trailingCommand: '',
    };
  }

  return { matched: false, matchedAlias: '', trailingCommand: '' };
}

/**
 * Plays a crisp, gentle two-tone crystalline chime via Web Audio API when "AEON" is heard.
 */
export function playAeonWakeChime(volume = 0.22): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.02, Math.min(0.35, volume)), now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
    gain.connect(ctx.destination);

    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(587.33, now); // D5
    osc1.frequency.exponentialRampToValueAtTime(880, now + 0.14); // A5
    osc1.connect(gain);
    osc1.start(now);
    osc1.stop(now + 0.44);

    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(1174.66, now + 0.08); // D6 shimmer
    const gain2 = ctx.createGain();
    gain2.gain.setValueAtTime(0.0001, now + 0.08);
    gain2.gain.exponentialRampToValueAtTime(Math.max(0.01, Math.min(0.18, volume * 0.5)), now + 0.12);
    gain2.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(now + 0.08);
    osc2.stop(now + 0.44);

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 520);
  } catch {
    // Non-fatal if browser audio output is locked
  }
}

/**
 * Lightweight, always-on background wake-word service using the browser Web Speech API.
 * Continuously listens for "AEON" with zero API quota usage, automatically pauses while
 * Gemini Live Voice is active so there is no microphone contention or echo loop, and
 * resumes listening as soon as the live conversation ends.
 */
export class AlwaysOnWakeWordService {
  private callbacks: AlwaysOnWakeWordCallbacks;
  private recognition: SpeechRecognitionLike | null = null;
  private enabled = false;
  private paused = false;
  private active = false;
  private status: WakeWordStatus = 'off';
  private restartTimer: number | null = null;
  private pendingWakeTimer: number | null = null;
  private pendingWakePayload: WakeWordTriggerPayload | null = null;
  private lastWakeTriggerAt = 0;
  private consecutiveErrors = 0;
  private disposed = false;

  constructor(callbacks: AlwaysOnWakeWordCallbacks) {
    this.callbacks = callbacks;
  }

  static isSupported(): boolean {
    return getSpeechRecognitionCtor() !== null;
  }

  getStatus(): WakeWordStatus {
    return this.status;
  }

  private setStatus(next: WakeWordStatus, detail?: string) {
    if (this.status === next && !detail) return;
    this.status = next;
    this.callbacks.onStatusChange(next, detail);
  }

  setEnabled(enabled: boolean) {
    if (this.disposed) return;
    this.enabled = enabled;
    if (!enabled) {
      this.clearTimers();
      this.stopRecognition();
      this.setStatus('off');
      return;
    }

    if (!AlwaysOnWakeWordService.isSupported()) {
      this.setStatus('unsupported', 'Always-on wake word requires Chrome, Edge, or Safari speech recognition.');
      return;
    }

    if (this.paused) {
      this.setStatus('paused');
      return;
    }

    this.startRecognition();
  }

  /**
   * Pause standby wake-word recognition during an active Gemini Live Voice session,
   * then automatically resume standby listening when Live Voice closes.
   */
  setPaused(paused: boolean) {
    if (this.disposed) return;
    this.paused = paused;
    if (!this.enabled) return;

    if (paused) {
      this.clearTimers();
      this.stopRecognition();
      this.setStatus('paused');
    } else {
      this.consecutiveErrors = 0;
      this.scheduleRestart(420);
    }
  }

  /**
   * Call inside a user click/tap handler to arm recognition if the browser blocked auto-start
   * before first user gesture or after a transient mic error.
   */
  armFromUserGesture() {
    if (this.disposed || !this.enabled || this.paused) return;
    if (!AlwaysOnWakeWordService.isSupported()) {
      this.setStatus('unsupported');
      return;
    }
    this.consecutiveErrors = 0;
    if (!this.active) {
      this.startRecognition();
    }
  }

  private clearTimers() {
    if (this.restartTimer !== null) {
      window.clearTimeout(this.restartTimer);
      this.restartTimer = null;
    }
    if (this.pendingWakeTimer !== null) {
      window.clearTimeout(this.pendingWakeTimer);
      this.pendingWakeTimer = null;
    }
    this.pendingWakePayload = null;
  }

  private scheduleRestart(delayMs: number) {
    if (this.disposed || !this.enabled || this.paused) return;
    if (this.restartTimer !== null) {
      window.clearTimeout(this.restartTimer);
    }
    this.restartTimer = window.setTimeout(() => {
      this.restartTimer = null;
      if (!this.disposed && this.enabled && !this.paused && !this.active) {
        this.startRecognition();
      }
    }, delayMs);
  }

  private commitWakeTrigger(payload: WakeWordTriggerPayload) {
    if (this.disposed || !this.enabled || this.paused) return;
    const now = Date.now();
    if (now - this.lastWakeTriggerAt < 2500) return;

    this.lastWakeTriggerAt = now;
    this.clearTimers();
    this.stopRecognition();
    this.setStatus('waking', 'AEON heard you!');
    playAeonWakeChime();
    this.callbacks.onWake(payload);
  }

  private startRecognition() {
    if (this.disposed || !this.enabled || this.paused || this.active) return;
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      this.setStatus('unsupported');
      return;
    }

    this.stopRecognition();

    try {
      const rec = new Ctor();
      rec.continuous = true;
      rec.interimResults = true;
      rec.maxAlternatives = 4;
      rec.lang = typeof navigator !== 'undefined' && navigator.language ? navigator.language : 'en-US';

      rec.onstart = () => {
        if (this.recognition !== rec) return;
        this.active = true;
        this.consecutiveErrors = 0;
        this.setStatus('listening', 'Always-On · Say "AEON"');
      };

      rec.onresult = (event: SpeechRecognitionEventLike) => {
        if (this.recognition !== rec || this.paused || !this.enabled) return;

        const now = Date.now();
        if (now - this.lastWakeTriggerAt < 2500) return;

        let bestMatch: {
          rawTranscript: string;
          trailingCommand: string;
          matchedAlias: string;
          isFinal: boolean;
        } | null = null;
        let latestPreview = '';

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          if (!result || result.length === 0) continue;

          const topTranscript = result[0]?.transcript?.trim() || '';
          if (topTranscript) {
            latestPreview = topTranscript;
          }

          for (let alt = 0; alt < result.length; alt++) {
            const transcript = result[alt]?.transcript?.trim();
            if (!transcript) continue;
            const check = matchAeonWakePhrase(transcript);
            if (check.matched) {
              bestMatch = {
                rawTranscript: transcript,
                trailingCommand: check.trailingCommand,
                matchedAlias: check.matchedAlias,
                isFinal: Boolean(result.isFinal),
              };
              break;
            }
          }
          if (bestMatch) break;
        }

        if (latestPreview) {
          this.callbacks.onHeardPreview?.(latestPreview);
        }

        if (bestMatch) {
          const payload: WakeWordTriggerPayload = {
            rawTranscript: bestMatch.rawTranscript,
            trailingCommand: bestMatch.trailingCommand,
            matchedAlias: bestMatch.matchedAlias,
          };

          // If the speech segment is final, trigger immediately.
          // If still interim, wait 450ms so any immediately spoken command after "AEON" is captured too.
          if (bestMatch.isFinal) {
            this.commitWakeTrigger(payload);
          } else {
            this.pendingWakePayload = payload;
            if (this.pendingWakeTimer !== null) {
              window.clearTimeout(this.pendingWakeTimer);
            }
            this.pendingWakeTimer = window.setTimeout(() => {
              this.pendingWakeTimer = null;
              const queued = this.pendingWakePayload;
              this.pendingWakePayload = null;
              if (queued) {
                this.commitWakeTrigger(queued);
              }
            }, 460);
          }
        }
      };

      rec.onerror = (event: SpeechRecognitionErrorEventLike) => {
        if (this.recognition !== rec) return;
        const code = event.error || '';
        if (code === 'not-allowed' || code === 'service-not-allowed') {
          this.active = false;
          this.recognition = null;
          // Could be missing user gesture or explicit permission block
          this.setStatus(
            'permission_denied',
            'Allow microphone access or tap "Say AEON" to enable always-on hearing.'
          );
          return;
        }
        if (code === 'no-speech' || code === 'aborted') {
          // Normal idle timeout or intentional pause; onend handles clean restart
          return;
        }
        this.consecutiveErrors += 1;
      };

      rec.onend = () => {
        if (this.recognition !== rec) return;
        this.active = false;
        this.recognition = null;

        // If a pending wake trigger was waiting when recognition ended, commit it right away
        if (this.pendingWakePayload && !this.paused && this.enabled) {
          const queued = this.pendingWakePayload;
          this.pendingWakePayload = null;
          this.commitWakeTrigger(queued);
          return;
        }

        if (this.enabled && !this.paused && this.status !== 'permission_denied') {
          const backoffMs = Math.min(3000, 260 + this.consecutiveErrors * 350);
          this.scheduleRestart(backoffMs);
        }
      };

      this.recognition = rec;
      rec.start();
    } catch {
      this.active = false;
      this.recognition = null;
      this.setStatus('needs_gesture', 'Tap anywhere or click "Say AEON" to arm always-on hearing.');
    }
  }

  private stopRecognition() {
    const rec = this.recognition;
    this.recognition = null;
    this.active = false;
    if (rec) {
      rec.onstart = null;
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      try {
        rec.abort();
      } catch {
        try {
          rec.stop();
        } catch {
          // ignore
        }
      }
    }
  }

  dispose() {
    this.disposed = true;
    this.enabled = false;
    this.clearTimers();
    this.stopRecognition();
  }
}
