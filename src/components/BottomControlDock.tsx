import React, { useEffect, useRef } from 'react';
import {
  Keyboard,
  Layers,
  Mic,
  MicOff,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  AeonPedestalMode,
  AudioSpectrumFrame,
  VoiceSessionStatus,
} from '../types/eon';
import { useAssistantSession } from '../context/AssistantSessionContext';
import { aeonSoundEngine } from '../engine/audio/aeonSoundEngine';

export const AEON_STARTER_WHISPERS: readonly string[] = [
  'Give me my 60-second daily pulse',
  'Help me untangle what’s on my mind',
  'Turn a rough idea into a prompt',
];

export const DEFAULT_CURIOSITY_FALLBACK =
  'No timers. No clutter. Just speak whenever you’re ready.';

interface BottomControlDockProps {
  stageChromeDimmed?: boolean;
  onChromeHoverStart?: () => void;
  onChromeHoverEnd?: () => void;
  onWakeChrome?: () => void;
  voiceStatus: VoiceSessionStatus;
  voiceMuted: boolean;
  voicePaused: boolean;
  chatOpen: boolean;
  /** Live memory/connector-aware curiosity-gap subtitle displayed in IDLE_LANDING */
  curiosityStatusLine?: string;
  userSentence?: string;
  savedMessageCount?: number;
  audioSpectrumRef?: React.MutableRefObject<AudioSpectrumFrame>;
  /** Optional Live Projection Card rendered cleanly above subtitles & Live Audio Capsule */
  projectionCardSlot?: React.ReactNode;
  hasProjectionCard?: boolean;
  voiceDialogueSlot?: React.ReactNode;
  onStartTalking: (whisperPrompt?: string) => void;
  onEndVoice: () => void;
  onToggleVoiceMute: () => void;
  onToggleVoicePause: () => void;
  onKeyboardHandoff: () => void;
  onBargeIn?: () => void;
  onOpenBeyondSuite?: () => void;
}

const BAR_COUNT = 6;
const BAR_PHASE_OFFSETS = [0.2, 0.9, 1.7, 2.5, 3.3, 4.1];
const BAR_WEIGHTS = [0.62, 0.88, 1.0, 0.96, 0.82, 0.58];

// RGB palette helpers for zero-GC smooth color transitions on voice onset
const RGB_IDLE: readonly [number, number, number] = [148, 152, 174];
const RGB_CYAN: readonly [number, number, number] = [56, 189, 248];
const RGB_VIOLET: readonly [number, number, number] = [168, 85, 247];
const RGB_MAGENTA: readonly [number, number, number] = [217, 70, 239];
const RGB_ROSE_GLOW: readonly [number, number, number] = [245, 208, 254];
const RGB_MUTED: readonly [number, number, number] = [113, 113, 122];

function lerpChannel(a: number, b: number, t: number): number {
  return Math.round(a + (b - a) * t);
}

/**
 * 6-bar real-time mic/voice-reactive waveform (2px rounded bars) driven by damped
 * harmonic spring physics (`F = -k*(x - target) - c*v`) with smooth per-bar RGB color
 * & glow transitions on voice onset — updated directly on DOM styles inside rAF
 * for zero React re-renders per frame.
 */
