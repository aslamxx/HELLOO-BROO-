import React, { useCallback, useRef, useState } from 'react';
import { AnimatePresence, motion, useMotionValue, useSpring } from 'motion/react';
import {
  AudioLines,
  Camera,
  Captions,
  ChevronDown,
  ChevronUp,
  Ear,
  Image as ImageIcon,
  Layers,
  Loader2,
  MessageCircle,
  MessageSquare,
  Mic,
  MicOff,
  RotateCcw,
  Volume2,
  Wind,
} from 'lucide-react';
import type {
  BackdropSceneId,
  CameraPreset,
  EonVisualMode,
  HologramPreset,
  VoiceSessionStatus,
} from '../types/eon';
import type { CosmicEventType } from '../engine/cosmos/cosmicEventDirector';
import type { WakeWordStatus } from '../services/alwaysOnWakeWord';
import { VisualModeBar } from './VisualModeBar';

export type DockPopoverId = 'none' | 'music' | 'modes';

export interface AvatarScreenPosition {
  x: number;
  y: number;
  visible: boolean;
}

interface BottomControlDockProps {
  activePreset: HologramPreset;
  collapsed: boolean;
  idleOrbit: boolean;
  motionBlurEnabled: boolean;
  backdropScene: BackdropSceneId;
  activePopover: DockPopoverId;
  activeVisualMode: EonVisualMode;
  lastCosmicEvent: string | null;
  voiceStatus: VoiceSessionStatus;
  voiceMuted: boolean;
  isEonSpeaking: boolean;
  liveTranscriptEnabled: boolean;
  alwaysOnHearing: boolean;
  wakeWordStatus: WakeWordStatus;
  chatOpen: boolean;
  voiceDialogueSlot?: React.ReactNode;
  avatarScreenPosRef?: React.MutableRefObject<AvatarScreenPosition>;
  onMicDroppedOnAvatar?: () => void;
  onChangePopover: (target: DockPopoverId) => void;
  onToggleCollapse: () => void;
  onPatchPreset: (patch: Partial<HologramPreset>) => void;
  onToggleChat: () => void;
  onToggleVoice: () => void;
  onToggleVoiceMute: () => void;
  onToggleLiveTranscript: () => void;
  onToggleAlwaysOnHearing: () => void;
  onTriggerVoiceDemo: () => void;
  onToggleMotionBlur: () => void;
  onSelectBackdropScene: (scene: BackdropSceneId) => void;
  onToggleIdleOrbit: () => void;
  onResetCamera: () => void;
  onSelectVisualMode: (mode: EonVisualMode) => void;
  onTriggerCosmicEvent: (type?: CosmicEventType) => void;
}

const CAMERAS: Array<{ id: CameraPreset; label: string }> = [
  { id: 'hero', label: 'Front' },
  { id: 'overview', label: 'Wide' },
  { id: 'closeup', label: 'Close' },
];

const BACKDROPS: Array<{ id: BackdropSceneId; label: string }> = [
  { id: 'cosmos_nebula', label: 'Nebula' },
  { id: 'aurora_obsidian', label: 'Aurora' },
  { id: 'volumetric_void', label: 'Dark' },
];

const DRAG_ACTIVATION_PX = 10;
const MAGNETIC_SNAP_RADIUS_PX = 148;
const MAGNETIC_APPROACH_RADIUS_PX = 280;

