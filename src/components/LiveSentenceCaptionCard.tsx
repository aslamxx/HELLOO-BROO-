import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { History, Mic, MicOff, Volume2 } from 'lucide-react';
import type { AudioSpectrumFrame, VoiceSessionStatus } from '../types/eon';
import { AudioSpectrumBar } from './AudioSpectrumBar';

interface LiveSentenceCaptionCardProps {
  voiceStatus: VoiceSessionStatus;
  voiceStatusText: string;
  voiceMuted: boolean;
  liveTranscriptEnabled: boolean;
  userSentence: string;
  userSentenceKey: number;
  agentSentence: string;
  agentSentenceKey: number;
  savedMessageCount: number;
  dockCollapsed: boolean;
  audioSpectrumRef: React.MutableRefObject<AudioSpectrumFrame>;
  onToggleMute: () => void;
  onClearUserSentence: () => void;
  onOpenChatOverlay: () => void;
}

/**
 * Extracts only the active/latest single sentence from a streaming transcript buffer
 * so on-stage Live Voice captions stay calm, cinematic, and readable one sentence at a time
 * while the full turn is preserved silently in the background.
 */
export function extractActiveSentence(rawText: string): {
  sentence: string;
  sentenceIndex: number;
} {
  const normalized = rawText.replace(/\s+/g, ' ').trim();
  if (!normalized) return { sentence: '', sentenceIndex: 0 };

  // Split into sentences preserving trailing punctuation (. ! ? …)
  const segments = normalized
    .match(/[^.!?…]+(?:[.!?…]+|$)/g)
    ?.map((seg) => seg.trim())
    .filter(Boolean);

  if (!segments || segments.length === 0) {
    return { sentence: normalized, sentenceIndex: 1 };
  }

  let active = segments[segments.length - 1];
  let index = segments.length;

  // If a speaker delivers a very long unpunctuated run-on utterance, pace by latest clause
  if (active.length > 155) {
    const clauses = active
      .split(/(?<=[,;:\u2014])\s+/)
      .map((c) => c.trim())
      .filter(Boolean);
    if (clauses.length > 1) {
      let tail = clauses[clauses.length - 1];
      if (tail.length < 36 && clauses.length >= 2) {
        tail = `${clauses[clauses.length - 2]} ${tail}`;
      }
      active = tail;
      index = segments.length * 100 + clauses.length;
    } else {
      // Soft rolling window aligned on word boundaries
      const words = active.split(' ');
      const chunkSize = 18;
      const chunkIdx = Math.floor((words.length - 1) / chunkSize);
      active = words.slice(chunkIdx * chunkSize).join(' ');
      index = segments.length * 100 + chunkIdx + 1;
    }
  }

  return { sentence: active, sentenceIndex: index };
}

