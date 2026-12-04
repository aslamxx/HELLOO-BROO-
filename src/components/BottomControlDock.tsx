import React from 'react';
import {
  AudioLines,
  Camera,
  Captions,
  ChevronDown,
  ChevronUp,
  Image as ImageIcon,
  Layers,
  Loader2,
  MessageCircle,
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
import { VisualModeBar } from './VisualModeBar';

export type DockPopoverId = 'none' | 'music' | 'modes';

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
  chatOpen: boolean;
  voiceDialogueSlot?: React.ReactNode;
  onChangePopover: (target: DockPopoverId) => void;
  onToggleCollapse: () => void;
  onPatchPreset: (patch: Partial<HologramPreset>) => void;
  onToggleChat: () => void;
  onToggleVoice: () => void;
  onToggleVoiceMute: () => void;
  onToggleLiveTranscript: () => void;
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
  chatOpen,
  voiceDialogueSlot,
  onChangePopover,
  onToggleCollapse,
  onPatchPreset,
  onToggleChat,
  onToggleVoice,
  onToggleVoiceMute,
  onToggleLiveTranscript,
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

  return (
    <div className="pointer-events-none absolute bottom-0 inset-x-0 z-20 flex flex-col items-center justify-end px-3 sm:px-4 pb-[calc(64px+env(safe-area-inset-bottom))] md:pb-2.5 max-h-[calc(100%-0.5rem)]">
      {/* Live Voice Dialogue Stage stacked cleanly above controls so overlap is impossible */}
      {voiceDialogueSlot && (
        <div className="pointer-events-none w-full max-w-[580px] mb-2.5 sm:mb-3.5">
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

      {/* Centered 3-Action Hero Dock: 1. Chat · 2. Talk (Enlarged Mic) · 3. Voice */}
      <div className="pointer-events-auto mb-2 sm:mb-2.5 grid grid-cols-[1fr_auto_1fr] items-end justify-items-center w-full max-w-[296px] sm:max-w-[390px] gap-2 sm:gap-6">
        {/* 1. Chat */}
        <div className="flex flex-col items-center gap-1 sm:gap-1.5">
          <button
            type="button"
            onClick={onToggleChat}
            aria-label="Open AI Chat"
            title="Open AI Chat"
            className={`h-[52px] w-[52px] sm:h-16 sm:w-16 rounded-full border flex items-center justify-center shadow-2xl transition-all duration-200 active:scale-95 touch-manipulation select-none ${
              chatOpen
                ? 'uai-btn-primary'
                : 'bg-[rgba(14,14,22,0.9)] border-[rgba(217,70,239,0.3)] text-[#F5F3FF] hover:border-[#E879F9] hover:text-[#E879F9] hover:shadow-[0_0_24px_rgba(217,70,239,0.34)]'
            }`}
          >
            <MessageCircle className="w-6 h-6 sm:w-7 sm:h-7" />
          </button>
          <span className="font-mono text-[10px] sm:text-[11px] tracking-[0.14em] sm:tracking-[0.16em] uppercase text-[#D8D2EC] leading-none">
            Chat
          </span>
        </div>

        {/* 2. Talk — Prominent Enlarged Center Mic */}
        <div className="flex flex-col items-center gap-1 sm:gap-1.5">
          <div className="relative flex items-center justify-center">
            {isMicActivelyListening && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -inset-4 rounded-full uai-mic-breath-halo"
              />
            )}
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute -inset-1.5 rounded-full border ${
                isMicActivelyListening
                  ? 'border-[#F9A8D4]/75 uai-mic-breath-ring'
                  : 'border-[rgba(232,121,249,0.28)]'
              }`}
            />
            <button
              type="button"
              onClick={onToggleVoice}
              aria-label={
                isVoiceConnecting
                  ? 'Connecting EON Voice'
                  : isVoiceLive
                    ? 'Stop Live Voice'
                    : 'Talk with EON'
              }
              title={isVoiceLive ? 'Stop Live Voice' : 'Talk with EON'}
              className={`relative h-[74px] w-[74px] sm:h-24 sm:w-24 rounded-full flex items-center justify-center shadow-2xl transition-all duration-200 active:scale-95 touch-manipulation select-none ${
                isMicActivelyListening
                  ? 'bg-gradient-to-br from-[#EC4899] via-[#D946EF] to-[#A855F7] border-2 border-[#FBCFE8] text-white shadow-[0_0_38px_rgba(236,72,153,0.58)]'
                  : isVoiceLive
                    ? 'bg-[#F43F5E] border-2 border-[#FDA4AF] text-white shadow-[0_0_36px_rgba(244,63,94,0.52)]'
                    : isVoiceConnecting
                      ? 'bg-[#701A75] border-2 border-[#E879F9] text-white shadow-[0_0_32px_rgba(217,70,239,0.5)]'
                      : 'uai-btn-primary shadow-[0_0_40px_rgba(217,70,239,0.5)]'
              }`}
            >
              {isVoiceConnecting ? (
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
            </button>
          </div>
          <span className="font-mono text-[10.5px] sm:text-[11px] font-semibold tracking-[0.16em] sm:tracking-[0.18em] uppercase text-[#E879F9] leading-none whitespace-nowrap">
            {isVoiceConnecting
              ? 'Syncing'
              : isMicActivelyListening
                ? 'Listening'
                : isVoiceLive
                  ? 'End Talk'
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
              className={`relative h-[52px] w-[52px] sm:h-16 sm:w-16 rounded-full border flex items-center justify-center shadow-2xl transition-all duration-200 active:scale-95 touch-manipulation select-none ${
                isVoiceLive && voiceMuted
                  ? 'bg-[#F43F5E]/22 border-[#F43F5E] text-[#FDA4AF]'
                  : isMicActivelyListening
                    ? 'bg-[rgba(34,14,46,0.92)] border-[#F472B6] text-[#FBCFE8] shadow-[0_0_24px_rgba(244,114,182,0.44)]'
                    : isEonSpeaking
                      ? 'bg-[#A855F7]/26 border-[#E879F9] text-[#E879F9] shadow-[0_0_24px_rgba(232,121,249,0.42)]'
                      : 'bg-[rgba(14,14,22,0.9)] border-[rgba(217,70,239,0.3)] text-[#F5F3FF] hover:border-[#E879F9] hover:text-[#E879F9] hover:shadow-[0_0_24px_rgba(217,70,239,0.34)]'
              }`}
            >
              {isVoiceLive ? (
                voiceMuted ? (
                  <MicOff className="w-6 h-6 sm:w-7 sm:h-7" />
                ) : (
                  <Mic
                    className={`w-6 h-6 sm:w-7 sm:h-7 ${
                      isMicActivelyListening
                        ? 'text-[#F9A8D4] uai-mic-icon-breath drop-shadow-[0_0_8px_rgba(244,114,182,0.75)]'
                        : 'text-[#E879F9]'
                    }`}
                  />
                )
              ) : (
                <Volume2 className="w-6 h-6 sm:w-7 sm:h-7" />
              )}
            </button>
          </div>
          <span className="font-mono text-[10px] sm:text-[11px] tracking-[0.14em] sm:tracking-[0.16em] uppercase text-[#D8D2EC] leading-none whitespace-nowrap">
            {isVoiceLive ? (voiceMuted ? 'Unmute' : 'Mute') : 'Voice'}
          </span>
        </div>
      </div>

      {/* Pop-Out Controls Drawer (Hidden by default; pops out above extreme lower-middle toggle) */}
      {!collapsed && (
        <div className="pointer-events-auto mb-1.5 w-full max-w-[700px] rounded-xl uai-panel-strong px-3 sm:px-3.5 py-2 sm:py-2.5 space-y-2 transition-all duration-200">
          {/* Relocated EON Core & Nebula Node Inspection Guide inside Lower Box */}
          <div className="flex items-center justify-between gap-2 pb-1.5 sm:pb-2 border-b border-white/8 text-[11px] min-w-0">
            <span className="font-mono text-[10px] tracking-[0.16em] uppercase text-[#E879F9] shrink-0">
              {isVoiceLive ? 'Vocal Flow Active' : 'EON Core'}
            </span>
            <span className="text-[#C7C3D8] truncate text-right">
              Select a nebula node · Drag to orbit
            </span>
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-1.5 sm:gap-2">
            {/* Background Switcher */}
            <div className="flex items-center gap-1 bg-[#060609]/80 p-1 rounded-lg border border-white/8 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <span className="inline-flex items-center gap-1 font-mono text-[10px] tracking-[0.14em] uppercase text-[#C7C3D8] px-1.5 shrink-0">
                <ImageIcon className="w-3.5 h-3.5 text-[#D946EF]" />
                Scene
              </span>
              {BACKDROPS.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => onSelectBackdropScene(b.id)}
                  className={`min-h-[32px] sm:min-h-0 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 touch-manipulation ${
                    backdropScene === b.id
                      ? 'bg-gradient-to-r from-[#A855F7]/30 to-[#D946EF]/30 text-[#F5F3FF] border border-[#E879F9]/50'
                      : 'text-[#B8B0CE] hover:text-[#E879F9] border border-transparent'
                  }`}
                >
                  {b.label}
                </button>
              ))}
            </div>

            {/* Camera & Motion Controls */}
            <div className="flex items-center gap-1 bg-[#060609]/80 p-1 rounded-lg border border-white/8 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <span className="inline-flex items-center gap-1 font-mono text-[10px] tracking-[0.14em] uppercase text-[#C7C3D8] px-1.5 shrink-0">
                <Camera className="w-3.5 h-3.5 text-[#A855F7]" />
                View
              </span>
              {CAMERAS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onPatchPreset({ cameraPreset: c.id })}
                  className={`min-h-[32px] sm:min-h-0 px-2.5 sm:px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 touch-manipulation ${
                    activePreset.cameraPreset === c.id
                      ? 'bg-[#A855F7]/30 text-[#F5F3FF] border border-[#E879F9]/45'
                      : 'text-[#B8B0CE] hover:text-[#E879F9] border border-transparent'
                  }`}
                >
                  {c.label}
                </button>
              ))}
              <button
                type="button"
                onClick={onToggleIdleOrbit}
                title="Slowly rotate camera around EON"
                className={`min-h-[32px] sm:min-h-0 px-2.5 sm:px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 touch-manipulation ${
                  idleOrbit
                    ? 'bg-[#D946EF]/25 text-[#E879F9] border border-[#E879F9]/45'
                    : 'text-[#B8B0CE] hover:text-[#E879F9] border border-transparent'
                }`}
              >
                Orbit
              </button>
              <button
                type="button"
                onClick={onToggleMotionBlur}
                title="Toggle smooth camera motion blur"
                className={`min-h-[32px] sm:min-h-0 px-2.5 sm:px-2 py-1 text-xs font-medium rounded-md flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 touch-manipulation ${
                  motionBlurEnabled
                    ? 'bg-[#D946EF]/25 text-[#E879F9] border border-[#E879F9]/45'
                    : 'text-[#B8B0CE] hover:text-[#E879F9] border border-transparent'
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
                className="min-h-[32px] sm:min-h-0 px-2.5 sm:px-2 py-1 rounded-md text-xs text-[#B8B0CE] hover:text-[#E879F9] flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 touch-manipulation"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Extreme Lower-Middle Compact Controls, Live Transcription & Visual Modes Trigger Row */}
      <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5">
        <button
          type="button"
          onClick={() => onChangePopover(activePopover === 'modes' ? 'none' : 'modes')}
          aria-expanded={activePopover === 'modes'}
          className={`min-h-[34px] md:min-h-0 px-3.5 py-1 rounded-t-lg rounded-b-md font-mono text-[10px] tracking-[0.16em] uppercase flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 touch-manipulation ${
            activePopover === 'modes'
              ? 'uai-btn-primary'
              : 'uai-panel text-[#E5E0F5] hover:border-[#E879F9] hover:text-[#E879F9]'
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
          className={`min-h-[34px] md:min-h-0 px-3.5 py-1 rounded-t-lg rounded-b-md font-mono text-[10px] tracking-[0.16em] uppercase flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 touch-manipulation ${
            liveTranscriptEnabled && isVoiceLive
              ? 'uai-btn-primary'
              : liveTranscriptEnabled
                ? 'uai-panel border-[rgba(103,232,249,0.45)] text-[#CFFAFE] hover:border-[#67E8F9] hover:text-white'
                : 'uai-panel text-[#B8B0CE] hover:border-[#E879F9] hover:text-[#E879F9]'
          }`}
        >
          <Captions className="w-3.5 h-3.5 shrink-0" />
          <span>{liveTranscriptEnabled ? 'Transcript On' : 'Transcript'}</span>
        </button>

        <button
          type="button"
          onClick={onToggleCollapse}
          aria-expanded={!collapsed}
          className="min-h-[34px] md:min-h-0 px-4 sm:px-3.5 py-1 rounded-t-lg rounded-b-md uai-panel font-mono text-[10px] tracking-[0.16em] uppercase text-[#C7C3D8] hover:border-[#E879F9] hover:text-[#E879F9] flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 touch-manipulation"
        >
          {collapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          {collapsed ? 'Controls' : 'Hide Controls'}
        </button>
      </div>
    </div>
  );
};