const CapsuleWaveform: React.FC<{
  audioSpectrumRef?: React.MutableRefObject<AudioSpectrumFrame>;
  mode: 'LISTENING' | 'SPEAKING';
  pedestalMode: AeonPedestalMode;
  muted: boolean;
}> = ({ audioSpectrumRef, mode, pedestalMode, muted }) => {
  const barRefs = useRef<Array<HTMLSpanElement | null>>([]);

  useEffect(() => {
    let rafId = 0;
    let lastMs = performance.now();
    const pos = new Float32Array(BAR_COUNT).fill(0.22);
    const vel = new Float32Array(BAR_COUNT).fill(0);
    const onsetMix = new Float32Array(BAR_COUNT).fill(0);
    let voiceOnsetEnvelope = 0;

    // Damped harmonic spring constants (crisp responsive bounce, zero ringing)
    const stiffness = 245;
    const damping = 18.5;

    const frame = (nowMs: number) => {
      const dt = Math.min(0.04, Math.max(0.004, (nowMs - lastMs) / 1000));
      lastMs = nowMs;
      const t = nowMs * 0.0052;
      const spec = audioSpectrumRef?.current;

      const energy = muted
        ? 0
        : mode === 'SPEAKING'
          ? Math.max(spec?.agent ?? 0, (spec?.agentMid ?? 0) * 0.95)
          : Math.max(spec?.mic ?? 0, (spec?.micMid ?? 0) * 0.92);
      const bass = muted ? 0 : mode === 'SPEAKING' ? (spec?.agentBass ?? 0) : (spec?.micBass ?? 0);
      const treble = muted
        ? 0
        : mode === 'SPEAKING'
          ? (spec?.agentTreble ?? 0)
          : (spec?.micTreble ?? 0);

      // Voice-onset detector: quick attack when vocal energy rises above noise floor, graceful release
      const rawOnset = muted ? 0 : Math.min(1, Math.max(0, (energy - 0.045) / 0.24));
      const onsetRate = rawOnset > voiceOnsetEnvelope ? 14.0 : 5.2;
      voiceOnsetEnvelope += (rawOnset - voiceOnsetEnvelope) * Math.min(1, dt * onsetRate);

      // Determine active target top/bottom colors from state + pedestal vibe mode
      const activeBottom =
        mode === 'SPEAKING'
          ? RGB_VIOLET
          : pedestalMode === 'spark'
            ? RGB_MAGENTA
            : RGB_VIOLET;
      const activeTop =
        mode === 'SPEAKING'
          ? RGB_MAGENTA
          : pedestalMode === 'pulse'
            ? RGB_CYAN
            : pedestalMode === 'spark'
              ? RGB_ROSE_GLOW
              : RGB_CYAN;

      for (let i = 0; i < BAR_COUNT; i++) {
        const bandBias = i < 2 ? bass : i > 3 ? treble : energy;
        const idleBreath = muted ? 0.14 : 0.2 + 0.08 * Math.sin(t + BAR_PHASE_OFFSETS[i]);
        const target = Math.min(
          1.0,
          Math.max(
            0.14,
            idleBreath +
              (energy * 0.62 + bandBias * 0.72) *
                BAR_WEIGHTS[i] *
                (0.84 + 0.24 * Math.sin(t * 2.2 + i * 1.15))
          )
        );

        // Semi-implicit Euler spring integration
        const force = (target - pos[i]) * stiffness - vel[i] * damping;
        vel[i] += force * dt;
        pos[i] = Math.min(1.06, Math.max(0.12, pos[i] + vel[i] * dt));

        // Per-bar ripple-staggered voice-onset color transition (center bars ignite slightly first)
        const centerDist = Math.abs(i - (BAR_COUNT - 1) * 0.5) / ((BAR_COUNT - 1) * 0.5);
        const barTargetMix = muted
          ? 0
          : Math.min(1, Math.max(0, voiceOnsetEnvelope * (1.16 - centerDist * 0.26) + (pos[i] - 0.34) * 0.65));
        onsetMix[i] += (barTargetMix - onsetMix[i]) * Math.min(1, dt * 11.5);

        const el = barRefs.current[i];
        if (el) {
          el.style.transform = `scaleY(${pos[i].toFixed(3)})`;
          if (muted) {
            el.style.background = `rgb(${RGB_MUTED[0]}, ${RGB_MUTED[1]}, ${RGB_MUTED[2]})`;
            el.style.boxShadow = 'none';
          } else {
            const m = onsetMix[i];
            const bR = lerpChannel(RGB_IDLE[0], activeBottom[0], 0.32 + m * 0.68);
            const bG = lerpChannel(RGB_IDLE[1], activeBottom[1], 0.32 + m * 0.68);
            const bB = lerpChannel(RGB_IDLE[2], activeBottom[2], 0.32 + m * 0.68);
            const tR = lerpChannel(RGB_IDLE[0], activeTop[0], 0.28 + m * 0.72);
            const tG = lerpChannel(RGB_IDLE[1], activeTop[1], 0.28 + m * 0.72);
            const tB = lerpChannel(RGB_IDLE[2], activeTop[2], 0.28 + m * 0.72);
            el.style.background = `linear-gradient(to top, rgb(${bR},${bG},${bB}), rgb(${tR},${tG},${tB}))`;
            const glowAlpha = (m * 0.52).toFixed(2);
            el.style.boxShadow =
              m > 0.14 ? `0 0 8px rgba(${tR},${tG},${tB},${glowAlpha})` : 'none';
          }
        }
      }
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [audioSpectrumRef, mode, pedestalMode, muted]);

  return (
    <span
      aria-hidden="true"
      className="inline-flex items-center gap-[3px] h-4 px-0.5 shrink-0"
    >
      {BAR_PHASE_OFFSETS.map((_, idx) => (
        <span
          key={idx}
          ref={(el) => {
            barRefs.current[idx] = el;
          }}
          className="w-[2px] h-4 rounded-full origin-center will-change-transform"
          style={{
            transform: 'scaleY(0.22)',
            background: 'rgb(148, 152, 174)',
          }}
        />
      ))}
    </span>
  );
};

export const BottomControlDock: React.FC<BottomControlDockProps> = ({
  stageChromeDimmed = false,
  onChromeHoverStart,
  onChromeHoverEnd,
  onWakeChrome,
  voiceStatus,
  voiceMuted,
  voicePaused,
  chatOpen,
  curiosityStatusLine,
  userSentence = '',
  savedMessageCount = 0,
  audioSpectrumRef,
  projectionCardSlot,
  hasProjectionCard = false,
  voiceDialogueSlot,
  onStartTalking,
  onEndVoice,
  onToggleVoiceMute,
  onKeyboardHandoff,
  onBargeIn,
  onOpenBeyondSuite,
}) => {
  const { assistantState, pedestalMode, audioReady } = useAssistantSession();
  const isConnecting = voiceStatus === 'connecting';
  const isVoiceLive = voiceStatus === 'listening' || voiceStatus === 'speaking';
  const isSessionActive = isConnecting || isVoiceLive || assistantState !== 'IDLE_LANDING';

  const capsuleStateClass =
    assistantState === 'SPEAKING'
      ? 'aeon-live-capsule-speaking'
      : assistantState === 'THINKING'
        ? 'aeon-live-capsule-thinking'
        : 'aeon-live-capsule-listening';

  const handleCapsuleClick = () => {
    if (assistantState === 'SPEAKING') {
      onBargeIn?.();
    }
  };

  const handlePrimaryStart = (whisper?: string) => {
    aeonSoundEngine.playMicEngage();
    onStartTalking(whisper);
  };

  const trimmedUserLine = userSentence.trim();
  const resolvedStatusLine = curiosityStatusLine?.trim() || DEFAULT_CURIOSITY_FALLBACK;

  return (
    <>
      {/* Layer A: Flagship IDLE_LANDING Lower Third (Open, unboxed, tightened vertical rhythm + Dynamic Curiosity-Gap Status Line) */}
      <div
        aria-hidden={isSessionActive}
        className={`pointer-events-none fixed inset-x-0 bottom-[calc(20px+env(safe-area-inset-bottom))] sm:bottom-[calc(28px+env(safe-area-inset-bottom))] z-20 flex flex-col items-center px-5 text-center aeon-welcome-layer ${
          isSessionActive ? 'aeon-welcome-hidden' : 'aeon-welcome-visible'
        }`}
      >
        <div className="max-w-xl flex flex-col items-center pointer-events-none">
          <h1 className="font-display text-[23px] sm:text-[26px] leading-[1.18] font-light tracking-[-0.02em] text-[#F4F4F6] uai-text-shadow-display [text-wrap:balance]">
            Unlimited voice. Living memory.
          </h1>
          <p className="mt-1.5 max-w-md text-[13px] leading-snug text-[#B4B4C2] uai-text-shadow [text-wrap:balance]">
            {resolvedStatusLine}
          </p>

          <button
            type="button"
            disabled={isSessionActive}
            onClick={() => handlePrimaryStart()}
            className={`mt-4 aeon-start-pill inline-flex items-center justify-center gap-2.5 text-[13.5px] font-medium tracking-[0.01em] whitespace-nowrap select-none touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D946EF]/70 ${
              isSessionActive ? 'pointer-events-none' : 'pointer-events-auto'
            }`}
          >
            <span className="relative inline-flex items-center justify-center">
              <Mic className="w-4 h-4 text-[#E9D5FF] shrink-0" />
            </span>
            <span>Start Talking</span>
            {audioReady && (
              <span className="inline-flex items-center gap-1.5 pl-2.5 ml-0.5 border-l border-white/[0.14] text-[10.5px] font-normal tracking-[0.02em] text-[#E9D5FF]/80">
                <span
                  aria-hidden="true"
                  className="w-1.5 h-1.5 rounded-full bg-[#C084FC] aeon-ready-dot"
                />
                <span>Voice ready</span>
              </span>
            )}
          </button>

          <div className="mt-3 flex flex-wrap items-center justify-center gap-2 max-w-2xl">
            {AEON_STARTER_WHISPERS.map((whisper) => (
              <button
                key={whisper}
                type="button"
                disabled={isSessionActive}
                onClick={() => handlePrimaryStart(whisper)}
                className={`aeon-whisper-chip inline-flex items-center gap-1.5 text-[11.5px] leading-snug py-1.5 px-3 whitespace-nowrap touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A855F7]/70 ${
                  isSessionActive ? 'pointer-events-none' : 'pointer-events-auto'
                }`}
              >
                <Sparkles className="w-3 h-3 text-[#C084FC]/75 shrink-0" />
                <span>{whisper}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Standalone Projection Card slot when previewed or retained outside an active voice session */}
      {!isSessionActive && voiceStatus !== 'error' && (
        <div className="pointer-events-none fixed inset-x-0 bottom-[calc(210px+env(safe-area-inset-bottom))] sm:bottom-[calc(224px+env(safe-area-inset-bottom))] z-30 flex justify-center px-4">
          {projectionCardSlot}
        </div>
      )}

      {/* Layer B: Live Projection Card + Floating Subtitles + Compact Live Audio Capsule */}
      <div
        aria-hidden={!isSessionActive && voiceStatus !== 'error'}
        onPointerEnter={onChromeHoverStart}
        onPointerLeave={onChromeHoverEnd}
        onPointerDown={onWakeChrome}
        onFocus={onWakeChrome}
        className={`pointer-events-none fixed inset-x-0 bottom-[calc(22px+env(safe-area-inset-bottom))] sm:bottom-[calc(28px+env(safe-area-inset-bottom))] z-30 flex flex-col items-center gap-3 px-4 aeon-active-dock-layer ${
          isSessionActive || voiceStatus === 'error'
            ? 'aeon-active-dock-visible'
            : 'aeon-active-dock-hidden'
        } ${isSessionActive ? 'eon-stage-chrome' : ''} ${
          isSessionActive && stageChromeDimmed && !hasProjectionCard
            ? 'eon-stage-chrome-dimmed'
            : ''
        }`}
      >
        {/* Structured Output Mini-Card hovering cleanly above subtitles & Live Audio Capsule */}
        {(isSessionActive || voiceStatus === 'error') && projectionCardSlot}

        {/* Clean 2-line floating subtitles (only visible during SPEAKING or error) */}
        {voiceDialogueSlot}

        {isSessionActive && (
          <div className="pointer-events-auto flex items-center justify-center gap-2 sm:gap-2.5 max-w-full">
            {/* Left Flanking Subtle Controls: Keyboard + Mic Mute */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={onKeyboardHandoff}
                aria-label="Keyboard handoff"
                title="Keyboard"
                className={`h-9 w-9 rounded-full flex items-center justify-center transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] touch-manipulation ${
                  chatOpen
                    ? 'bg-[#A855F7]/24 border border-[#A855F7]/50 text-[#F4F4F6]'
                    : 'bg-[#060609]/75 hover:bg-white/[0.08] border border-white/[0.08] text-[#A1A1AA] hover:text-[#F4F4F6] backdrop-blur-xl'
                }`}
              >
                <Keyboard className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={onToggleVoiceMute}
                aria-label={voiceMuted ? 'Unmute microphone' : 'Mute microphone'}
                title={voiceMuted ? 'Unmute Mic' : 'Mute Mic'}
                className={`h-9 w-9 rounded-full flex items-center justify-center transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] touch-manipulation ${
                  voiceMuted
                    ? 'bg-[#F43F5E]/20 border border-[#F43F5E]/45 text-[#FDA4AF]'
                    : 'bg-[#060609]/75 hover:bg-white/[0.08] border border-white/[0.08] text-[#A1A1AA] hover:text-[#F4F4F6] backdrop-blur-xl'
                }`}
              >
                {voiceMuted ? (
                  <MicOff className="w-3.5 h-3.5" />
                ) : (
                  <Mic className="w-3.5 h-3.5" />
                )}
              </button>
            </div>

            {/* Center Compact Live Audio Capsule */}
            <div className="relative min-w-0">
              {/* Thin outer breath/progress ring while AEON is SPEAKING */}
              {assistantState === 'SPEAKING' && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-[4px] rounded-full aeon-capsule-breath-ring"
                />
              )}

              <button
                type="button"
                onClick={handleCapsuleClick}
                aria-label={
                  assistantState === 'SPEAKING'
                    ? 'Interrupt AEON and start listening'
                    : assistantState === 'THINKING'
                      ? 'AEON is thinking'
                      : 'AEON is listening'
                }
                title={
                  assistantState === 'SPEAKING'
                    ? 'Tap or press Space to interrupt'
                    : undefined
                }
                className={`aeon-live-capsule ${capsuleStateClass} h-11 min-w-[205px] max-w-[min(62vw,340px)] px-4 inline-flex items-center justify-center gap-3 select-none touch-manipulation ${
                  assistantState === 'SPEAKING'
                    ? 'cursor-pointer hover:scale-[1.015] active:scale-[0.985]'
                    : 'cursor-default'
                }`}
              >
                {assistantState === 'THINKING' ? (
                  <>
                    <span
                      aria-hidden="true"
                      className="w-10 h-[3px] rounded-full aeon-liquid-shimmer shrink-0"
                    />
                    <span className="text-[12.5px] font-medium text-[#E9D5FF] truncate">
                      {trimmedUserLine || 'Thinking…'}
                    </span>
                  </>
                ) : assistantState === 'SPEAKING' ? (
                  <>
                    <CapsuleWaveform
                      audioSpectrumRef={audioSpectrumRef}
                      mode="SPEAKING"
                      pedestalMode={pedestalMode}
                      muted={false}
                    />
                    <span className="text-[12px] font-medium text-[#F5D0FE] truncate">
                      Tap or Space to speak
                    </span>
                  </>
                ) : (
                  <>
                    <CapsuleWaveform
                      audioSpectrumRef={audioSpectrumRef}
                      mode="LISTENING"
                      pedestalMode={pedestalMode}
                      muted={voiceMuted || voicePaused}
                    />
                    <span className="text-[12.5px] font-normal text-[#E4E4EC] truncate transition-opacity duration-300">
                      {voiceMuted
                        ? 'Mic muted'
                        : voicePaused
                          ? 'Paused'
                          : trimmedUserLine || 'Listening…'}
                    </span>
                  </>
                )}
              </button>
            </div>

            {/* Right Flanking Subtle Controls: Beyond Suite + End Session (×) */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={onOpenBeyondSuite}
                aria-label="Beyond Suite"
                title="Beyond Suite · History & Workspace"
                className="relative h-9 w-9 rounded-full bg-[#060609]/75 hover:bg-white/[0.08] border border-white/[0.08] text-[#A1A1AA] hover:text-[#F4F4F6] backdrop-blur-xl flex items-center justify-center transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] touch-manipulation"
              >
                <Layers className="w-3.5 h-3.5" />
                {savedMessageCount > 0 && (
                  <span
                    aria-hidden="true"
                    className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[#A855F7]"
                  />
                )}
              </button>

              <button
                type="button"
                onClick={onEndVoice}
                aria-label="End voice session"
                title="End session"
                className="h-9 w-9 rounded-full bg-[#A855F7]/18 hover:bg-[#F43F5E]/24 border border-[#A855F7]/38 hover:border-[#F43F5E]/45 text-[#E9D5FF] hover:text-[#FDA4AF] backdrop-blur-xl flex items-center justify-center transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] touch-manipulation"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
};
