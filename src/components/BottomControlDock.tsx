import React, { useState } from 'react';
import {
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Layers,
  Lock,
  MessageSquare,
  Mic,
  Music,
  RotateCcw,
  Save,
  Send,
  Share2,
  Square,
  Unlock,
  Users,
  Zap,
} from 'lucide-react';
import type {
  AmbientTrackId,
  CameraPreset,
  EonVisualMode,
  HologramFormation,
  HologramPreset,
  Participant,
} from '../types/eon';
import type { MusicDuckMode } from '../services/audio/ambientMusicController';
import type { CosmicEventType } from '../engine/cosmos/cosmicEventDirector';
import { useVoiceRecorder } from '../hooks/useVoiceRecorder';
import { MusicEnvironmentPopover } from './MusicEnvironmentPopover';
import { VisualModeBar } from './VisualModeBar';

interface BottomControlDockProps {
  activePreset: HologramPreset;
  presets: HologramPreset[];
  roomId: string;
  participants: Participant[];
  roomConnected: boolean;
  collapsed: boolean;
  cameraLocked: boolean;
  idleOrbit: boolean;
  activeVisualMode: EonVisualMode;
  lastCosmicEvent: string | null;
  ambientTrack: AmbientTrackId;
  musicEnabled: boolean;
  musicMuted: boolean;
  musicVolume: number;
  voiceVolume: number;
  musicDuckMode: MusicDuckMode;
  musicAutoplayBlocked: boolean;
  onToggleCollapse: () => void;
  onSelectPreset: (preset: HologramPreset) => void;
  onPatchPreset: (patch: Partial<HologramPreset>) => void;
  onSavePreset: (name: string) => Promise<HologramPreset | null>;
  onSwitchRoom: (newRoomId: string) => void;
  onFastCommand: (commandText: string) => Promise<void>;
  onTranscribedText: (transcript: string) => void;
  onToggleChat: () => void;
  onToggleCameraLock: () => void;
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
  chatOpen: boolean;
  fastBusy: boolean;
}

const FORMATIONS: Array<{ id: HologramFormation; label: string }> = [
  { id: 'eon_constellation', label: 'Cosmos' },
  { id: 'nebula', label: 'Nebula' },
  { id: 'torus', label: 'Torus' },
  { id: 'helix', label: 'Helix' },
  { id: 'matrix', label: 'Matrix' },
  { id: 'vortex', label: 'Vortex' },
];

const CAMERAS: Array<{ id: CameraPreset; label: string }> = [
  { id: 'overview', label: 'Universe' },
  { id: 'hero', label: 'Avatar' },
  { id: 'closeup', label: 'Micro' },
  { id: 'top', label: 'Zenith' },
];

