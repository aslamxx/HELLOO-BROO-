import React, { useEffect, useRef, useState } from 'react';
import {
  Captions,
  Ear,
  MessageSquare,
  Mic,
  MicOff,
  PhoneOff,
  Radio,
} from 'lucide-react';
import type { WakeWordStatus } from '../services/alwaysOnWakeWord';
import type { AvatarScreenAnchor } from './HologramCanvas';

interface BottomControlDockProps {
  stageChromeDimmed?: boolean;
  onChromeHoverStart?: () => void;
  onChromeHoverEnd?: () => void;
  onWakeChrome?: () => void;
  voiceStatus: 'idle' | 'connecting' | 'listening' | 'speaking' | 'error';
  voiceMuted: boolean;
  isEonSpeaking: boolean;
  liveTranscriptEnabled: boolean;
  alwaysOnHearing: boolean;
  wakeWordStatus: WakeWordStatus;
  chatOpen: boolean;
  avatarScreenPosRef?: React.MutableRefObject<AvatarScreenAnchor>;
  onMicDroppedOnAvatar?: () => void;
  voiceDialogueSlot?: React.ReactNode;
  onToggleChat: () => void;
  onToggleVoice: () => void;
  onToggleVoiceMute: () => void;
  onToggleLiveTranscript: () => void;
  onToggleAlwaysOnHearing: () => void;
}

const DRAG_ACTIVATION_PX = 10;
const AVATAR_DROP_RADIUS_PX = 125;

