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

      {/* Clear 4-Action Centerpiece Bar: Chat · Talk (Primary) · Listen/Mute · Google Sheets */}
      <div className="pointer-events-auto mb-2.5 flex items-end gap-4 sm:gap-5">
        {/* AI Chat */}
        <div className="flex flex-col items-center gap-1">
          <button
            type="button"
            onClick={onToggleChat}
            aria-label="Open AI Problem-Solver Chat"
            title="Open AI Chat"
            className={`h-12 w-12 rounded-full border flex items-center justify-center shadow-xl transition-transform active:scale-95 ${
              chatOpen
                ? 'bg-[#22D3EE] border-[#A5F3FC] text-[#05060B]'
                : 'bg-[#0C0E18] border-white/18 text-[#F2F5FA] hover:border-[#22D3EE] hover:text-[#22D3EE]'
            }`}
          >
            <MessageCircle className="w-5 h-5" />
          </button>
          <span className="text-[10px] font-medium text-[#CBD5E7]">Chat</span>
        </div>

        {/* Big Primary Live Voice Button */}
        <div className="flex flex-col items-center gap-1">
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
            className={`h-16 w-16 rounded-full border-2 flex items-center justify-center shadow-2xl transition-transform active:scale-95 ${
              isVoiceLive
                ? 'bg-[#F43F5E] border-[#FDA4AF] text-white shadow-[#F43F5E]/35'
                : isVoiceConnecting
                  ? 'bg-[#8B5CF6] border-[#DDD6FE] text-white'
                  : 'bg-[#0C0E18] border-[#22D3EE] text-[#22D3EE] hover:bg-[#132235] shadow-[#22D3EE]/25'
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
          <span className="text-[10px] font-semibold text-[#67E8F9]">
            {isVoiceConnecting ? 'Connecting' : isVoiceLive ? 'End Voice' : 'Talk'}
          </span>
        </div>

        {/* Hear EON / Mic Mute */}
        <div className="flex flex-col items-center gap-1">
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
            className={`h-12 w-12 rounded-full border flex items-center justify-center shadow-xl transition-transform active:scale-95 ${
              isVoiceLive && voiceMuted
                ? 'bg-[#F43F5E]/25 border-[#F43F5E] text-[#FDA4AF]'
                : isEonSpeaking
                  ? 'bg-[#22D3EE]/20 border-[#22D3EE] text-[#22D3EE]'
                  : 'bg-[#0C0E18] border-white/18 text-[#F2F5FA] hover:border-[#FB923C] hover:text-[#FDBA74]'
            }`}
          >
            {isVoiceLive ? (
              voiceMuted ? (
                <MicOff className="w-5 h-5" />
              ) : (
                <Mic className="w-5 h-5 text-[#22D3EE]" />
              )
            ) : (
              <Volume2 className="w-5 h-5" />
            )}
          </button>
          <span className="text-[10px] font-medium text-[#CBD5E7]">
            {isVoiceLive ? (voiceMuted ? 'Unmute' : 'Mute') : 'Hear EON'}
          </span>
        </div>

        {/* Google Sheets Daily Tasks Quick Open */}
        <div className="flex flex-col items-center gap-1">
          <button
            type="button"
            onClick={onTogglePlanner}
            aria-label="Open Google Sheets Daily Tasks"
            title="Open Google Sheets & Daily Tasks"
            className={`h-12 w-12 rounded-full border flex items-center justify-center shadow-xl transition-transform active:scale-95 ${
              plannerOpen
                ? 'bg-[#10B981] border-[#6EE7B7] text-[#05060B]'
                : 'bg-[#0C0E18] border-white/18 text-[#F2F5FA] hover:border-[#10B981] hover:text-[#34D399]'
            }`}
          >
            <Table2 className="w-5 h-5" />
          </button>
          <span className="text-[10px] font-medium text-[#CBD5E7]">Sheets</span>
        </div>
      </div>

      {/* Slim Collapse Toggle */}
      <button
        type="button"
        onClick={onToggleCollapse}
        className="pointer-events-auto mb-1.5 px-3 py-1 rounded-md bg-[#0C0E18] border border-white/15 text-[11px] font-medium text-[#9AA6BD] hover:text-[#F2F5FA] flex items-center gap-1.5 transition-colors"
      >
        {collapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        {collapsed ? 'Show Scene Bar' : 'Hide Scene Bar'}
      </button>

      {/* Clean, Easy-to-Understand Scene & Camera Bar */}
      {!collapsed && (
        <div className="pointer-events-auto w-full max-w-[680px] rounded-xl bg-[#0C0E18] border border-white/15 px-3 py-2 shadow-2xl flex flex-wrap items-center justify-between gap-2">
          {/* Background Switcher */}
          <div className="flex items-center gap-1 bg-[#141827] p-1 rounded-lg border border-white/10">
            <span className="inline-flex items-center gap-1 text-[11px] text-[#9AA6BD] px-1.5">
              <ImageIcon className="w-3.5 h-3.5 text-[#FB923C]" />
              Scene
            </span>
            {BACKDROPS.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => onSelectBackdropScene(b.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  backdropScene === b.id
                    ? 'bg-[#FB923C]/20 text-[#FDBA74] border border-[#FB923C]/45'
                    : 'text-[#8E9BB2] hover:text-[#F2F5FA] border border-transparent'
                }`}
              >
                {b.label}
              </button>
            ))}
          </div>

          {/* Camera & Motion Controls */}
          <div className="flex items-center gap-1 bg-[#141827] p-1 rounded-lg border border-white/10">
            <span className="inline-flex items-center gap-1 text-[11px] text-[#9AA6BD] px-1.5">
              <Camera className="w-3.5 h-3.5 text-[#8B5CF6]" />
              View
            </span>
            {CAMERAS.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => onPatchPreset({ cameraPreset: c.id })}
                className={`px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  activePreset.cameraPreset === c.id
                    ? 'bg-[#8B5CF6]/25 text-[#DDD6FE]'
                    : 'text-[#8E9BB2] hover:text-[#F2F5FA]'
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
                  ? 'bg-[#22D3EE]/20 text-[#22D3EE]'
                  : 'text-[#8E9BB2] hover:text-[#F2F5FA]'
              }`}
            >
              Auto-Spin
            </button>
            <button
              type="button"
              onClick={onToggleMotionBlur}
              title="Toggle smooth camera motion blur"
              className={`px-2 py-1 text-xs font-medium rounded-md flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
                motionBlurEnabled
                  ? 'bg-[#22D3EE]/20 text-[#22D3EE]'
                  : 'text-[#8E9BB2] hover:text-[#F2F5FA]'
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
              className="px-2 py-1 rounded-md text-xs text-[#8E9BB2] hover:text-[#22D3EE] flex items-center gap-1 transition-colors"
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