export const BottomControlDock: React.FC<BottomControlDockProps> = ({
  activePreset,
  collapsed,
  idleOrbit,
  motionBlurEnabled,
  backdropScene,
  activePopover,
  activeVisualMode,
  lastCosmicEvent,
  voiceStatus,
  voiceMuted,
  isEonSpeaking,
  liveTranscriptEnabled,
  alwaysOnHearing,
  wakeWordStatus,
  chatOpen,
  voiceDialogueSlot,
  avatarScreenPosRef,
  onMicDroppedOnAvatar,
  onChangePopover,
  onToggleCollapse,
  onPatchPreset,
  onToggleChat,
  onToggleVoice,
  onToggleVoiceMute,
  onToggleLiveTranscript,
  onToggleAlwaysOnHearing,
  onTriggerVoiceDemo,
  onToggleMotionBlur,
  onSelectBackdropScene,
  onToggleIdleOrbit,
  onResetCamera,
  onSelectVisualMode,
  onTriggerCosmicEvent,
}) => {
  const isVoiceLive = voiceStatus === 'listening' || voiceStatus === 'speaking';
  const isVoiceListening = voiceStatus === 'listening' && !isEonSpeaking;
  const isMicActivelyListening = isVoiceListening && !voiceMuted;
  const isVoiceConnecting = voiceStatus === 'connecting';

  // Draggable Mic-to-Avatar Magnetic Snap state & GPU-composited spring coordinates
  const micButtonRef = useRef<HTMLButtonElement | null>(null);
  const rawDragX = useMotionValue(0);
  const rawDragY = useMotionValue(0);
  const springDragX = useSpring(rawDragX, { stiffness: 460, damping: 30, mass: 0.65 });
  const springDragY = useSpring(rawDragY, { stiffness: 460, damping: 30, mass: 0.65 });

  const [isDraggingMic, setIsDraggingMic] = useState(false);
  const [magneticLocked, setMagneticLocked] = useState(false);
  const [magneticProximity, setMagneticProximity] = useState(0);
  const [targetRingPos, setTargetRingPos] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });

  const dragSessionRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    originCenterX: number;
    originCenterY: number;
    activated: boolean;
    locked: boolean;
  } | null>(null);

  const getAvatarDropTarget = useCallback((): { x: number; y: number } => {
    const live = avatarScreenPosRef?.current;
    if (live && live.visible && live.x > 40 && live.y > 40) {
      return { x: live.x, y: live.y };
    }
    return {
      x: typeof window !== 'undefined' ? window.innerWidth * 0.5 : 480,
      y: typeof window !== 'undefined' ? window.innerHeight * 0.4 : 320,
    };
  }, [avatarScreenPosRef]);

  const handleMicPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const rect = e.currentTarget.getBoundingClientRect();
    dragSessionRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      originCenterX: rect.left + rect.width * 0.5,
      originCenterY: rect.top + rect.height * 0.5,
      activated: false,
      locked: false,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture is unavailable
    }
  };

  const handleMicPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const session = dragSessionRef.current;
    if (!session || session.pointerId !== e.pointerId) return;

    const dx = e.clientX - session.startClientX;
    const dy = e.clientY - session.startClientY;
    const moved = Math.hypot(dx, dy);

    if (!session.activated) {
      if (moved < DRAG_ACTIVATION_PX) return;
      session.activated = true;
      setIsDraggingMic(true);
    }

    const target = getAvatarDropTarget();
    setTargetRingPos(target);

    const curCenterX = session.originCenterX + dx;
    const curCenterY = session.originCenterY + dy;
    const distToAvatar = Math.hypot(curCenterX - target.x, curCenterY - target.y);

    const proximity = Math.max(
      0,
      Math.min(1, 1 - (distToAvatar - MAGNETIC_SNAP_RADIUS_PX * 0.45) / MAGNETIC_APPROACH_RADIUS_PX)
    );
    setMagneticProximity(proximity);

    if (distToAvatar <= MAGNETIC_SNAP_RADIUS_PX) {
      // Magnetic ring pull toward EON's 3D core center
      const snapDx = target.x - session.originCenterX;
      const snapDy = target.y - session.originCenterY;
      const pullWeight = 0.72;
      rawDragX.set(dx * (1 - pullWeight) + snapDx * pullWeight);
      rawDragY.set(dy * (1 - pullWeight) + snapDy * pullWeight);
      if (!session.locked) {
        session.locked = true;
        setMagneticLocked(true);
      }
    } else {
      // Soft gravitational hint when approaching the magnetic halo
      const hintPull = proximity * 0.16;
      const snapDx = target.x - session.originCenterX;
      const snapDy = target.y - session.originCenterY;
      rawDragX.set(dx + (snapDx - dx) * hintPull);
      rawDragY.set(dy + (snapDy - dy) * hintPull);
      if (session.locked) {
        session.locked = false;
        setMagneticLocked(false);
      }
    }
  };

  const finishMicDrag = (e: React.PointerEvent<HTMLButtonElement>, cancelled = false) => {
    const session = dragSessionRef.current;
    if (!session || session.pointerId !== e.pointerId) return;
    dragSessionRef.current = null;

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }

    const wasDrag = session.activated;
    const wasLocked = session.locked && !cancelled;

    // Spring the mic icon cleanly back to its dock origin
    rawDragX.set(0);
    rawDragY.set(0);
    setIsDraggingMic(false);
    setMagneticLocked(false);
    setMagneticProximity(0);

    if (!wasDrag && !cancelled) {
      onToggleVoice();
      return;
    }

    if (wasLocked) {
      onMicDroppedOnAvatar?.();
    }
  };

  const handleMicKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onToggleVoice();
    }
  };

  return (
    <>
      {/* Stage-Level Magnetic Avatar Drop Ring (Appears while dragging the floating Mic button) */}
      <AnimatePresence>
        {isDraggingMic && (
          <motion.div
            key="mic-magnetic-ring-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-30"
          >
            <motion.div
              className="fixed -translate-x-1/2 -translate-y-1/2 flex flex-col items-center justify-center"
              style={{
                left: targetRingPos.x,
                top: targetRingPos.y,
              }}
              initial={{ scale: 0.72, opacity: 0 }}
              animate={{
                scale: magneticLocked ? 1.08 : 0.94 + magneticProximity * 0.14,
                opacity: 1,
              }}
              exit={{ scale: 0.78, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 360, damping: 26 }}
            >
              {/* Outer Magnetic Field Ring */}
              <div
                className={`relative flex items-center justify-center rounded-full transition-colors duration-200 ${
                  magneticLocked
                    ? 'w-[228px] h-[228px] border-2 border-[#67E8F9] shadow-[0_0_52px_rgba(34,211,238,0.52),inset_0_0_38px_rgba(217,70,239,0.28)]'
                    : 'w-[216px] h-[216px] border border-dashed border-[#E879F9]/65 shadow-[0_0_34px_rgba(168,85,247,0.3)]'
                }`}
              >
                {/* Rotating Orbital Snap SVG */}
                <svg
                  width="228"
                  height="228"
                  viewBox="0 0 228 228"
                  fill="none"
                  className="absolute inset-0 w-full h-full"
                >
                  <circle
                    cx="114"
                    cy="114"
                    r="94"
                    stroke={magneticLocked ? '#67E8F9' : '#D946EF'}
                    strokeWidth={magneticLocked ? '2.2' : '1.3'}
                    strokeDasharray="24 12 8 12"
                    strokeOpacity={magneticLocked ? '0.95' : '0.7'}
                    className="eon-mark-orbit-cw"
                  />
                  <circle
                    cx="114"
                    cy="114"
                    r="72"
                    stroke={magneticLocked ? '#F0ABFC' : '#22D3EE'}
                    strokeWidth="1.2"
                    strokeDasharray="14 10"
                    strokeOpacity={magneticLocked ? '0.9' : '0.52'}
                    className="eon-mark-orbit-ccw"
                  />
                </svg>

                {/* Center Magnetic Lock Core */}
                <div
                  className={`flex flex-col items-center justify-center gap-1.5 rounded-full px-4 py-3 text-center transition-all duration-150 ${
                    magneticLocked
                      ? 'bg-[radial-gradient(ellipse_at_50%_50%,rgba(34,211,238,0.28)_0%,rgba(12,9,24,0.82)_76%)] text-[#FFF5FC] scale-105 shadow-[0_8px_28px_rgba(34,211,238,0.3)]'
                      : 'bg-[radial-gradient(ellipse_at_50%_50%,rgba(217,70,239,0.22)_0%,rgba(8,6,18,0.68)_78%)] text-[#E5E0F5] shadow-[0_6px_22px_rgba(0,0,0,0.45)]'
                  }`}
                >
                  <MessageSquare
                    className={`w-5 h-5 ${
                      magneticLocked ? 'text-[#67E8F9]' : 'text-[#E879F9]'
                    }`}
                  />
                  <span
                    className={`font-mono text-[10px] font-semibold tracking-[0.16em] uppercase whitespace-nowrap ${
                      magneticLocked ? 'uai-text-shadow-cyan' : 'uai-text-shadow'
                    }`}
                  >
                    {magneticLocked ? 'Release for Chat' : 'Drop on EON'}
                  </span>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="pointer-events-none absolute bottom-0 inset-x-0 z-20 flex flex-col items-center justify-end px-3 sm:px-4 pb-[calc(64px+env(safe-area-inset-bottom))] md:pb-2.5 max-h-[calc(100%-0.5rem)]">
        {/* Live Voice Dialogue Stage stacked cleanly above controls so overlap is impossible */}
        {voiceDialogueSlot && (
          <div className="pointer-events-none w-full max-w-[590px] mb-2.5 sm:mb-3.5">
            {voiceDialogueSlot}
          </div>
        )}

        {/* EON Powers & Cosmic Events Popover */}
        <VisualModeBar
          open={activePopover === 'modes'}
          activeMode={activeVisualMode}
          lastCosmicEvent={lastCosmicEvent}
          onSelectMode={onSelectVisualMode}
          onTriggerCosmicEvent={onTriggerCosmicEvent}
          onClose={() => onChangePopover('none')}
        />

        {/* Centered 3-Action Hero Dock: 1. Chat · 2. Talk (Draggable Enlarged Mic) · 3. Voice */}
        <div className="pointer-events-auto mb-2 sm:mb-2.5 grid grid-cols-[1fr_auto_1fr] items-end justify-items-center w-full max-w-[296px] sm:max-w-[390px] gap-2 sm:gap-6">
          {/* 1. Chat */}
          <div className="flex flex-col items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              onClick={onToggleChat}
              aria-label="Open AI Chat"
              title="Open AI Chat"
              className={`h-[52px] w-[52px] sm:h-16 sm:w-16 rounded-full flex items-center justify-center transition-all duration-200 active:scale-95 touch-manipulation select-none ${
                chatOpen
                  ? 'uai-btn-primary shadow-[0_0_30px_rgba(217,70,239,0.48)]'
                  : 'uai-panel text-[#F5F3FF] hover:text-[#F0ABFC] hover:shadow-[0_0_26px_rgba(217,70,239,0.36)]'
              }`}
            >
              <MessageCircle className="w-6 h-6 sm:w-7 sm:h-7 drop-shadow-[0_2px_8px_rgba(0,0,0,0.75)]" />
            </button>
            <span className="font-mono text-[10px] sm:text-[11px] tracking-[0.14em] sm:tracking-[0.16em] uppercase text-[#E5DFF8] uai-text-shadow leading-none">
              Chat
            </span>
          </div>

          {/* 2. Talk — Prominent Enlarged Draggable Center Mic */}
          <div className="flex flex-col items-center gap-1 sm:gap-1.5">
            <div className="relative flex items-center justify-center">
              {isMicActivelyListening && !isDraggingMic && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-4 rounded-full uai-mic-breath-halo"
                />
              )}
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute -inset-1.5 rounded-full border transition-opacity ${
                  isDraggingMic
                    ? 'border-dashed border-[#67E8F9]/55 opacity-80'
                    : isMicActivelyListening
                      ? 'border-[#F9A8D4]/75 uai-mic-breath-ring'
                      : 'border-[rgba(232,121,249,0.28)]'
                }`}
              />
              <motion.button
                ref={micButtonRef}
                type="button"
                style={{
                  x: springDragX,
                  y: springDragY,
                }}
                animate={{
                  scale: magneticLocked ? 1.12 : isDraggingMic ? 1.04 : 1,
                }}
                transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                onPointerDown={handleMicPointerDown}
                onPointerMove={handleMicPointerMove}
                onPointerUp={(e) => finishMicDrag(e, false)}
                onPointerCancel={(e) => finishMicDrag(e, true)}
                onKeyDown={handleMicKeyDown}
                aria-label={
                  isVoiceConnecting
                    ? 'Connecting EON Voice'
                    : isVoiceLive
                      ? 'Stop Live Voice or drag onto EON for full conversation history'
                      : 'Talk with EON or drag onto EON for full conversation history'
                }
                title={
                  isVoiceLive
                    ? 'Tap to stop Live Voice · Drag onto EON to open Chat Archive'
                    : 'Tap to talk with EON · Drag onto EON to open Chat Archive'
                }
                className={`relative z-40 h-[74px] w-[74px] sm:h-24 sm:w-24 rounded-full flex items-center justify-center shadow-2xl transition-colors duration-200 touch-none select-none ${
                  isDraggingMic ? 'cursor-grabbing' : 'cursor-grab active:scale-95'
                } ${
                  magneticLocked
                    ? 'bg-gradient-to-br from-[#22D3EE] via-[#A855F7] to-[#EC4899] border-2 border-[#A5F3FC] text-white shadow-[0_0_46px_rgba(34,211,238,0.72)]'
                    : isMicActivelyListening
                      ? 'bg-gradient-to-br from-[#EC4899] via-[#D946EF] to-[#A855F7] border-2 border-[#FBCFE8] text-white shadow-[0_0_38px_rgba(236,72,153,0.58)]'
                      : isVoiceLive
                        ? 'bg-[#F43F5E] border-2 border-[#FDA4AF] text-white shadow-[0_0_36px_rgba(244,63,94,0.52)]'
                        : isVoiceConnecting
                          ? 'bg-[#701A75] border-2 border-[#E879F9] text-white shadow-[0_0_32px_rgba(217,70,239,0.5)]'
                          : 'uai-btn-primary shadow-[0_0_40px_rgba(217,70,239,0.5)]'
                }`}
              >
                {magneticLocked ? (
                  <MessageSquare className="w-9 h-9 sm:w-11 sm:h-11" />
                ) : isVoiceConnecting ? (
                  <Loader2 className="w-8 h-8 sm:w-11 sm:h-11 animate-spin" />
                ) : isEonSpeaking ? (
                  <AudioLines className="w-9 h-9 sm:w-12 sm:h-12" />
                ) : isVoiceListening ? (
                  <Mic
                    className={`w-9 h-9 sm:w-12 sm:h-12 ${
                      isMicActivelyListening
                        ? 'uai-mic-icon-breath drop-shadow-[0_0_12px_rgba(255,240,250,0.85)]'
                        : 'opacity-75'
                    }`}
                  />
                ) : (
                  <Mic className="w-9 h-9 sm:w-12 sm:h-12" />
                )}
              </motion.button>
            </div>
            <span className="font-mono text-[10.5px] sm:text-[11px] font-semibold tracking-[0.16em] sm:tracking-[0.18em] uppercase text-[#F0ABFC] uai-text-shadow-active leading-none whitespace-nowrap">
              {magneticLocked
                ? 'Snap Chat'
                : isDraggingMic
                  ? 'Drag to EON'
                  : isVoiceConnecting
                    ? 'Waking AEON'
                    : isMicActivelyListening
                      ? 'Listening'
                      : isVoiceLive
                        ? 'End Talk'
                        : alwaysOnHearing && wakeWordStatus === 'listening'
                          ? 'Say "AEON"'
                          : 'Talk'}
            </span>
          </div>

          {/* 3. Voice */}
          <div className="flex flex-col items-center gap-1 sm:gap-1.5">
            <div className="relative flex items-center justify-center">
              {isMicActivelyListening && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-2 rounded-full uai-mic-breath-halo opacity-70"
                />
              )}
              <button
                type="button"
                onClick={isVoiceLive ? onToggleVoiceMute : onTriggerVoiceDemo}
                aria-label={
                  isVoiceLive
                    ? voiceMuted
                      ? 'Unmute Microphone'
                      : 'Mute Microphone'
                    : 'Hear EON Voice'
                }
                title={
                  isVoiceLive
                    ? voiceMuted
                      ? 'Unmute Mic'
                      : 'Mute Mic'
                    : 'Hear EON Speak'
                }
                className={`relative h-[52px] w-[52px] sm:h-16 sm:w-16 rounded-full flex items-center justify-center transition-all duration-200 active:scale-95 touch-manipulation select-none ${
                  isVoiceLive && voiceMuted
                    ? 'bg-[radial-gradient(ellipse_at_50%_40%,rgba(244,63,94,0.34)_0%,rgba(16,8,18,0.82)_78%)] text-[#FDA4AF] shadow-[0_0_24px_rgba(244,63,94,0.36)]'
                    : isMicActivelyListening
                      ? 'bg-[radial-gradient(ellipse_at_50%_40%,rgba(244,114,182,0.36)_0%,rgba(24,10,36,0.84)_78%)] text-[#FBCFE8] shadow-[0_0_26px_rgba(244,114,182,0.46)]'
                      : isEonSpeaking
                        ? 'bg-[radial-gradient(ellipse_at_50%_40%,rgba(217,70,239,0.36)_0%,rgba(18,10,32,0.84)_78%)] text-[#F0ABFC] shadow-[0_0_26px_rgba(232,121,249,0.44)]'
                        : 'uai-panel text-[#F5F3FF] hover:text-[#F0ABFC] hover:shadow-[0_0_26px_rgba(217,70,239,0.36)]'
                }`}
              >
                {isVoiceLive ? (
                  voiceMuted ? (
                    <MicOff className="w-6 h-6 sm:w-7 sm:h-7 drop-shadow-[0_2px_8px_rgba(0,0,0,0.75)]" />
                  ) : (
                    <Mic
                      className={`w-6 h-6 sm:w-7 sm:h-7 ${
                        isMicActivelyListening
                          ? 'text-[#F9A8D4] uai-mic-icon-breath drop-shadow-[0_0_10px_rgba(244,114,182,0.8)]'
                          : 'text-[#E879F9] drop-shadow-[0_2px_8px_rgba(0,0,0,0.75)]'
                      }`}
                    />
                  )
                ) : (
                  <Volume2 className="w-6 h-6 sm:w-7 sm:h-7 drop-shadow-[0_2px_8px_rgba(0,0,0,0.75)]" />
                )}
              </button>
            </div>
            <span className="font-mono text-[10px] sm:text-[11px] tracking-[0.14em] sm:tracking-[0.16em] uppercase text-[#E5DFF8] uai-text-shadow leading-none whitespace-nowrap">
              {isVoiceLive ? (voiceMuted ? 'Unmute' : 'Mute') : 'Voice'}
            </span>
          </div>
        </div>

        {/* Pop-Out Controls Drawer (Hidden by default; pops out above extreme lower-middle toggle) */}
        <AnimatePresence>
          {!collapsed && (
            <motion.div
              key="dock-expanded-drawer"
              initial={{ opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={{ type: 'spring', stiffness: 400, damping: 32 }}
              className="pointer-events-auto mb-1.5 w-full max-w-[700px] rounded-2xl uai-panel-strong px-3.5 sm:px-4 py-2.5 space-y-2"
            >
              {/* Relocated EON Core & Nebula Node Inspection Guide inside Lower Box */}
              <div className="flex items-center justify-between gap-2 pb-1 text-[11px] min-w-0">
                <span className="font-mono text-[10px] tracking-[0.16em] uppercase text-[#F0ABFC] uai-text-shadow-active shrink-0">
                  {isVoiceLive ? 'Vocal Flow Active' : 'EON Core'}
                </span>
                <span className="text-[#D4CEE8] uai-text-shadow truncate text-right">
                  Drag Mic to EON for Archive · Scroll to tilt Earth
                </span>
              </div>

              <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-1.5 sm:gap-2">
                {/* Background Switcher with Shared-Element layoutId Watercolor Bloom */}
                <div className="flex items-center gap-1 bg-[radial-gradient(ellipse_at_50%_50%,rgba(168,85,247,0.09)_0%,rgba(6,6,9,0.52)_100%)] p-1 rounded-full overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] tracking-[0.14em] uppercase text-[#D4CEE8] uai-text-shadow px-2 shrink-0">
                    <ImageIcon className="w-3.5 h-3.5 text-[#D946EF]" />
                    Scene
                  </span>
                  {BACKDROPS.map((b) => {
                    const active = backdropScene === b.id;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => onSelectBackdropScene(b.id)}
                        className={`relative min-h-[32px] sm:min-h-0 px-2.5 py-1 text-xs font-medium rounded-full transition-colors whitespace-nowrap shrink-0 touch-manipulation ${
                          active
                            ? 'text-[#FFF5FC] uai-text-shadow-active'
                            : 'text-[#C4BDD9] uai-text-shadow hover:text-[#F0ABFC]'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="dock-scene-highlight"
                            transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                            aria-hidden="true"
                            className="absolute inset-0 rounded-full uai-watercolor-tab-active"
                          />
                        )}
                        <span className="relative z-10">{b.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Camera & Motion Controls with Shared-Element layoutId Watercolor View Highlight */}
                <div className="flex items-center gap-1 bg-[radial-gradient(ellipse_at_50%_50%,rgba(217,70,239,0.08)_0%,rgba(6,6,9,0.52)_100%)] p-1 rounded-full overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] tracking-[0.14em] uppercase text-[#D4CEE8] uai-text-shadow px-2 shrink-0">
                    <Camera className="w-3.5 h-3.5 text-[#A855F7]" />
                    View
                  </span>
                  {CAMERAS.map((c) => {
                    const active = activePreset.cameraPreset === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => onPatchPreset({ cameraPreset: c.id })}
                        className={`relative min-h-[32px] sm:min-h-0 px-2.5 sm:px-2 py-1 text-xs font-medium rounded-full transition-colors whitespace-nowrap shrink-0 touch-manipulation ${
                          active
                            ? 'text-[#FFF5FC] uai-text-shadow-active'
                            : 'text-[#C4BDD9] uai-text-shadow hover:text-[#F0ABFC]'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="dock-view-highlight"
                            transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                            aria-hidden="true"
                            className="absolute inset-0 rounded-full uai-watercolor-tab-active"
                          />
                        )}
                        <span className="relative z-10">{c.label}</span>
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={onToggleIdleOrbit}
                    title="Slowly rotate camera around EON"
                    className={`min-h-[32px] sm:min-h-0 px-2.5 sm:px-2 py-1 text-xs font-medium rounded-full transition-colors whitespace-nowrap shrink-0 touch-manipulation ${
                      idleOrbit
                        ? 'uai-watercolor-tab-active text-[#FFF5FC] uai-text-shadow-active'
                        : 'text-[#C4BDD9] uai-text-shadow hover:text-[#F0ABFC]'
                    }`}
                  >
                    Orbit
                  </button>
                  <button
                    type="button"
                    onClick={onToggleMotionBlur}
                    title="Toggle smooth camera motion blur"
                    className={`min-h-[32px] sm:min-h-0 px-2.5 sm:px-2 py-1 text-xs font-medium rounded-full flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 touch-manipulation ${
                      motionBlurEnabled
                        ? 'uai-watercolor-tab-active text-[#FFF5FC] uai-text-shadow-active'
                        : 'text-[#C4BDD9] uai-text-shadow hover:text-[#F0ABFC]'
                    }`}
                  >
                    <Wind className="w-3 h-3" />
                    Blur
                  </button>
                  <button
                    type="button"
                    onClick={onResetCamera}
                    title="Reset view to front center"
                    aria-label="Reset Camera View"
                    className="min-h-[32px] sm:min-h-0 px-2.5 sm:px-2 py-1 rounded-full text-xs text-[#C4BDD9] uai-text-shadow hover:text-[#F0ABFC] flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 touch-manipulation"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Extreme Lower-Middle Compact Always-On Hearing, Visual Modes, Live Transcription & Controls Row */}
        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={onToggleAlwaysOnHearing}
            aria-pressed={alwaysOnHearing}
            title={
              wakeWordStatus === 'listening'
                ? 'Always-On Hearing active — say "AEON" anytime to start a spoken conversation'
                : wakeWordStatus === 'needs_gesture' || wakeWordStatus === 'permission_denied'
                  ? 'Tap to arm Always-On "AEON" Hearing'
                  : alwaysOnHearing
                    ? 'Always-On Hearing enabled (pauses automatically while talking)'
                    : 'Enable Always-On Hearing so saying "AEON" wakes the assistant'
            }
            className={`min-h-[32px] md:min-h-0 px-3.5 py-1 rounded-full font-mono text-[10px] tracking-[0.15em] uppercase flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 touch-manipulation ${
              wakeWordStatus === 'waking' || (isVoiceLive && alwaysOnHearing)
                ? 'uai-btn-primary uai-text-shadow-active'
                : alwaysOnHearing && wakeWordStatus === 'listening'
                  ? 'bg-[radial-gradient(ellipse_at_50%_50%,rgba(34,211,238,0.32)_0%,rgba(168,85,247,0.16)_65%,transparent_100%)] text-[#CFFAFE] uai-text-shadow-cyan hover:text-white'
                  : alwaysOnHearing &&
                      (wakeWordStatus === 'needs_gesture' || wakeWordStatus === 'permission_denied')
                    ? 'bg-[radial-gradient(ellipse_at_50%_50%,rgba(244,114,182,0.28)_0%,rgba(168,85,247,0.14)_68%,transparent_100%)] text-[#FBCFE8] uai-text-shadow hover:text-white'
                    : 'uai-watercolor-chip text-[#C7C0DD] uai-text-shadow hover:text-[#F5D0FE]'
            }`}
          >
            {alwaysOnHearing && wakeWordStatus === 'listening' && (
              <span
                aria-hidden="true"
                className="w-1.5 h-1.5 rounded-full bg-[#22D3EE] shadow-[0_0_8px_#22D3EE] animate-pulse shrink-0"
              />
            )}
            <Ear className="w-3.5 h-3.5 shrink-0" />
            <span>
              {!alwaysOnHearing
                ? 'Hear Off'
                : wakeWordStatus === 'waking'
                  ? 'Waking AEON'
                  : isVoiceLive
                    ? 'AEON Live'
                    : wakeWordStatus === 'listening'
                      ? 'Say "AEON"'
                      : wakeWordStatus === 'needs_gesture' || wakeWordStatus === 'permission_denied'
                        ? 'Arm "AEON"'
                        : wakeWordStatus === 'unsupported'
                          ? 'Ear N/A'
                          : 'AEON Ready'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onChangePopover(activePopover === 'modes' ? 'none' : 'modes')}
            aria-expanded={activePopover === 'modes'}
            className={`min-h-[32px] md:min-h-0 px-3.5 py-1 rounded-full font-mono text-[10px] tracking-[0.16em] uppercase flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 touch-manipulation ${
              activePopover === 'modes'
                ? 'uai-btn-primary uai-text-shadow-active'
                : 'uai-watercolor-chip text-[#EDE8FA] uai-text-shadow hover:text-[#F5D0FE]'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            Modes
          </button>

          <button
            type="button"
            onClick={onToggleLiveTranscript}
            aria-pressed={liveTranscriptEnabled}
            aria-label={
              liveTranscriptEnabled
                ? 'Hide real-time voice input transcription'
                : 'Show real-time voice input transcription'
            }
            title={
              liveTranscriptEnabled
                ? 'Real-time voice transcription is on — click to hide what EON hears'
                : 'Show real-time transcription of what EON hears'
            }
            className={`min-h-[32px] md:min-h-0 px-3.5 py-1 rounded-full font-mono text-[10px] tracking-[0.16em] uppercase flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 touch-manipulation ${
              liveTranscriptEnabled && isVoiceLive
                ? 'uai-btn-primary uai-text-shadow-active'
                : liveTranscriptEnabled
                  ? 'bg-[radial-gradient(ellipse_at_50%_50%,rgba(34,211,238,0.28)_0%,rgba(168,85,247,0.14)_65%,transparent_100%)] text-[#CFFAFE] uai-text-shadow-cyan hover:text-white'
                  : 'uai-watercolor-chip text-[#C7C0DD] uai-text-shadow hover:text-[#F5D0FE]'
            }`}
          >
            <Captions className="w-3.5 h-3.5 shrink-0" />
            <span>{liveTranscriptEnabled ? 'Transcript On' : 'Transcript'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleCollapse}
            aria-expanded={!collapsed}
            className={`min-h-[32px] md:min-h-0 px-4 sm:px-3.5 py-1 rounded-full font-mono text-[10px] tracking-[0.16em] uppercase flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 touch-manipulation ${
              !collapsed
                ? 'uai-watercolor-tab-active text-[#FFF5FC] uai-text-shadow-active'
                : 'uai-watercolor-chip text-[#D4CEE8] uai-text-shadow hover:text-[#F5D0FE]'
            }`}
          >
            {collapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            {collapsed ? 'Controls' : 'Hide Controls'}
          </button>
        </div>
      </div>
    </>
  );
};