export const BottomControlDock: React.FC<BottomControlDockProps> = ({
  stageChromeDimmed = false,
  onChromeHoverStart,
  onChromeHoverEnd,
  onWakeChrome,
  voiceStatus,
  voiceMuted,
  liveTranscriptEnabled,
  alwaysOnHearing,
  wakeWordStatus,
  chatOpen,
  avatarScreenPosRef,
  onMicDroppedOnAvatar,
  voiceDialogueSlot,
  onToggleChat,
  onToggleVoice,
  onToggleVoiceMute,
  onToggleLiveTranscript,
  onToggleAlwaysOnHearing,
}) => {
  const isVoiceActive = voiceStatus === 'listening' || voiceStatus === 'speaking';
  const isConnecting = voiceStatus === 'connecting';

  const [dragState, setDragState] = useState<{
    dragging: boolean;
    x: number;
    y: number;
    overAvatar: boolean;
  }>({ dragging: false, x: 0, y: 0, overAvatar: false });

  const pointerStartRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    moved: boolean;
  } | null>(null);
  const micButtonRef = useRef<HTMLButtonElement | null>(null);

  const isPointOverAvatar = (clientX: number, clientY: number): boolean => {
    const pos = avatarScreenPosRef?.current;
    if (!pos || !pos.visible) {
      const cx = window.innerWidth * 0.5;
      const cy = window.innerHeight * 0.45;
      return Math.hypot(clientX - cx, clientY - cy) < Math.min(window.innerWidth, window.innerHeight) * 0.22;
    }
    return Math.hypot(clientX - pos.x, clientY - pos.y) <= AVATAR_DROP_RADIUS_PX;
  };

  useEffect(() => {
    if (!dragState.dragging) return;
    const prevUserSelect = document.body.style.userSelect;
    document.body.style.userSelect = 'none';
    return () => {
      document.body.style.userSelect = prevUserSelect;
    };
  }, [dragState.dragging]);

  const handleMicPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 || isConnecting) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointerStartRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      moved: false,
    };
  };

  const handleMicPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const st = pointerStartRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    const dist = Math.hypot(e.clientX - st.startX, e.clientY - st.startY);
    if (!st.moved && dist >= DRAG_ACTIVATION_PX) {
      st.moved = true;
    }
    if (st.moved) {
      setDragState({
        dragging: true,
        x: e.clientX,
        y: e.clientY,
        overAvatar: isPointOverAvatar(e.clientX, e.clientY),
      });
    }
  };

  const finishMicPointer = (e: React.PointerEvent<HTMLButtonElement>, cancelled = false) => {
    const st = pointerStartRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    pointerStartRef.current = null;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore pointer capture release errors
    }

    if (st.moved) {
      const droppedOnAvatar = !cancelled && isPointOverAvatar(e.clientX, e.clientY);
      setDragState({ dragging: false, x: 0, y: 0, overAvatar: false });
      if (droppedOnAvatar && onMicDroppedOnAvatar) {
        onMicDroppedOnAvatar();
      }
      return;
    }

    if (!cancelled) {
      onToggleVoice();
    }
  };

  const avatarPos = avatarScreenPosRef?.current;

  return (
    <>
      {/* Subtle magnetic target highlight only when dragging */}
      {dragState.dragging && avatarPos && avatarPos.visible && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed z-30 -translate-x-1/2 -translate-y-1/2 rounded-full transition-all duration-150"
          style={{
            left: `${avatarPos.x}px`,
            top: `${avatarPos.y}px`,
            width: '220px',
            height: '220px',
            border: dragState.overAvatar
              ? '1.5px solid rgba(168, 85, 247, 0.9)'
              : '1px dashed rgba(168, 85, 247, 0.4)',
            background: dragState.overAvatar
              ? 'radial-gradient(circle, rgba(168, 85, 247, 0.2) 0%, transparent 72%)'
              : 'transparent',
          }}
        />
      )}

      {dragState.dragging && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${dragState.x}px`, top: `${dragState.y}px` }}
        >
          <div className="h-12 w-12 rounded-full eon-floating-capsule flex items-center justify-center border border-[#A855F7]/70 text-[#F4F4F6]">
            <Mic className="w-5 h-5 text-[#A855F7]" />
          </div>
        </div>
      )}

      {/* Floating VisionOS Bottom Voice Capsule */}
      <div
        onPointerEnter={onChromeHoverStart}
        onPointerLeave={onChromeHoverEnd}
        onPointerDown={onWakeChrome}
        onFocus={onWakeChrome}
        className={`pointer-events-none fixed inset-x-0 bottom-[calc(24px+env(safe-area-inset-bottom))] z-30 flex flex-col items-center gap-3 px-3 eon-stage-chrome ${
          stageChromeDimmed ? 'eon-stage-chrome-dimmed' : ''
        }`}
      >
        {voiceDialogueSlot}

        <div className="pointer-events-auto eon-floating-capsule px-2 py-1.5 flex items-center gap-1.5">
          {/* 1. Chat Shortcut */}
          <button
            type="button"
            onClick={onToggleChat}
            aria-label="Open AI Chat"
            title="AI Chat"
            className={`h-10 px-3.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap touch-manipulation ${
              chatOpen
                ? 'bg-[#A855F7]/22 text-[#F4F4F6] border border-[#A855F7]/45'
                : 'text-[#A1A1AA] hover:text-[#F4F4F6] hover:bg-white/[0.05] border border-transparent'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Chat</span>
          </button>

          {/* 2. Focal Talk / Live Voice Button */}
          <button
            ref={micButtonRef}
            type="button"
            onPointerDown={handleMicPointerDown}
            onPointerMove={handleMicPointerMove}
            onPointerUp={(e) => finishMicPointer(e, false)}
            onPointerCancel={(e) => finishMicPointer(e, true)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                if (!isConnecting) onToggleVoice();
              }
            }}
            disabled={isConnecting}
            aria-label={isVoiceActive ? 'End voice session' : 'Start live voice'}
            className={`h-10 px-5 rounded-full text-xs font-semibold inline-flex items-center gap-2 transition-all whitespace-nowrap select-none touch-none ${
              isVoiceActive
                ? 'bg-[#A855F7] text-[#F4F4F6] shadow-[0_0_24px_rgba(168,85,247,0.45)]'
                : isConnecting
                  ? 'bg-[#A855F7]/25 text-[#F4F4F6] border border-[#A855F7]/50'
                  : 'bg-[#A855F7]/18 hover:bg-[#A855F7]/28 text-[#F4F4F6] border border-[#A855F7]/45'
            } ${dragState.dragging ? 'opacity-30 scale-95' : ''}`}
          >
            {isVoiceActive ? (
              <>
                <PhoneOff className="w-3.5 h-3.5" />
                <span>End</span>
              </>
            ) : isConnecting ? (
              <>
                <Radio className="w-3.5 h-3.5 animate-pulse" />
                <span>Connecting</span>
              </>
            ) : (
              <>
                <Mic className="w-3.5 h-3.5 text-[#C084FC]" />
                <span>Talk</span>
              </>
            )}
          </button>

          {/* 3. Always-On Wake Word OR Live Mute */}
          {isVoiceActive ? (
            <button
              type="button"
              onClick={onToggleVoiceMute}
              aria-label={voiceMuted ? 'Unmute microphone' : 'Mute microphone'}
              title={voiceMuted ? 'Unmute' : 'Mute'}
              className={`h-10 w-10 rounded-full inline-flex items-center justify-center transition-colors touch-manipulation ${
                voiceMuted
                  ? 'bg-[#F43F5E]/20 text-[#FDA4AF] border border-[#F43F5E]/40'
                  : 'text-[#A1A1AA] hover:text-[#F4F4F6] hover:bg-white/[0.05] border border-transparent'
              }`}
            >
              {voiceMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleAlwaysOnHearing}
              aria-label={alwaysOnHearing ? 'Disable Always-On AEON' : 'Enable Always-On AEON'}
              title={
                alwaysOnHearing
                  ? wakeWordStatus === 'listening'
                    ? 'Listening for "AEON"'
                    : 'Always-On enabled'
                  : 'Enable "AEON" wake word'
              }
              className={`h-10 px-3.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap touch-manipulation ${
                alwaysOnHearing
                  ? 'bg-[#A855F7]/20 text-[#F4F4F6] border border-[#A855F7]/45'
                  : 'text-[#A1A1AA] hover:text-[#F4F4F6] hover:bg-white/[0.05] border border-transparent'
              }`}
            >
              <Ear className={`w-3.5 h-3.5 ${alwaysOnHearing ? 'text-[#A855F7]' : ''}`} />
              <span className="hidden sm:inline">AEON</span>
            </button>
          )}

          {/* Captions Toggle (only when live voice is active) */}
          {isVoiceActive && (
            <button
              type="button"
              onClick={onToggleLiveTranscript}
              aria-label={liveTranscriptEnabled ? 'Hide captions' : 'Show captions'}
              title={liveTranscriptEnabled ? 'Hide captions' : 'Show captions'}
              className={`h-10 w-10 rounded-full inline-flex items-center justify-center transition-colors touch-manipulation ${
                liveTranscriptEnabled
                  ? 'bg-[#A855F7]/20 text-[#F4F4F6] border border-[#A855F7]/45'
                  : 'text-[#A1A1AA] hover:text-[#F4F4F6] hover:bg-white/[0.05] border border-transparent'
              }`}
            >
              <Captions className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </>
  );
};
