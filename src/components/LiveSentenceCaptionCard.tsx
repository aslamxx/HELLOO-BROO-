import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import type { AudioSpectrumFrame, VoiceSessionStatus } from '../types/eon';
import { useAssistantSession } from '../context/AssistantSessionContext';

interface LiveSentenceCaptionCardProps {
  voiceStatus: VoiceSessionStatus;
  voiceStatusText: string;
  voiceMuted: boolean;
  voicePaused?: boolean;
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
  if (active.length > 140) {
    const clauses = active
      .split(/(?<=[,;:\u2014])\s+/)
      .map((c) => c.trim())
      .filter(Boolean);
    if (clauses.length > 1) {
      let tail = clauses[clauses.length - 1];
      if (tail.length < 34 && clauses.length >= 2) {
        tail = `${clauses[clauses.length - 2]} ${tail}`;
      }
      active = tail;
      index = segments.length * 100 + clauses.length;
    } else {
      const words = active.split(' ');
      const chunkSize = 16;
      const chunkIdx = Math.floor((words.length - 1) / chunkSize);
      active = words.slice(chunkIdx * chunkSize).join(' ');
      index = segments.length * 100 + chunkIdx + 1;
    }
  }

  return { sentence: active, sentenceIndex: index };
}

/**
 * Clean, unboxed centered floating subtitles anchored directly above the bottom
 * Live Audio Capsule (max 2 lines with soft vertical gradient dissolve so older lines
 * vanish cleanly and never overlap AEON's face or chest).
 */
export const LiveSentenceCaptionCard: React.FC<LiveSentenceCaptionCardProps> = ({
  voiceStatus,
  voiceStatusText,
  liveTranscriptEnabled,
  agentSentence,
  agentSentenceKey,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const { assistantState } = useAssistantSession();

  const subtitleTransition = prefersReducedMotion
    ? { duration: 0.14 }
    : { duration: 0.38, ease: [0.22, 1, 0.36, 1] as const };

  // Unobtrusive error notice if voice fails to connect
  if (voiceStatus === 'error' && voiceStatusText) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 6 }}
        transition={subtitleTransition}
        className="pointer-events-auto max-w-md rounded-full eon-smoked-surface px-4 py-2 text-center"
      >
        <p className="text-xs text-[#FDA4AF] leading-snug">{voiceStatusText}</p>
      </motion.div>
    );
  }

  const showSubtitle =
    liveTranscriptEnabled &&
    Boolean(agentSentence) &&
    (assistantState === 'SPEAKING' || voiceStatus === 'speaking');

  if (!showSubtitle) {
    return null;
  }

  return (
    <div
      aria-live="polite"
      className="pointer-events-none w-full max-w-[540px] px-4 text-center aeon-subtitle-mask"
    >
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.p
          key={`aeon-sub-${agentSentenceKey}`}
          initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
          animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
          transition={subtitleTransition}
          className="font-display text-[15px] sm:text-[17px] font-normal leading-[1.45] tracking-[-0.01em] text-[#F4F4F6] uai-text-shadow-display line-clamp-2 [text-wrap:balance]"
        >
          {agentSentence}
        </motion.p>
      </AnimatePresence>
    </div>
  );
};
