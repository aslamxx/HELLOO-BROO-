import React from 'react';
import { Music, Pause, Play, Volume2, VolumeX, X } from 'lucide-react';
import type { AmbientTrackId } from '../types/eon';
import {
  AMBIENT_TRACKS,
  type MusicDuckMode,
} from '../services/audio/ambientMusicController';

interface MusicEnvironmentPopoverProps {
  open: boolean;
  activeTrack: AmbientTrackId;
  musicEnabled: boolean;
  musicMuted: boolean;
  musicVolume: number;
  voiceVolume: number;
  duckMode: MusicDuckMode;
  autoplayBlocked: boolean;
  onSelectTrack: (trackId: AmbientTrackId) => void;
  onTogglePlay: () => void;
  onToggleMute: () => void;
  onChangeMusicVolume: (v: number) => void;
  onChangeVoiceVolume: (v: number) => void;
  onChangeDuckMode: (mode: MusicDuckMode) => void;
  onUnlockAudio: () => void;
  onClose: () => void;
}

export const MusicEnvironmentPopover: React.FC<MusicEnvironmentPopoverProps> = ({
  open,
  activeTrack,
  musicEnabled,
  musicMuted,
  musicVolume,
  voiceVolume,
  duckMode,
  autoplayBlocked,
  onSelectTrack,
  onTogglePlay,
  onToggleMute,
  onChangeMusicVolume,
  onChangeVoiceVolume,
  onChangeDuckMode,
  onUnlockAudio,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div className="pointer-events-auto mb-2.5 w-full max-w-[700px] rounded-xl uai-panel-strong p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <Music className="w-4 h-4 text-[#E879F9]" />
          <div>
            <div className="font-mono text-[10px] tracking-[0.2em] uppercase text-[#E879F9]">
              [ AUDIO ENGINE ]
            </div>
            <h3 className="font-display text-sm font-semibold text-[#F5F3FF]">
              Neural Soundscapes
            </h3>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {autoplayBlocked && (
            <button
              type="button"
              onClick={onUnlockAudio}
              className="h-8 px-3 rounded-md uai-btn-primary text-xs font-semibold"
            >
              Unlock Audio
            </button>
          )}
          <button
            type="button"
            onClick={onTogglePlay}
            className={`h-8 px-3 rounded-md text-xs font-semibold flex items-center gap-1.5 border transition-colors ${
              musicEnabled
                ? 'bg-gradient-to-r from-[#A855F7]/28 to-[#D946EF]/28 border-[#E879F9]/55 text-[#F5F3FF]'
                : 'bg-[#060609]/80 border-[rgba(217,70,239,0.22)] text-[#E4DFF2] hover:border-[#E879F9]'
            }`}
          >
            {musicEnabled ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {musicEnabled ? 'Playing' : 'Paused'}
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={musicMuted ? 'Unmute ambient music' : 'Mute ambient music'}
            className={`h-8 w-8 rounded-md border flex items-center justify-center transition-colors ${
              musicMuted
                ? 'bg-[#D946EF]/22 border-[#E879F9]/55 text-[#E879F9]'
                : 'bg-[#060609]/80 border-[rgba(217,70,239,0.22)] text-[#B8B0CE] hover:text-[#E879F9]'
            }`}
          >
            {musicMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Soundscapes"
            className="h-8 w-8 rounded-md border border-[rgba(217,70,239,0.22)] bg-[#060609]/80 text-[#B8B0CE] hover:border-[#E879F9] hover:text-[#E879F9] flex items-center justify-center transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 5 Environment Soundtracks */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
        {AMBIENT_TRACKS.map((track) => {
          const selected = activeTrack === track.id;
          return (
            <button
              key={track.id}
              type="button"
              onClick={() => onSelectTrack(track.id)}
              className={`rounded-lg border p-2.5 text-left transition-colors ${
                selected
                  ? 'border-[#E879F9] bg-[#241338]'
                  : 'border-white/10 bg-[#0B0B11] hover:border-[#E879F9]/50'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#F5F3FF] truncate">
                  {track.name}
                </span>
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{ backgroundColor: track.accentHex }}
                />
              </div>
              <div className="mt-0.5 text-[10px] font-mono uppercase tracking-wider text-[#E879F9]">
                {track.subtitle}
              </div>
              <div className="mt-1 text-[11px] text-[#C7C3D8] leading-snug line-clamp-2">
                {track.mood}
              </div>
            </button>
          );
        })}
      </div>

      {/* Independent Volume Controls + Speech Ducking Behavior */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2.5 border-t border-[rgba(217,70,239,0.18)] text-xs">
        <label className="space-y-1">
          <div className="flex justify-between text-[#C7C3D8]">
            <span>Ambient Music</span>
            <span className="font-mono-tabular text-[#E879F9]">
              {Math.round(musicVolume * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.02}
            value={musicVolume}
            onChange={(e) => onChangeMusicVolume(Number(e.target.value))}
            className="w-full cyber-slider"
          />
        </label>

        <label className="space-y-1">
          <div className="flex justify-between text-[#C7C3D8]">
            <span>EON Voice</span>
            <span className="font-mono-tabular text-[#A855F7]">
              {Math.round(voiceVolume * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.02}
            value={voiceVolume}
            onChange={(e) => onChangeVoiceVolume(Number(e.target.value))}
            className="w-full cyber-slider"
          />
        </label>

        <div className="space-y-1">
          <div className="text-[#C7C3D8]">During EON Speech</div>
          <div className="grid grid-cols-2 gap-1 bg-[#060609] p-0.5 rounded-md border border-white/10">
            <button
              type="button"
              onClick={() => onChangeDuckMode('duck')}
              className={`py-1 rounded text-[11px] font-medium transition-colors ${
                duckMode === 'duck'
                  ? 'bg-[#D946EF]/25 text-[#E879F9]'
                  : 'text-[#B8B0CE] hover:text-[#F5F3FF]'
              }`}
            >
              Duck Low
            </button>
            <button
              type="button"
              onClick={() => onChangeDuckMode('pause')}
              className={`py-1 rounded text-[11px] font-medium transition-colors ${
                duckMode === 'pause'
                  ? 'bg-[#A855F7]/30 text-[#F5F3FF]'
                  : 'text-[#B8B0CE] hover:text-[#F5F3FF]'
              }`}
            >
              Silence
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