export const LiveSentenceCaptionCard: React.FC<LiveSentenceCaptionCardProps> = ({
  voiceStatus,
  voiceStatusText,
  voiceMuted,
  liveTranscriptEnabled,
  userSentence,
  userSentenceKey,
  agentSentence,
  agentSentenceKey,
  savedMessageCount,
  dockCollapsed,
  audioSpectrumRef,
  onToggleMute,
  onClearUserSentence,
  onOpenChatOverlay,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const isVoiceLive = voiceStatus === 'listening' || voiceStatus === 'speaking';

  const kineticTransition = prefersReducedMotion
    ? { duration: 0.12 }
    : { type: 'spring' as const, stiffness: 410, damping: 32, mass: 0.72 };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 8, scale: 0.98 }}
      transition={kineticTransition}
      className={`pointer-events-auto rounded-3xl uai-watercolor-caption px-4 py-3 sm:px-5 sm:py-3.5 space-y-2 sm:space-y-2.5 overflow-hidden ${
        dockCollapsed ? 'max-h-[28dvh] sm:max-h-[34dvh]' : 'max-h-[21dvh] sm:max-h-[26dvh]'
      }`}
    >
      {/* Borderless Watercolor Header Strip */}
      <div className="flex items-center justify-between gap-2 sm:gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <Volume2 className="w-3.5 h-3.5 text-[#E879F9] drop-shadow-[0_0_8px_rgba(232,121,249,0.7)] shrink-0" />
          <span className="font-mono text-[10px] sm:text-[10.5px] font-semibold tracking-[0.12em] sm:tracking-[0.14em] uppercase text-[#F5D0FE] uai-text-shadow-active truncate">
            {voiceStatus === 'speaking'
              ? 'Vocal Flow · EON Speaking'
              : voiceStatus === 'listening'
                ? 'Vocal Flow · Listening'
                : 'Voice Issue'}
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {isVoiceLive && (
            <div className="hidden sm:block w-24">
              <AudioSpectrumBar
                audioSpectrumRef={audioSpectrumRef}
                active={isVoiceLive}
                speaking={voiceStatus === 'speaking'}
              />
            </div>
          )}

          <button
            type="button"
            onClick={onOpenChatOverlay}
            title="Open full saved conversation history (or drag Mic onto EON)"
            className="min-h-[28px] sm:min-h-0 px-2.5 py-1 rounded-lg uai-watercolor-chip text-[11px] font-medium text-[#CFFAFE] hover:text-white uai-text-shadow-cyan flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 touch-manipulation"
          >
            <History className="w-3.5 h-3.5 text-[#67E8F9] shrink-0" />
            <span>History</span>
            {savedMessageCount > 0 && (
              <span className="font-mono text-[10px] text-[#F0ABFC] tabular-nums">
                {savedMessageCount}
              </span>
            )}
          </button>

          {isVoiceLive && (
            <button
              type="button"
              onClick={onToggleMute}
              className="min-h-[28px] sm:min-h-0 px-2.5 py-1 rounded-lg uai-watercolor-chip text-[11px] font-medium text-[#F5F3FF] hover:text-white uai-text-shadow flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 touch-manipulation"
            >
              {voiceMuted ? (
                <MicOff className="w-3.5 h-3.5 text-[#F43F5E]" />
              ) : (
                <Mic className="w-3.5 h-3.5 text-[#E879F9]" />
              )}
              <span>{voiceMuted ? 'Muted' : 'Mic On'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Mobile Spectrum Bar */}
      {isVoiceLive && (
        <div className="sm:hidden">
          <AudioSpectrumBar
            audioSpectrumRef={audioSpectrumRef}
            active={isVoiceLive}
            speaking={voiceStatus === 'speaking'}
          />
        </div>
      )}

      {/* Error Message */}
      {voiceStatus === 'error' && voiceStatusText && (
        <p className="text-xs sm:text-sm text-[#FDA4AF] uai-text-shadow leading-relaxed">
          {voiceStatusText}
        </p>
      )}

      {/* Single-Sentence Kinetic User Input Caption ("EON Hears · You") — Soft Cyan Watercolor Mist */}
      {isVoiceLive && liveTranscriptEnabled && (
        <div
          aria-live="polite"
          className="rounded-2xl bg-[radial-gradient(90%_140%_at_15%_0%,rgba(56,189,248,0.14)_0%,rgba(12,10,22,0.34)_68%,rgba(6,6,9,0.16)_100%)] px-3 py-2 space-y-1 overflow-hidden"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] tracking-[0.14em] uppercase text-[#67E8F9] uai-text-shadow-cyan">
              EON Hears · You
            </span>
            <div className="flex items-center gap-2.5">
              <span className="font-mono text-[9.5px] tracking-[0.1em] uppercase text-[#B5AEC9] uai-text-shadow hidden sm:inline">
                Saving full log silently
              </span>
              {userSentence && (
                <button
                  type="button"
                  onClick={onClearUserSentence}
                  className="text-[10.5px] font-medium text-[#C7C3D8] hover:text-white uai-text-shadow transition-colors"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          <div className="relative min-h-[22px] overflow-hidden">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.p
                key={userSentence ? `u-sent-${userSentenceKey}` : 'u-idle'}
                initial={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, y: 10, scale: 0.985 }
                }
                animate={
                  prefersReducedMotion
                    ? { opacity: 1 }
                    : { opacity: 1, y: 0, scale: 1 }
                }
                exit={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, y: -10, scale: 0.985 }
                }
                transition={kineticTransition}
                className="text-[13px] sm:text-[14px] text-[#F5F3FF] uai-text-shadow-cyan leading-snug"
              >
                {userSentence || (
                  <span className="text-[#C7C3D8] uai-text-shadow">
                    {voiceMuted
                      ? 'Microphone muted — unmute to transcribe your voice.'
                      : 'Listening — speak naturally or drag Mic onto EON for full transcript...'}
                  </span>
                )}
              </motion.p>
            </AnimatePresence>
          </div>
        </div>
      )}

      {/* Minimal Hint when User Transcript Hidden & EON Hasn't Spoken Yet */}
      {isVoiceLive && !liveTranscriptEnabled && !agentSentence && (
        <p className="text-xs sm:text-sm text-[#D8D2EC] uai-text-shadow leading-relaxed">
          Listening — drag Mic onto EON anytime to open your full saved transcript.
        </p>
      )}

      {/* Single-Sentence Kinetic EON Spoken Caption */}
      {agentSentence && (
        <div
          aria-live="polite"
          className={`space-y-0.5 overflow-hidden ${
            isVoiceLive && liveTranscriptEnabled ? 'pt-1.5' : ''
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] tracking-[0.14em] uppercase text-[#F0ABFC] uai-text-shadow-active">
              EON
            </span>
            <span className="font-mono text-[9.5px] tracking-[0.12em] uppercase text-[#B5AEC9] uai-text-shadow">
              Live Sentence
            </span>
          </div>
          <div className="relative min-h-[26px] overflow-hidden">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.p
                key={`a-sent-${agentSentenceKey}`}
                initial={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, y: 12, scale: 0.985 }
                }
                animate={
                  prefersReducedMotion
                    ? { opacity: 1 }
                    : { opacity: 1, y: 0, scale: 1 }
                }
                exit={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, y: -12, scale: 0.985 }
                }
                transition={kineticTransition}
                className="font-display text-[15px] sm:text-[17px] font-medium text-[#FFF5FC] uai-text-shadow-display leading-[1.48] tracking-[0.01em]"
              >
                {agentSentence}
              </motion.p>
            </AnimatePresence>
          </div>
        </div>
      )}
    </motion.div>
  );
};
