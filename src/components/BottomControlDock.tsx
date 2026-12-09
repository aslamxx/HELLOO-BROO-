import React from 'react';
import {
  Keyboard,
  Mic,
  MicOff,
  Pause,
  PhoneOff,
  Play,
  Radio,
} from 'lucide-react';
import type { VoiceSessionStatus } from '../types/eon';

export const AEON_STARTER_WHISPERS: readonly string[] = [
  'Give me my 60-second daily pulse',
  'Help me untangle what’s on my mind',
  'Turn a rough idea into a prompt',
];

interface BottomControlDockProps {
  stageChromeDimmed?: boolean;
  onChromeHoverStart?: () => void;
  onChromeHoverEnd?: () => void;
  onWakeChrome?: () => void;
  voiceStatus: VoiceSessionStatus;
  voiceMuted: boolean;
  voicePaused: boolean;
  chatOpen: boolean;
  voiceDialogueSlot?: React.ReactNode;
  onStartTalking: (whisperPrompt?: string) => void;
  onEndVoice: () => void;
  onToggleVoiceMute: () => void;
  onToggleVoicePause: () => void;
  onKeyboardHandoff: () => void;
}

export const BottomControlDock: React.FC<BottomControlDockProps> = ({
  stageChromeDimmed = false,
  onChromeHoverStart,
  onChromeHoverEnd,
  onWakeChrome,
  voiceStatus,
  voiceMuted,
  voicePaused,
  chatOpen,
  voiceDialogueSlot,
  onStartTalking,
  onEndVoice,
  onToggleVoiceMute,
  onToggleVoicePause,
  onKeyboardHandoff,
}) => {
  const isConnecting = voiceStatus === 'connecting';
  const isVoiceLive = voiceStatus === 'listening' || voiceStatus === 'speaking';
  const isSessionActive = isConnecting || isVoiceLive;

  return (
    <>
      {/* Overlaid Layer A: AEON Welcome State (Open, unboxed floating lower-third — dissolves smoothly with zero layout shift) */}
      <div
        aria-hidden={isSessionActive}
        className={`pointer-events-none fixed inset-x-0 bottom-[calc(22px+env(safe-area-inset-bottom))] sm:bottom-[calc(32px+env(safe-area-inset-bottom))] z-20 flex flex-col items-center px-5 text-center aeon-welcome-layer ${
          isSessionActive ? 'aeon-welcome-hidden' : 'aeon-welcome-visible'
        }`}
      >
        <div className="max-w-lg flex flex-col items-center pointer-events-none">
          <h1 className="font-display text-[22px] sm:text-[24px] leading-[1.22] font-light tracking-[-0.02em] text-[#F4F4F6] uai-text-shadow-display [text-wrap:balance]">
            Unlimited voice. Living memory.
          </h1>
          <p className="mt-2 text-[13px] leading-relaxed text-[#A1A1AA] uai-text-shadow">
            No timers. No clutter. Just speak whenever you’re ready.
          </p>

          <button
            type="button"
            disabled={isSessionActive}
            onClick={() => onStartTalking()}
            className={`mt-5 aeon-start-pill inline-flex items-center justify-center gap-2.5 text-[13.5px] font-medium tracking-[0.01em] whitespace-nowrap select-none touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A855F7]/70 ${
              isSessionActive ? 'pointer-events-none' : 'pointer-events-auto'
            }`}
          >
            <Mic className="w-4 h-4 text-[#A855F7] shrink-0" />
            <span>Start Talking</span>
          </button>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 max-w-xl">
            {AEON_STARTER_WHISPERS.map((whisper) => (
              <button
                key={whisper}
                type="button"
                disabled={isSessionActive}
                onClick={() => onStartTalking(whisper)}
                className={`text-[11.5px] leading-snug text-[#A1A1AA] hover:text-[#F4F4F6] transition-colors duration-200 py-1 px-2 rounded-full hover:bg-white/[0.05] whitespace-nowrap touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A855F7]/70 ${
                  isSessionActive ? 'pointer-events-none' : 'pointer-events-auto'
                }`}
              >
                &ldquo;{whisper}&rdquo;
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Overlaid Layer B: Active Voice Captions & Minimal Bottom Control Pill (Mute, Pause, Keyboard Handoff, End) */}
      <div
        aria-hidden={!isSessionActive && voiceStatus !== 'error'}
        onPointerEnter={onChromeHoverStart}
        onPointerLeave={onChromeHoverEnd}
        onPointerDown={onWakeChrome}
        onFocus={onWakeChrome}
        className={`pointer-events-none fixed inset-x-0 bottom-[calc(24px+env(safe-area-inset-bottom))] z-30 flex flex-col items-center gap-3 px-4 aeon-active-dock-layer ${
          isSessionActive || voiceStatus === 'error'
            ? 'aeon-active-dock-visible'
            : 'aeon-active-dock-hidden'
        } ${isSessionActive ? 'eon-stage-chrome' : ''} ${
          isSessionActive && stageChromeDimmed ? 'eon-stage-chrome-dimmed' : ''
        }`}
      >
        {voiceDialogueSlot}

        {isSessionActive && (
          <div className="pointer-events-auto eon-floating-capsule px-2 py-1.5 flex items-center gap-1.5">
            {isConnecting ? (
              <div className="h-10 px-4 inline-flex items-center gap-2 text-xs font-medium text-[#F4F4F6]">
                <Radio className="w-3.5 h-3.5 text-[#A855F7] animate-pulse" />
                <span>Listening…</span>
              </div>
            ) : (
              <>
                {/* 1. Mute */}
                <button
                  type="button"
                  onClick={onToggleVoiceMute}
                  aria-label={voiceMuted ? 'Unmute microphone' : 'Mute microphone'}
                  title={voiceMuted ? 'Unmute' : 'Mute'}
                  className={`h-10 px-3.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap touch-manipulation ${
                    voiceMuted
                      ? 'bg-[#F43F5E]/18 text-[#FDA4AF] border border-[#F43F5E]/38'
                      : 'text-[#A1A1AA] hover:text-[#F4F4F6] hover:bg-white/[0.05] border border-transparent'
                  }`}
                >
                  {voiceMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                  <span className="hidden sm:inline">{voiceMuted ? 'Muted' : 'Mute'}</span>
                </button>

                {/* 2. Pause */}
                <button
                  type="button"
                  onClick={onToggleVoicePause}
                  aria-label={voicePaused ? 'Resume voice session' : 'Pause voice session'}
                  title={voicePaused ? 'Resume' : 'Pause'}
                  className={`h-10 px-3.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap touch-manipulation ${
                    voicePaused
                      ? 'bg-[#A855F7]/22 text-[#F4F4F6] border border-[#A855F7]/45'
                      : 'text-[#A1A1AA] hover:text-[#F4F4F6] hover:bg-white/[0.05] border border-transparent'
                  }`}
                >
                  {voicePaused ? (
                    <Play className="w-3.5 h-3.5 text-[#A855F7]" />
                  ) : (
                    <Pause className="w-3.5 h-3.5" />
                  )}
                  <span className="hidden sm:inline">{voicePaused ? 'Resume' : 'Pause'}</span>
                </button>

                {/* 3. Keyboard Handoff */}
                <button
                  type="button"
                  onClick={onKeyboardHandoff}
                  aria-label="Keyboard Handoff"
                  title="Keyboard Handoff"
                  className={`h-10 px-3.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap touch-manipulation ${
                    chatOpen
                      ? 'bg-[#A855F7]/22 text-[#F4F4F6] border border-[#A855F7]/45'
                      : 'text-[#A1A1AA] hover:text-[#F4F4F6] hover:bg-white/[0.05] border border-transparent'
                  }`}
                >
                  <Keyboard className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Keyboard</span>
                </button>
              </>
            )}

            {/* 4. End */}
            <button
              type="button"
              onClick={onEndVoice}
              aria-label="End voice session"
              title="End"
              className="h-10 px-4 rounded-full text-xs font-medium inline-flex items-center gap-1.5 bg-[#A855F7]/20 hover:bg-[#A855F7]/32 border border-[#A855F7]/45 text-[#F4F4F6] transition-colors whitespace-nowrap touch-manipulation"
            >
              <PhoneOff className="w-3.5 h-3.5 text-[#C084FC]" />
              <span>End</span>
            </button>
          </div>
        )}
      </div>
    </>
  );
};
