import React from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, Music, Pause, Play, Volume2, VolumeX } from 'lucide-react';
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

const EQ_BAR_DELAYS = [
  0, 120, 240, 80, 320, 160, 400, 60, 280, 190, 350, 100, 260, 140, 380, 40,
];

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

  const currentTrack =
    AMBIENT_TRACKS.find((t) => t.id === activeTrack) || AMBIENT_TRACKS[0];
  const isActivelyPlaying = musicEnabled && !musicMuted;

  return (
    <section className="relative w-full h-full bg-[#060609] overflow-hidden flex flex-col">
      {/* Animated Pink-Orchid Atmospheric Backdrop */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="absolute -top-24 left-1/3 h-[460px] w-[460px] rounded-full uai-orb-float"
          style={{
            background:
              'radial-gradient(circle, rgba(236, 72, 153, 0.26) 0%, rgba(168, 85, 247, 0.1) 46%, transparent 72%)',
          }}
        />
        <div
          className="absolute -bottom-32 right-1/4 h-[500px] w-[500px] rounded-full uai-orb-float-delayed"
          style={{
            background:
              'radial-gradient(circle, rgba(217, 70, 239, 0.24) 0%, rgba(76, 29, 149, 0.08) 50%, transparent 74%)',
          }}
        />
        <div className="absolute inset-0 uai-grid-overlay opacity-70" />
      </div>

      {/* Main Scrollable Full-Page Soundscapes Studio */}
      <div className="relative z-10 flex-1 min-h-0 eon-tab-panel-scroll">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 pt-6 pb-12 space-y-6">
          {/* Header Banner */}
          <div className="rounded-2xl uai-panel-strong px-5 sm:px-7 py-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <button
                type="button"
                onClick={onClose}
                aria-label="Back to 3D Stage"
                title="Back to 3D Stage"
                className="h-10 w-10 rounded-xl bg-[#0B0912] border border-[rgba(244,114,182,0.3)] text-[#F8E7FA] hover:border-[#F472B6] hover:text-[#F472B6] flex items-center justify-center transition-colors shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div>
                <div className="font-mono text-[11px] tracking-[0.18em] uppercase text-[#F472B6]">
                  Spatial Audio Studio
                </div>
                <h1 className="font-display text-xl sm:text-2xl font-semibold text-[#FFF5FC] flex items-center gap-2">
                  <Music className="w-5 h-5 text-[#F472B6]" />
                  Neural Soundscapes &amp; Voice Mix
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {autoplayBlocked && (
                <button
                  type="button"
                  onClick={onUnlockAudio}
                  className="h-9 px-4 rounded-lg uai-btn-primary text-xs font-semibold whitespace-nowrap"
                >
                  Unlock Audio
                </button>
              )}
              <button
                type="button"
                onClick={onTogglePlay}
                className={`h-9 px-4 rounded-lg text-xs font-semibold flex items-center gap-1.5 border transition-colors whitespace-nowrap ${
                  musicEnabled
                    ? 'bg-gradient-to-r from-[#A855F7]/30 to-[#EC4899]/30 border-[#F472B6]/55 text-[#FFF5FC]'
                    : 'bg-[#0B0912] border-[rgba(244,114,182,0.24)] text-[#E4DFF2] hover:border-[#F472B6]'
                }`}
              >
                {musicEnabled ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {musicEnabled ? 'Playing' : 'Paused'}
              </button>
              <button
                type="button"
                onClick={onToggleMute}
                aria-label={musicMuted ? 'Unmute ambient music' : 'Mute ambient music'}
                className={`h-9 px-3 rounded-lg border flex items-center gap-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  musicMuted
                    ? 'bg-[#EC4899]/22 border-[#F472B6]/55 text-[#F9A8D4]'
                    : 'bg-[#0B0912] border-[rgba(244,114,182,0.24)] text-[#C7C3D8] hover:text-[#F472B6]'
                }`}
              >
                {musicMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                <span className="hidden sm:inline">{musicMuted ? 'Muted' : 'Audio On'}</span>
              </button>
            </div>
          </div>

          {/* Animated Kinetic Visualizer Hero */}
          <div className="rounded-2xl uai-panel-strong p-6 sm:p-8 relative overflow-hidden flex flex-col md:flex-row items-center justify-between gap-8">
            <div className="space-y-2.5 max-w-lg text-center md:text-left">
              <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#F472B6]">
                Now Synthesizing · {currentTrack.subtitle}
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#FFF5FC]">
                {currentTrack.name}
              </h2>
              <p className="text-sm text-[#D8D2EC] leading-relaxed">{currentTrack.mood}</p>
            </div>

            {/* Animated Concentric Orbital Disc + Kinetic Equalizer Bars */}
            <div className="flex items-center gap-6 shrink-0">
              <div className="relative h-28 w-28 flex items-center justify-center">
                <svg width="112" height="112" viewBox="0 0 112 112" fill="none">
                  <g
                    className={isActivelyPlaying ? 'uai-orbit-spin' : ''}
                    style={{ transformOrigin: '56px 56px' }}
                  >
                    <circle
                      cx="56"
                      cy="56"
                      r="50"
                      stroke={currentTrack.accentHex}
                      strokeOpacity="0.65"
                      strokeWidth="1.5"
                      strokeDasharray="14 8"
                    />
                    <circle cx="106" cy="56" r="3.5" fill="#F472B6" />
                  </g>
                  <g
                    className={isActivelyPlaying ? 'uai-orbit-spin-reverse' : ''}
                    style={{ transformOrigin: '56px 56px' }}
                  >
                    <circle
                      cx="56"
                      cy="56"
                      r="36"
                      stroke="#E879F9"
                      strokeOpacity="0.55"
                      strokeWidth="1.2"
                      strokeDasharray="20 10"
                    />
                  </g>
                  <circle
                    cx="56"
                    cy="56"
                    r="16"
                    fill={currentTrack.accentHex}
                    fillOpacity="0.22"
                    stroke="#F472B6"
                    strokeWidth="1.4"
                  />
                </svg>
                <Music className="w-5 h-5 text-[#FFF5FC] absolute" />
              </div>

              <div className="flex items-end gap-1.5 h-20">
                {EQ_BAR_DELAYS.map((delay, idx) => (
                  <span
                    key={idx}
                    className={`w-1.5 rounded-full bg-gradient-to-t from-[#A855F7] via-[#D946EF] to-[#F9A8D4] ${
                      isActivelyPlaying ? 'uai-eq-bar h-full' : 'h-3 opacity-35'
                    }`}
                    style={
                      isActivelyPlaying
                        ? {
                            animationDelay: `${delay}ms`,
                            animationDuration: `${1.05 + (idx % 4) * 0.22}s`,
                          }
                        : undefined
                    }
                  />
                ))}
              </div>
            </div>
          </div>

          {/* 5 Environment Soundtracks */}
          <div className="space-y-3">
            <div className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#C7C3D8]">
              Select Environment Soundtrack
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {AMBIENT_TRACKS.map((track) => {
                const selected = activeTrack === track.id;
                return (
                  <button
                    key={track.id}
                    type="button"
                    onClick={() => onSelectTrack(track.id)}
                    className={`rounded-2xl border p-4 text-left transition-all ${
                      selected
                        ? 'border-[#F472B6] bg-gradient-to-br from-[#2C123E] to-[#170E25] shadow-[0_0_24px_rgba(236,72,153,0.22)]'
                        : 'border-white/10 bg-[#0D0B14]/90 hover:border-[#F472B6]/55 hover:bg-[#161022]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-semibold text-[#FFF5FC] truncate">
                        {track.name}
                      </span>
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: track.accentHex }}
                      />
                    </div>
                    <div className="mt-1 text-[10px] font-mono uppercase tracking-[0.14em] text-[#F472B6]">
                      {track.subtitle}
                    </div>
                    <div className="mt-2 text-xs text-[#C7C3D8] leading-relaxed">
                      {track.mood}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Independent Volume Controls + Speech Ducking Behavior */}
          <div className="rounded-2xl uai-panel-strong p-5 sm:p-6 grid grid-cols-1 md:grid-cols-3 gap-6 text-xs">
            <label className="space-y-2">
              <div className="flex justify-between text-[#D8D2EC]">
                <span className="font-medium">Ambient Music</span>
                <span className="font-mono-tabular text-[#F472B6]">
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

            <label className="space-y-2">
              <div className="flex justify-between text-[#D8D2EC]">
                <span className="font-medium">EON Voice</span>
                <span className="font-mono-tabular text-[#E879F9]">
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

            <div className="space-y-2">
              <div className="font-medium text-[#D8D2EC]">During EON Speech</div>
              <div className="grid grid-cols-2 gap-1.5 bg-[#060609] p-1 rounded-xl border border-white/10">
                <button
                  type="button"
                  onClick={() => onChangeDuckMode('duck')}
                  className={`relative py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    duckMode === 'duck'
                      ? 'text-[#F9A8D4]'
                      : 'text-[#B8B0CE] hover:text-[#FFF5FC]'
                  }`}
                >
                  {duckMode === 'duck' && (
                    <motion.span
                      layoutId="sound-duck-highlight"
                      transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                      aria-hidden="true"
                      className="absolute inset-0 rounded-lg bg-[#EC4899]/25 border border-[#F472B6]/45"
                    />
                  )}
                  <span className="relative z-10">Duck Low</span>
                </button>
                <button
                  type="button"
                  onClick={() => onChangeDuckMode('pause')}
                  className={`relative py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    duckMode === 'pause'
                      ? 'text-[#FFF5FC]'
                      : 'text-[#B8B0CE] hover:text-[#FFF5FC]'
                  }`}
                >
                  {duckMode === 'pause' && (
                    <motion.span
                      layoutId="sound-duck-highlight"
                      transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                      aria-hidden="true"
                      className="absolute inset-0 rounded-lg bg-[#A855F7]/30 border border-[#E879F9]/45"
                    />
                  )}
                  <span className="relative z-10">Silence</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
