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
    <div className="pointer-events-auto mb-2.5 w-full max-w-[700px] rounded-xl bg-[#0C0E18] border border-[#22D3EE]/30 p-4 shadow-2xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Music className="w-4 h-4 text-[#22D3EE]" />
          <div>
            <h3 className="font-display text-sm font-semibold text-[#F2F5FA]">
              Neural Soundscapes
            </h3>
            <p className="text-[11px] text-[#8E9BB2]">
              5 generative ambient environments · Auto-ducks when EON listens or speaks
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {autoplayBlocked && (
            <button
              type="button"
              onClick={onUnlockAudio}
              className="h-8 px-2.5 rounded-md bg-[#22D3EE] text-[#05060B] text-xs font-semibold hover:bg-[#67E8F9] transition-colors"
            >
              Unlock Audio
            </button>
          )}
          <button
            type="button"
            onClick={onTogglePlay}
            className={`h-8 px-3 rounded-md text-xs font-semibold flex items-center gap-1.5 border transition-colors ${
              musicEnabled
                ? 'bg-[#22D3EE]/18 border-[#22D3EE]/50 text-[#22D3EE]'
                : 'bg-[#141827] border-white/12 text-[#F2F5FA] hover:border-[#22D3EE]/40'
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
                ? 'bg-[#E040A0]/20 border-[#E040A0]/50 text-[#E040A0]'
                : 'bg-[#141827] border-white/12 text-[#8E9BB2] hover:text-[#F2F5FA]'
            }`}
          >
            {musicMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Soundscapes"
            className="h-8 w-8 rounded-md border border-white/10 bg-[#141827] text-[#8E9BB2] hover:text-[#F2F5FA] flex items-center justify-center"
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
                  ? 'border-[#22D3EE] bg-[#172038]'
                  : 'border-white/10 bg-[#141827] hover:border-white/25'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#F2F5FA] truncate">
                  {track.name}
                </span>
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{ backgroundColor: track.accentHex }}
                />
              </div>
              <div className="mt-0.5 text-[10px] font-mono uppercase tracking-wider text-[#22D3EE]">
                {track.subtitle}
              </div>
              <div className="mt-1 text-[11px] text-[#8E9BB2] leading-snug line-clamp-2">
                {track.mood}
              </div>
            </button>
          );
        })}
      </div>

      {/* Independent Volume Controls + Speech Ducking Behavior */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-white/10 text-xs">
        <label className="space-y-1">
          <div className="flex justify-between text-[#8E9BB2]">
            <span>Ambient Music</span>
            <span className="font-mono-tabular text-[#22D3EE]">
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
          <div className="flex justify-between text-[#8E9BB2]">
            <span>EON Voice</span>
            <span className="font-mono-tabular text-[#8B5CF6]">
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
          <div className="text-[#8E9BB2]">During EON Speech</div>
          <div className="grid grid-cols-2 gap-1 bg-[#141827] p-0.5 rounded-md border border-white/10">
            <button
              type="button"
              onClick={() => onChangeDuckMode('duck')}
              className={`py-1 rounded text-[11px] font-medium transition-colors ${
                duckMode === 'duck'
                  ? 'bg-[#22D3EE]/20 text-[#22D3EE]'
                  : 'text-[#8E9BB2] hover:text-[#F2F5FA]'
              }`}
            >
              Duck Low
            </button>
            <button
              type="button"
              onClick={() => onChangeDuckMode('pause')}
              className={`py-1 rounded text-[11px] font-medium transition-colors ${
                duckMode === 'pause'
                  ? 'bg-[#8B5CF6]/25 text-[#DDD6FE]'
                  : 'text-[#8E9BB2] hover:text-[#F2F5FA]'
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