export const BottomControlDock: React.FC<BottomControlDockProps> = ({
  activePreset,
  presets,
  roomId,
  participants,
  roomConnected,
  collapsed,
  cameraLocked,
  idleOrbit,
  activeVisualMode,
  lastCosmicEvent,
  ambientTrack,
  musicEnabled,
  musicMuted,
  musicVolume,
  voiceVolume,
  musicDuckMode,
  musicAutoplayBlocked,
  onToggleCollapse,
  onSelectPreset,
  onPatchPreset,
  onSavePreset,
  onSwitchRoom,
  onFastCommand,
  onTranscribedText,
  onToggleChat,
  onToggleCameraLock,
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
  chatOpen,
  fastBusy,
}) => {
  const [quickInput, setQuickInput] = useState('');
  const [activePopover, setActivePopover] = useState<'none' | 'share' | 'music' | 'modes'>('none');
  const [presetNameInput, setPresetNameInput] = useState('');
  const [roomInput, setRoomInput] = useState(roomId);
  const [copiedLink, setCopiedLink] = useState(false);
  const [savingPreset, setSavingPreset] = useState(false);

  const togglePopover = (target: 'share' | 'music' | 'modes') => {
    setActivePopover((curr) => (curr === target ? 'none' : target));
  };

  const { recording, transcribing, error: transcribeError, toggleRecording } =
    useVoiceRecorder({
      onTranscript: (transcript) => {
        setQuickInput(transcript);
        onTranscribedText(transcript);
      },
    });

  const handleQuickSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickInput.trim();
    if (!trimmed || fastBusy) return;
    setQuickInput('');
    await onFastCommand(trimmed);
  };

  const handleCopyShareLink = async () => {
    const url = new URL(window.location.href);
    url.searchParams.set('room', roomId);
    url.searchParams.set('preset', activePreset.id);
    try {
      await navigator.clipboard.writeText(url.toString());
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Clipboard blocked fallback
    }
  };

  const handleSaveNewPreset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!presetNameInput.trim() || savingPreset) return;
    setSavingPreset(true);
    try {
      const saved = await onSavePreset(presetNameInput.trim());
      if (saved) {
        setPresetNameInput('');
      }
    } finally {
      setSavingPreset(false);
    }
  };

  return (
    <div className="pointer-events-none absolute bottom-3 sm:bottom-4 inset-x-0 z-20 flex flex-col items-center px-2.5 sm:px-3">
      {/* Ambient Soundscapes Popover */}
      <MusicEnvironmentPopover
        open={activePopover === 'music' && !collapsed}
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
        onClose={() => setActivePopover('none')}
      />

      {/* Content-Aware Visual Modes & Dynamic Cosmic Events Popover */}
      <VisualModeBar
        open={activePopover === 'modes' && !collapsed}
        activeMode={activeVisualMode}
        lastCosmicEvent={lastCosmicEvent}
        onSelectMode={onSelectVisualMode}
        onTriggerCosmicEvent={onTriggerCosmicEvent}
        onClose={() => setActivePopover('none')}
      />

      {/* Share & Room Preset Popover */}
      {activePopover === 'share' && !collapsed && (
        <div className="pointer-events-auto mb-2.5 w-full max-w-[700px] rounded-xl bg-[#0C0E18] border border-[#22D3EE]/30 p-4 shadow-2xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-semibold text-[#F2F5FA]">
                Collaborative Neural Space & Shareable Presets
              </h3>
              <p className="text-xs text-[#8E9BB2]">
                Space {roomId} · {participants.length} online ·{' '}
                {roomConnected ? 'Synced' : 'Reconnecting'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyShareLink}
              className="px-3 py-1.5 rounded-md bg-[#22D3EE] text-[#05060B] text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 hover:bg-[#67E8F9] transition-colors"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedLink ? 'Link Copied' : 'Copy Space Preset Link'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Switch Collaborative Room */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (roomInput.trim()) onSwitchRoom(roomInput.trim());
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={roomInput}
                onChange={(e) => setRoomInput(e.target.value)}
                placeholder="Space code (e.g. neural-cosmos)"
                className="flex-1 min-w-0 h-9 px-3 rounded-md bg-[#141827] border border-[#22D3EE]/25 text-xs text-[#F2F5FA] focus:outline-none focus:border-[#22D3EE]"
              />
              <button
                type="submit"
                className="h-9 px-3 rounded-md bg-[#141827] hover:bg-[#1E243B] border border-[#22D3EE]/30 text-xs font-medium text-[#F2F5FA] whitespace-nowrap shrink-0"
              >
                Join Space
              </button>
            </form>

            {/* Save Current Visual as Shareable Preset */}
            <form onSubmit={handleSaveNewPreset} className="flex items-center gap-2">
              <input
                type="text"
                value={presetNameInput}
                onChange={(e) => setPresetNameInput(e.target.value)}
                placeholder="Save current universe preset..."
                className="flex-1 min-w-0 h-9 px-3 rounded-md bg-[#141827] border border-[#22D3EE]/25 text-xs text-[#F2F5FA] focus:outline-none focus:border-[#22D3EE]"
              />
              <button
                type="submit"
                disabled={savingPreset || !presetNameInput.trim()}
                className="h-9 px-3 rounded-md bg-[#8B5CF6] hover:bg-[#7C3AED] disabled:opacity-50 text-xs font-semibold text-white flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <Save className="w-3.5 h-3.5" />
                Save
              </button>
            </form>
          </div>

          {/* Saved Presets Strip */}
          <div className="flex items-center gap-2 overflow-x-auto custom-scroll pb-1">
            {presets.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectPreset(p)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                  activePreset.id === p.id
                    ? 'bg-[#172038] border-[#22D3EE] text-[#F2F5FA]'
                    : 'bg-[#141827] border-white/10 text-[#8E9BB2] hover:text-[#F2F5FA]'
                }`}
              >
                {p.name}
              </button>
            ))}
          </div>

          {/* Fine Particle Tuning */}
          <div className="grid grid-cols-3 gap-3 pt-1 border-t border-white/10 text-xs">
            <label className="space-y-1">
              <div className="flex justify-between text-[#8E9BB2]">
                <span>Turbulence</span>
                <span className="font-mono-tabular text-[#22D3EE]">
                  {Math.round(activePreset.turbulence * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={activePreset.turbulence}
                onChange={(e) => onPatchPreset({ turbulence: Number(e.target.value) })}
                className="w-full cyber-slider"
              />
            </label>
            <label className="space-y-1">
              <div className="flex justify-between text-[#8E9BB2]">
                <span>Voice Gain</span>
                <span className="font-mono-tabular text-[#22D3EE]">
                  {activePreset.audioGain.toFixed(1)}x
                </span>
              </div>
              <input
                type="range"
                min={0.5}
                max={2.4}
                step={0.1}
                value={activePreset.audioGain}
                onChange={(e) => onPatchPreset({ audioGain: Number(e.target.value) })}
                className="w-full cyber-slider"
              />
            </label>
            <label className="space-y-1">
              <div className="flex justify-between text-[#8E9BB2]">
                <span>Flow Speed</span>
                <span className="font-mono-tabular text-[#22D3EE]">
                  {activePreset.speed.toFixed(1)}x
                </span>
              </div>
              <input
                type="range"
                min={0.4}
                max={2.2}
                step={0.1}
                value={activePreset.speed}
                onChange={(e) => onPatchPreset({ speed: Number(e.target.value) })}
                className="w-full cyber-slider"
              />
            </label>
          </div>
        </div>
      )}

      {/* Collapse Toggle Handle */}
      <button
        type="button"
        onClick={onToggleCollapse}
        className="pointer-events-auto mb-1.5 px-3 py-1 rounded-md bg-[#0C0E18] border border-[#22D3EE]/25 text-[11px] font-medium text-[#8E9BB2] hover:text-[#F2F5FA] flex items-center gap-1.5 transition-colors"
      >
        {collapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        {collapsed ? 'Show Controls' : 'Hide Controls'}
      </button>

      {/* Main Unified Bottom Dock (solid surface, zero backdrop-filter over WebGL) */}
      {!collapsed && (
        <div className="pointer-events-auto w-full max-w-[920px] rounded-xl bg-[#0C0E18] border border-[#22D3EE]/25 px-3.5 py-2.5 shadow-2xl space-y-2.5">
          {/* Row 1: Formations, Hybrid Camera Controls, Room Share, Chat Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Formation Switcher */}
            <div className="flex items-center gap-1 bg-[#141827] p-1 rounded-lg border border-white/10 overflow-x-auto max-w-full">
              {FORMATIONS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => onPatchPreset({ formation: f.id })}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    activePreset.formation === f.id
                      ? 'bg-[#22D3EE]/20 text-[#22D3EE] border border-[#22D3EE]/40'
                      : 'text-[#8E9BB2] hover:text-[#F2F5FA] border border-transparent'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {/* Hybrid Camera Controls */}
            <div className="hidden md:flex items-center gap-1 bg-[#141827] p-1 rounded-lg border border-white/10">
              <Camera className="w-3.5 h-3.5 text-[#8E9BB2] ml-1.5 mr-0.5" />
              {CAMERAS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onPatchPreset({ cameraPreset: c.id })}
                  className={`px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    activePreset.cameraPreset === c.id
                      ? 'bg-[#8B5CF6]/25 text-[#22D3EE]'
                      : 'text-[#8E9BB2] hover:text-[#F2F5FA]'
                  }`}
                >
                  {c.label}
                </button>
              ))}
              <button
                type="button"
                onClick={onToggleIdleOrbit}
                title="Toggle Cinematic Idle Orbit"
                className={`px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  idleOrbit
                    ? 'bg-[#22D3EE]/20 text-[#22D3EE]'
                    : 'text-[#8E9BB2] hover:text-[#F2F5FA]'
                }`}
              >
                Orbit
              </button>
              <button
                type="button"
                onClick={onToggleCameraLock}
                title={cameraLocked ? 'Unlock Camera' : 'Lock Camera'}
                aria-label={cameraLocked ? 'Unlock Camera' : 'Lock Camera'}
                className={`p-1 rounded-md transition-colors ${
                  cameraLocked
                    ? 'bg-[#E040A0]/25 text-[#E040A0]'
                    : 'text-[#8E9BB2] hover:text-[#F2F5FA]'
                }`}
              >
                {cameraLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={onResetCamera}
                title="Reset Camera View"
                aria-label="Reset Camera View"
                className="p-1 rounded-md text-[#8E9BB2] hover:text-[#22D3EE] transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Soundscapes, Modes, Room Share & Chat Actions */}
            <div className="flex items-center gap-1.5 overflow-x-auto max-w-full">
              <button
                type="button"
                onClick={() => togglePopover('music')}
                title="Ambient Environment Soundscapes"
                className={`h-8 px-2.5 rounded-lg text-xs font-medium border flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  activePopover === 'music'
                    ? 'bg-[#172038] border-[#22D3EE] text-[#22D3EE]'
                    : musicEnabled && !musicMuted
                      ? 'bg-[#141827] border-[#22D3EE]/35 text-[#F2F5FA] hover:border-[#22D3EE]'
                      : 'bg-[#141827] border-white/12 text-[#8E9BB2] hover:text-[#F2F5FA]'
                }`}
              >
                <Music className="w-3.5 h-3.5 text-[#22D3EE]" />
                <span className="hidden sm:inline">Music</span>
              </button>

              <button
                type="button"
                onClick={() => togglePopover('modes')}
                title="Content-Aware Visual Modes & Cosmic Events"
                className={`h-8 px-2.5 rounded-lg text-xs font-medium border flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  activePopover === 'modes'
                    ? 'bg-[#172038] border-[#8B5CF6] text-[#DDD6FE]'
                    : 'bg-[#141827] border-white/12 text-[#F2F5FA] hover:border-[#8B5CF6]/60'
                }`}
              >
                <Layers className="w-3.5 h-3.5 text-[#8B5CF6]" />
                <span className="hidden sm:inline">Modes</span>
              </button>

              <button
                type="button"
                onClick={() => togglePopover('share')}
                className={`h-8 px-2.5 sm:px-3 rounded-lg text-xs font-medium border flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  activePopover === 'share'
                    ? 'bg-[#172038] border-[#22D3EE] text-[#F2F5FA]'
                    : 'bg-[#141827] border-white/12 text-[#F2F5FA] hover:border-[#22D3EE]/50'
                }`}
              >
                <Users className="w-3.5 h-3.5 text-[#22D3EE]" />
                <span className="font-mono-tabular">{participants.length}</span>
                <Share2 className="w-3 h-3 text-[#8E9BB2] hidden sm:inline" />
                <span className="hidden sm:inline">Presets</span>
              </button>

              <button
                type="button"
                onClick={onToggleChat}
                className={`h-8 px-3 rounded-lg text-xs font-semibold border flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  chatOpen
                    ? 'bg-[#8B5CF6] border-[#8B5CF6] text-white'
                    : 'bg-[#141827] border-white/12 text-[#F2F5FA] hover:border-[#8B5CF6]'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5" />
                Chat
              </button>
            </div>
          </div>

          {/* Row 2: Instant Low-Latency Command & Mic Transcribe Bar */}
          <form onSubmit={handleQuickSubmit} className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleRecording}
              disabled={transcribing}
              title="Record & Transcribe Voice Note"
              className={`h-9 px-3 rounded-lg text-xs font-medium border flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                recording
                  ? 'bg-[#E040A0] border-[#E040A0] text-white'
                  : 'bg-[#141827] border-white/12 text-[#F2F5FA] hover:border-[#22D3EE]'
              }`}
            >
              {recording ? (
                <Square className="w-3.5 h-3.5" />
              ) : (
                <Mic className="w-3.5 h-3.5 text-[#22D3EE]" />
              )}
              {recording ? 'Stop Rec' : transcribing ? 'Transcribing...' : 'Transcribe'}
            </button>

            <div className="relative flex-1 min-w-0">
              <Zap className="w-3.5 h-3.5 text-[#22D3EE] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={quickInput}
                onChange={(e) => setQuickInput(e.target.value)}
                placeholder='Command EON (e.g. "Switch to Cosmos, set AC to 21, schedule deep focus block")...'
                className="w-full h-9 pl-8 pr-3 rounded-lg bg-[#141827] border border-white/12 text-xs text-[#F2F5FA] placeholder:text-[#8E9BB2]/70 focus:outline-none focus:border-[#22D3EE]"
              />
            </div>

            <button
              type="submit"
              disabled={fastBusy || !quickInput.trim()}
              className="h-9 px-4 rounded-lg bg-[#22D3EE] hover:bg-[#67E8F9] disabled:opacity-50 text-[#05060B] text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              {fastBusy ? 'Running...' : 'Send'}
            </button>
          </form>

          {transcribeError && (
            <p className="text-xs text-[#E040A0]">{transcribeError}</p>
          )}
        </div>
      )}
    </div>
  );
};
