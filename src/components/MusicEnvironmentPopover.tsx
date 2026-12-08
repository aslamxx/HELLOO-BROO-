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
    <section className="relative w-full h-full bg-[#08080A] overflow-hidden flex flex-col">
      {/* Subtle Monochrome Atmospheric Depth */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="absolute -top-28 left-1/3 h-[420px] w-[420px] rounded-full uai-orb-float"
          style={{
            background:
              'radial-gradient(circle, rgba(168, 85, 247, 0.08) 0%, rgba(168, 85, 247, 0.02) 48%, transparent 74%)',
          }}
        />
        <div className="absolute inset-0 uai-grid-overlay opacity-45" />
      </div>

      {/* Main Scrollable Full-Page Soundscapes Studio */}
      <div className="relative z-10 flex-1 min-h-0 tab-scroll-container">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 pt-[78px] pb-14 space-y-6">
          {/* Header Banner */}
          <div className="tab-scroll-item rounded-2xl eon-smoked-surface px-5 sm:px-7 py-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <button
                type="button"
                onClick={onClose}
                aria-label="Back to 3D Stage"
                title="Back to 3D Stage"
                className="h-10 w-10 rounded-xl bg-white/[0.03] border border-white/[0.08] text-[#F4F4F6] hover:border-[#A855F7]/50 hover:text-[#C084FC] flex items-center justify-center transition-colors shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div>
                <div className="font-mono text-[10px] tracking-[0.18em] uppercase text-[#C084FC]">
                  Spatial Audio Studio
                </div>
                <h1 className="font-display text-xl sm:text-2xl font-semibold text-[#F4F4F6] flex items-center gap-2">
                  <Music className="w-5 h-5 text-[#A855F7]" />
                  Neural Soundscapes &amp; Voice Mix
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {autoplayBlocked && (
                <button
                  type="button"
                  onClick={onUnlockAudio}
                  className="h-9 px-4 rounded-xl uai-btn-primary text-xs font-semibold whitespace-nowrap"
                >
                  Unlock Audio
                </button>
              )}
              <button
                type="button"
                onClick={onTogglePlay}
                className={`h-9 px-4 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition-colors whitespace-nowrap ${
                  musicEnabled
                    ? 'bg-[#A855F7]/20 border-[#A855F7]/50 text-[#F4F4F6]'
                    : 'bg-white/[0.03] border-white/[0.08] text-[#A1A1AA] hover:border-white/[0.16] hover:text-[#F4F4F6]'
                }`}
              >
                {musicEnabled ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {musicEnabled ? 'Playing' : 'Paused'}
              </button>
              <button
                type="button"
                onClick={onToggleMute}
                aria-label={musicMuted ? 'Unmute ambient music' : 'Mute ambient music'}
                className={`h-9 px-3 rounded-xl border flex items-center gap-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  musicMuted
                    ? 'bg-[#A855F7]/18 border-[#A855F7]/45 text-[#E9D5FF]'
                    : 'bg-white/[0.03] border-white/[0.08] text-[#A1A1AA] hover:text-[#F4F4F6] hover:border-white/[0.16]'
                }`}
              >
                {musicMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                <span className="hidden sm:inline">{musicMuted ? 'Muted' : 'Audio On'}</span>
              </button>
            </div>
          </div>

          {/* Animated Kinetic Visualizer Hero */}
          <div className="tab-scroll-item rounded-2xl eon-smoked-surface p-6 sm:p-8 relative overflow-hidden flex flex-col md:flex-row items-center justify-between gap-8">
            <div className="space-y-2.5 max-w-lg text-center md:text-left">
              <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#C084FC]">
                Now Synthesizing · {currentTrack.subtitle}
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#F4F4F6]">
                {currentTrack.name}
              </h2>
              <p className="text-sm text-[#A1A1AA] leading-relaxed">{currentTrack.mood}</p>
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
                      stroke="#A855F7"
                      strokeOpacity="0.55"
                      strokeWidth="1.25"
                      strokeDasharray="14 8"
                    />
                    <circle cx="106" cy="56" r="3" fill="#C084FC" />
                  </g>
                  <g
                    className={isActivelyPlaying ? 'uai-orbit-spin-reverse' : ''}
                    style={{ transformOrigin: '56px 56px' }}
                  >
                    <circle
                      cx="56"
                      cy="56"
                      r="36"
                      stroke="rgba(255,255,255,0.22)"
                      strokeWidth="1"
                      strokeDasharray="20 10"
                    />
                  </g>
                  <circle
                    cx="56"
                    cy="56"
                    r="16"
                    fill="rgba(168,85,247,0.16)"
                    stroke="#A855F7"
                    strokeWidth="1.25"
                  />
                </svg>
                <Music className="w-5 h-5 text-[#F4F4F6] absolute" />
              </div>

              <div className="flex items-end gap-1.5 h-20">
                {EQ_BAR_DELAYS.map((delay, idx) => (
                  <span
                    key={idx}
                    className={`w-1.5 rounded-full bg-gradient-to-t from-[#7E22CE] via-[#A855F7] to-[#E9D5FF] ${
                      isActivelyPlaying ? 'uai-eq-bar h-full' : 'h-3 opacity-30'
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
          <div className="tab-scroll-item space-y-3">
            <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#71717A]">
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
                        ? 'border-[#A855F7]/55 bg-[#A855F7]/[0.12]'
                        : 'border-white/[0.08] bg-[#121216]/70 hover:border-white/[0.16] hover:bg-[#18181D]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-semibold text-[#F4F4F6] truncate">
                        {track.name}
                      </span>
                      <span
                        className={`h-2 w-2 rounded-full shrink-0 ${
                          selected ? 'bg-[#A855F7]' : 'bg-white/25'
                        }`}
                      />
                    </div>
                    <div className="mt-1 text-[10px] font-mono uppercase tracking-[0.14em] text-[#C084FC]">
                      {track.subtitle}
                    </div>
                    <div className="mt-2 text-xs text-[#A1A1AA] leading-relaxed">
                      {track.mood}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Independent Volume Controls + Speech Ducking Behavior */}
          <div className="tab-scroll-item rounded-2xl eon-smoked-surface p-5 sm:p-6 grid grid-cols-1 md:grid-cols-3 gap-6 text-xs">
            <label className="space-y-2">
              <div className="flex justify-between text-[#F4F4F6]">
                <span className="font-medium">Ambient Music</span>
                <span className="font-mono-tabular text-[#C084FC]">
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
              <div className="flex justify-between text-[#F4F4F6]">
                <span className="font-medium">EON Voice</span>
                <span className="font-mono-tabular text-[#C084FC]">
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
              <div className="font-medium text-[#F4F4F6]">During EON Speech</div>
              <div className="grid grid-cols-2 gap-1.5 bg-[#08080A] p-1 rounded-xl border border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => onChangeDuckMode('duck')}
                  className={`relative py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    duckMode === 'duck'
                      ? 'text-[#F4F4F6]'
                      : 'text-[#71717A] hover:text-[#F4F4F6]'
                  }`}
                >
                  {duckMode === 'duck' && (
                    <motion.span
                      layoutId="sound-duck-highlight"
                      transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                      aria-hidden="true"
                      className="absolute inset-0 rounded-lg bg-[#A855F7]/24 border border-[#A855F7]/45"
                    />
                  )}
                  <span className="relative z-10">Duck Low</span>
                </button>
                <button
                  type="button"
                  onClick={() => onChangeDuckMode('pause')}
                  className={`relative py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    duckMode === 'pause'
                      ? 'text-[#F4F4F6]'
                      : 'text-[#71717A] hover:text-[#F4F4F6]'
                  }`}
                >
                  {duckMode === 'pause' && (
                    <motion.span
                      layoutId="sound-duck-highlight"
                      transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                      aria-hidden="true"
                      className="absolute inset-0 rounded-lg bg-[#A855F7]/24 border border-[#A855F7]/45"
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
