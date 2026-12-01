import React from 'react';
import {
  AudioLines,
  Camera,
  ChevronDown,
  ChevronUp,
  Image as ImageIcon,
  Loader2,
  MessageCircle,
  Mic,
  MicOff,
  RotateCcw,
  Table2,
  Volume2,
  Wind,
} from 'lucide-react';
import type {
  AmbientTrackId,
  BackdropSceneId,
  CameraPreset,
  EonVisualMode,
  HologramPreset,
  VoiceSessionStatus,
} from '../types/eon';
import type { MusicDuckMode } from '../services/audio/ambientMusicController';
import type { CosmicEventType } from '../engine/cosmos/cosmicEventDirector';
import { MusicEnvironmentPopover } from './MusicEnvironmentPopover';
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
  ambientTrack: AmbientTrackId;
  musicEnabled: boolean;
  musicMuted: boolean;
  musicVolume: number;
  voiceVolume: number;
  musicDuckMode: MusicDuckMode;
  musicAutoplayBlocked: boolean;
  voiceStatus: VoiceSessionStatus;
  voiceMuted: boolean;
  isEonSpeaking: boolean;
  chatOpen: boolean;
  plannerOpen: boolean;
  onChangePopover: (target: DockPopoverId) => void;
  onToggleCollapse: () => void;
  onPatchPreset: (patch: Partial<HologramPreset>) => void;
  onToggleChat: () => void;
  onTogglePlanner: () => void;
  onToggleVoice: () => void;
  onToggleVoiceMute: () => void;
  onTriggerVoiceDemo: () => void;
  onToggleMotionBlur: () => void;
  onSelectBackdropScene: (scene: BackdropSceneId) => void;
  onToggleIdleOrbit: () => void;
  onResetCamera: () => void;
  onSelectVisualMode: (mode: EonVisualMode) => void;
  onTriggerCosmicEvent: (type?: CosmicEventType) => void;
  onSelectAmbientTrack: (trackId: AmbientTrackId) => void;
  onToggleMusicPlay: () => void;
  onToggleMusicMute: () => void;
  onChangeMusicVolume: (v: number) => void;
  onChangeVoiceVolume: (v: number) => void;
  onChangeMusicDuckMode: (mode: MusicDuckMode) => void;
  onUnlockMusicAudio: () => void;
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
  ambientTrack,
  musicEnabled,
  musicMuted,
  musicVolume,
  voiceVolume,
  musicDuckMode,
  musicAutoplayBlocked,
  voiceStatus,
  voiceMuted,
  isEonSpeaking,
  chatOpen,
  plannerOpen,
  onChangePopover,
  onToggleCollapse,
  onPatchPreset,
  onToggleChat,
  onTogglePlanner,
  onToggleVoice,
  onToggleVoiceMute,
  onTriggerVoiceDemo,
  onToggleMotionBlur,
  onSelectBackdropScene,
  onToggleIdleOrbit,
  onResetCamera,
  onSelectVisualMode,
  onTriggerCosmicEvent,
  onSelectAmbientTrack,
  onToggleMusicPlay,
  onToggleMusicMute,
  onChangeMusicVolume,
  onChangeVoiceVolume,
  onChangeMusicDuckMode,
  onUnlockMusicAudio,
}) => {
  const isVoiceLive = voiceStatus === 'listening' || voiceStatus === 'speaking';
  const isVoiceConnecting = voiceStatus === 'connecting';

  return (
    <div className="pointer-events-none absolute bottom-3 sm:bottom-4 inset-x-0 z-20 flex flex-col items-center px-2.5 sm:px-4">
      {/* Ambient Soundscapes Popover */}
      <MusicEnvironmentPopover
        open={activePopover === 'music'}
        activeTrack={ambientTrack}
        musicEnabled={musicEnabled}
        musicMuted={musicMuted}
        musicVolume={musicVolume}
        voiceVolume={voiceVolume}
        duckMode={musicDuckMode}
        autoplayBlocked={musicAutoplayBlocked}
        onSelectTrack={onSelectAmbientTrack}
        onTogglePlay={onToggleMusicPlay}
        onToggleMute={onToggleMusicMute}
        onChangeMusicVolume={onChangeMusicVolume}
        onChangeVoiceVolume={onChangeVoiceVolume}
        onChangeDuckMode={onChangeMusicDuckMode}
        onUnlockAudio={onUnlockMusicAudio}
        onClose={() => onChangePopover('none')}
      />

      {/* Atmosphere & Visual Mood Popover */}
      <VisualModeBar
        open={activePopover === 'modes'}
        activeMode={activeVisualMode}
        lastCosmicEvent={lastCosmicEvent}
        onSelectMode={onSelectVisualMode}
        onTriggerCosmicEvent={onTriggerCosmicEvent}
        onClose={() => onChangePopover('none')}
      />

      {/* Clear 4-Action Centerpiece Bar: Chat · Talk (Primary) · Listen/Mute · Sheets */}
      <div className="pointer-events-auto mb-3 flex items-end gap-4 sm:gap-6">
        {/* AI Chat */}
        <div className="flex flex-col items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleChat}
            aria-label="Open AI Problem-Solver Chat"
            title="Open AI Chat"
            className={`h-12 w-12 rounded-full border flex items-center justify-center shadow-xl transition-all active:scale-95 ${
              chatOpen
                ? 'uai-btn-primary'
                : 'bg-[rgba(17,17,24,0.86)] border-[rgba(217,70,239,0.26)] text-[#F5F3FF] hover:border-[#E879F9] hover:text-[#E879F9] hover:shadow-[0_0_20px_rgba(217,70,239,0.28)]'
            }`}
          >
            <MessageCircle className="w-5 h-5" />
          </button>
          <span className="font-mono text-[10px] tracking-[0.14em] uppercase text-[#C7C3D8]">
            Chat
          </span>
        </div>

        {/* Big Primary Live Voice Button */}
        <div className="flex flex-col items-center gap-1.5">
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
            className={`h-16 w-16 rounded-full flex items-center justify-center shadow-2xl transition-all active:scale-95 ${
              isVoiceLive
                ? 'bg-[#F43F5E] border-2 border-[#FDA4AF] text-white shadow-[0_0_28px_rgba(244,63,94,0.45)]'
                : isVoiceConnecting
                  ? 'bg-[#701A75] border-2 border-[#E879F9] text-white shadow-[0_0_26px_rgba(217,70,239,0.45)]'
                  : 'uai-btn-primary shadow-[0_0_32px_rgba(217,70,239,0.42)]'
            }`}
          >
            {isVoiceConnecting ? (
              <Loader2 className="w-7 h-7 animate-spin" />
            ) : isVoiceLive || isEonSpeaking ? (
              <AudioLines className="w-7 h-7" />
            ) : (
              <Mic className="w-7 h-7" />
            )}
          </button>
          <span className="font-mono text-[10px] font-semibold tracking-[0.16em] uppercase text-[#E879F9]">
            {isVoiceConnecting ? 'Syncing' : isVoiceLive ? 'End Voice' : 'Talk'}
          </span>
        </div>

        {/* Hear EON / Mic Mute */}
        <div className="flex flex-col items-center gap-1.5">
          <button
            type="button"
            onClick={isVoiceLive ? onToggleVoiceMute : onTriggerVoiceDemo}
            aria-label={
              isVoiceLive
                ? voiceMuted
                  ? 'Unmute Microphone'
                  : 'Mute Microphone'
                : 'Hear EON Introduction'
            }
            title={
              isVoiceLive
                ? voiceMuted
                  ? 'Unmute Mic'
                  : 'Mute Mic'
                : 'Hear EON Speak'
            }
            className={`h-12 w-12 rounded-full border flex items-center justify-center shadow-xl transition-all active:scale-95 ${
              isVoiceLive && voiceMuted
                ? 'bg-[#F43F5E]/22 border-[#F43F5E] text-[#FDA4AF]'
                : isEonSpeaking
                  ? 'bg-[#A855F7]/24 border-[#E879F9] text-[#E879F9] shadow-[0_0_18px_rgba(232,121,249,0.35)]'
                  : 'bg-[rgba(17,17,24,0.86)] border-[rgba(217,70,239,0.26)] text-[#F5F3FF] hover:border-[#E879F9] hover:text-[#E879F9] hover:shadow-[0_0_20px_rgba(217,70,239,0.28)]'
            }`}
          >
            {isVoiceLive ? (
              voiceMuted ? (
                <MicOff className="w-5 h-5" />
              ) : (
                <Mic className="w-5 h-5 text-[#E879F9]" />
              )
            ) : (
              <Volume2 className="w-5 h-5" />
            )}
          </button>
          <span className="font-mono text-[10px] tracking-[0.14em] uppercase text-[#C7C3D8]">
            {isVoiceLive ? (voiceMuted ? 'Unmute' : 'Mute') : 'Voice'}
          </span>
        </div>

        {/* Google Sheets Daily Tasks Quick Open */}
        <div className="flex flex-col items-center gap-1.5">
          <button
            type="button"
            onClick={onTogglePlanner}
            aria-label="Open Google Sheets Daily Tasks"
            title="Open Google Sheets & Daily Tasks"
            className={`h-12 w-12 rounded-full border flex items-center justify-center shadow-xl transition-all active:scale-95 ${
              plannerOpen
                ? 'uai-btn-primary'
                : 'bg-[rgba(17,17,24,0.86)] border-[rgba(217,70,239,0.26)] text-[#F5F3FF] hover:border-[#E879F9] hover:text-[#E879F9] hover:shadow-[0_0_20px_rgba(217,70,239,0.28)]'
            }`}
          >
            <Table2 className="w-5 h-5" />
          </button>
          <span className="font-mono text-[10px] tracking-[0.14em] uppercase text-[#C7C3D8]">
            Sheets
          </span>
        </div>
      </div>

      {/* Slim Collapse Toggle */}
      <button
        type="button"
        onClick={onToggleCollapse}
        className="pointer-events-auto mb-1.5 px-3 py-1 rounded-md uai-panel font-mono text-[10px] tracking-[0.16em] uppercase text-[#C7C3D8] hover:border-[#E879F9] hover:text-[#E879F9] flex items-center gap-1.5 transition-colors"
      >
        {collapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        {collapsed ? 'Show Controls' : 'Hide Controls'}
      </button>

      {/* Clean Scene & Camera Control Bar */}
      {!collapsed && (
        <div className="pointer-events-auto w-full max-w-[700px] rounded-xl uai-panel px-3 py-2 flex flex-wrap items-center justify-between gap-2">
          {/* Background Switcher */}
          <div className="flex items-center gap-1 bg-[#060609]/80 p-1 rounded-lg border border-white/8">
            <span className="inline-flex items-center gap-1 font-mono text-[10px] tracking-[0.14em] uppercase text-[#C7C3D8] px-1.5">
              <ImageIcon className="w-3.5 h-3.5 text-[#D946EF]" />
              [ Scene ]
            </span>
            {BACKDROPS.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => onSelectBackdropScene(b.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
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
          <div className="flex items-center gap-1 bg-[#060609]/80 p-1 rounded-lg border border-white/8">
            <span className="inline-flex items-center gap-1 font-mono text-[10px] tracking-[0.14em] uppercase text-[#C7C3D8] px-1.5">
              <Camera className="w-3.5 h-3.5 text-[#A855F7]" />
              [ View ]
            </span>
            {CAMERAS.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => onPatchPreset({ cameraPreset: c.id })}
                className={`px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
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
              className={`px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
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
              className={`px-2 py-1 text-xs font-medium rounded-md flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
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
              className="px-2 py-1 rounded-md text-xs text-[#B8B0CE] hover:text-[#E879F9] flex items-center gap-1 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
