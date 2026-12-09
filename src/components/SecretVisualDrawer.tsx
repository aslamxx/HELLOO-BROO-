import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Download,
  Eye,
  Flame,
  Layers,
  Link2,
  Loader2,
  Music,
  Pause,
  Play,
  RotateCcw,
  Sliders,
  Sparkles,
  Stars,
  Upload,
  Volume2,
  VolumeX,
  Wind,
  X,
} from 'lucide-react';
import type {
  AmbientTrackId,
  AvatarMorphSyncInfo,
  BackdropSceneId,
  CameraPreset,
  EonSettings,
  EonVisualMode,
  GraphicsTier,
  HologramPreset,
} from '../types/eon';
import type { CosmicEventType } from '../engine/cosmos/cosmicEventDirector';
import { VISUAL_MODES } from '../engine/modes/visualModeController';
import { AMBIENT_TRACKS } from '../services/audio/ambientMusicController';

interface SecretVisualDrawerProps {
  open: boolean;
  settings: EonSettings;
  activePreset: HologramPreset;
  activeVisualMode: EonVisualMode;
  customGlbName: string | null;
  customGlbUrl?: string | null;
  defaultModelFilename: string | null;
  glbError: string | null;
  avatarMorphInfo: AvatarMorphSyncInfo | null;
  autoplayBlocked: boolean;
  facialDebugHudOpen?: boolean;
  isAutoRiggingGlb?: boolean;
  canDownloadRiggedGlb?: boolean;
  onClose: () => void;
  onUpdateSettings: (patch: Partial<EonSettings>) => void;
  onPatchPreset: (patch: Partial<HologramPreset>) => void;
  onSelectVisualMode: (mode: EonVisualMode) => void;
  onTriggerCosmicEvent: (type?: CosmicEventType) => void;
  onResetCamera: () => void;
  onReplayIntro: () => void;
  onUploadGlb: (files: FileList) => void;
  onLoadGlbUrl?: (url: string) => void;
  onResetGlb: () => void;
  onDownloadRiggedGlb?: () => void;
  onToggleFacialDebugHud?: (open: boolean) => void;
  onSelectAmbientTrack: (trackId: AmbientTrackId) => void;
  onToggleAmbientPlay: () => void;
  onUnlockAudio: () => void;
  onOpenSkillsPortal?: () => void;
}

const BACKDROP_SCENES: Array<{ id: BackdropSceneId; label: string }> = [
  { id: 'cosmos_nebula', label: 'Nebula' },
  { id: 'aurora_obsidian', label: 'Aurora' },
  { id: 'volumetric_void', label: 'Dark Void' },
];

const CAMERA_VIEWS: Array<{ id: CameraPreset; label: string }> = [
  { id: 'hero', label: 'Front' },
  { id: 'overview', label: 'Wide' },
  { id: 'closeup', label: 'Close' },
];

const GRAPHICS_TIERS: Array<{ id: GraphicsTier; label: string }> = [
  { id: 'auto', label: 'Auto' },
  { id: 'high', label: 'High' },
  { id: 'balanced', label: 'Balanced' },
  { id: 'low', label: 'Low' },
];

export const SecretVisualDrawer: React.FC<SecretVisualDrawerProps> = ({
  open,
  settings,
  activePreset,
  activeVisualMode,
  customGlbName,
  customGlbUrl,
  defaultModelFilename,
  glbError,
  avatarMorphInfo,
  autoplayBlocked,
  facialDebugHudOpen = false,
  isAutoRiggingGlb = false,
  canDownloadRiggedGlb = false,
  onClose,
  onUpdateSettings,
  onPatchPreset,
  onSelectVisualMode,
  onTriggerCosmicEvent,
  onResetCamera,
  onReplayIntro,
  onUploadGlb,
  onLoadGlbUrl,
  onResetGlb,
  onDownloadRiggedGlb,
  onToggleFacialDebugHud,
  onSelectAmbientTrack,
  onToggleAmbientPlay,
  onUnlockAudio,
  onOpenSkillsPortal,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [glbUrlDraft, setGlbUrlDraft] = useState(customGlbUrl ?? '');

  useEffect(() => {
    setGlbUrlDraft(customGlbUrl ?? '');
  }, [customGlbUrl]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-end bg-black/70 backdrop-blur-md p-3 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Visual & Debug Controls"
        className="w-full max-w-md h-full max-h-[calc(100dvh-24px)] rounded-2xl eon-smoked-surface flex flex-col overflow-hidden text-[#F4F4F6]"
      >
        <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4 shrink-0">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#A855F7]">
              Hidden Studio Controls
            </div>
            <h2 className="font-display text-base font-semibold text-[#F4F4F6]">
              Visual, Camera &amp; Debug
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Visual Controls"
            className="h-8 w-8 rounded-lg border border-white/[0.08] bg-white/[0.03] text-[#A1A1AA] hover:text-[#F4F4F6] hover:border-white/[0.16] flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 tab-scroll-container px-5 py-5 space-y-6">
          {/* 1. 3D Scene & Camera */}
          <section className="tab-scroll-item space-y-3">
            <h3 className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-[#A1A1AA]">
              <Camera className="w-3.5 h-3.5 text-[#A855F7]" />
              Scene &amp; Camera
            </h3>

            <div className="grid grid-cols-3 gap-1.5">
              {BACKDROP_SCENES.map((scene) => {
                const active = settings.backdropScene === scene.id;
                return (
                  <button
                    key={scene.id}
                    type="button"
                    onClick={() => onUpdateSettings({ backdropScene: scene.id })}
                    className={`h-8 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'border-[#A855F7]/60 bg-[#A855F7]/20 text-[#F4F4F6]'
                        : 'border-white/[0.08] bg-[#0B0C0E] text-[#A1A1AA] hover:text-[#F4F4F6]'
                    }`}
                  >
                    {scene.label}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {CAMERA_VIEWS.map((view) => {
                const active = activePreset.cameraPreset === view.id;
                return (
                  <button
                    key={view.id}
                    type="button"
                    onClick={() => onPatchPreset({ cameraPreset: view.id })}
                    className={`h-8 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'border-[#A855F7]/60 bg-[#A855F7]/20 text-[#F4F4F6]'
                        : 'border-white/[0.08] bg-[#0B0C0E] text-[#A1A1AA] hover:text-[#F4F4F6]'
                    }`}
                  >
                    {view.label}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={onResetCamera}
                className="h-8 rounded-lg border border-white/[0.08] bg-[#0B0C0E] text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F6] inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            </div>
          </section>

          {/* 2. Visual Modes & Cosmic FX */}
          <section className="tab-scroll-item space-y-3 border-t border-white/[0.08] pt-5">
            <h3 className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-[#A1A1AA]">
              <Layers className="w-3.5 h-3.5 text-[#A855F7]" />
              Hologram Mode &amp; FX
            </h3>

            <div className="grid grid-cols-2 gap-1.5">
              {VISUAL_MODES.map((m) => {
                const active = activeVisualMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onSelectVisualMode(m.id)}
                    className={`px-3 py-2 rounded-lg border text-left text-xs font-medium transition-colors truncate ${
                      active
                        ? 'border-[#A855F7]/60 bg-[#A855F7]/20 text-[#F4F4F6]'
                        : 'border-white/[0.08] bg-[#0B0C0E] text-[#A1A1AA] hover:text-[#F4F4F6]'
                    }`}
                  >
                    {m.shortLabel}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => onTriggerCosmicEvent('energy_wave')}
                className="h-8 rounded-lg border border-white/[0.08] bg-[#0B0C0E] hover:border-[#A855F7]/50 text-xs text-[#F4F4F6] inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap"
              >
                <Flame className="w-3 h-3 text-[#A855F7]" />
                Wave
              </button>
              <button
                type="button"
                onClick={() => onTriggerCosmicEvent('meteor_shower')}
                className="h-8 rounded-lg border border-white/[0.08] bg-[#0B0C0E] hover:border-[#A855F7]/50 text-xs text-[#F4F4F6] inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap"
              >
                <Stars className="w-3 h-3 text-[#A855F7]" />
                Meteors
              </button>
              <button
                type="button"
                onClick={() => onTriggerCosmicEvent('particle_burst')}
                className="h-8 rounded-lg border border-white/[0.08] bg-[#0B0C0E] hover:border-[#A855F7]/50 text-xs text-[#F4F4F6] inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap"
              >
                <Sparkles className="w-3 h-3 text-[#A855F7]" />
                Burst
              </button>
            </div>
          </section>

          {/* 3. Graphics, Motion & Intro */}
          <section className="tab-scroll-item space-y-3 border-t border-white/[0.08] pt-5">
            <h3 className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-[#A1A1AA]">
              <Sliders className="w-3.5 h-3.5 text-[#A855F7]" />
              Graphics &amp; Animation
            </h3>

            <div className="grid grid-cols-4 gap-1.5">
              {GRAPHICS_TIERS.map((tier) => (
                <button
                  key={tier.id}
                  type="button"
                  onClick={() => onUpdateSettings({ graphicsTier: tier.id })}
                  className={`h-8 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                    settings.graphicsTier === tier.id
                      ? 'border-[#A855F7]/60 bg-[#A855F7]/20 text-[#F4F4F6]'
                      : 'border-white/[0.08] bg-[#0B0C0E] text-[#A1A1AA] hover:text-[#F4F4F6]'
                  }`}
                >
                  {tier.label}
                </button>
              ))}
            </div>

            <div>
              <div className="flex items-center justify-between text-xs text-[#A1A1AA]">
                <span>Audio FFT Reactivity</span>
                <span className="font-mono text-[#C084FC] tabular-nums">
                  {settings.fftSensitivity.toFixed(2)}x
                </span>
              </div>
              <input
                type="range"
                min={0.5}
                max={2.0}
                step={0.05}
                value={settings.fftSensitivity}
                onChange={(e) =>
                  onUpdateSettings({ fftSensitivity: parseFloat(e.target.value) })
                }
                className="cyber-slider mt-2 w-full"
              />
            </div>

            <div className="space-y-2">
              {(
                [
                  { key: 'bloomEnabled', label: 'Hologram Bloom (GPU)', icon: Sparkles },
                  { key: 'motionBlurEnabled', label: 'Camera Motion Blur', icon: Wind },
                  { key: 'idleOrbit', label: 'Idle Camera Orbit', icon: RotateCcw },
                  { key: 'reducedMotion', label: 'Reduced Motion', icon: Eye },
                  { key: 'skipIntroOnLaunch', label: 'Skip Intro on Launch', icon: Play },
                ] as const
              ).map(({ key, label }) => (
                <label
                  key={key}
                  className="flex cursor-pointer items-center justify-between rounded-xl border border-white/[0.08] bg-[#0B0C0E] px-3.5 py-2.5 text-xs text-[#E4E4E7]"
                >
                  <span>{label}</span>
                  <input
                    type="checkbox"
                    checked={Boolean(settings[key])}
                    onChange={(e) => onUpdateSettings({ [key]: e.target.checked })}
                    className="h-4 w-4 accent-[#A855F7]"
                  />
                </label>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onReplayIntro();
                }}
                className="flex-1 h-9 rounded-xl border border-white/[0.08] bg-white/[0.04] hover:border-[#A855F7]/50 text-xs font-medium text-[#F4F4F6] inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5 text-[#A855F7]" />
                Replay Intro
              </button>
              {onOpenSkillsPortal && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenSkillsPortal();
                  }}
                  className="h-9 px-3.5 rounded-xl border border-white/[0.08] bg-[#0B0C0E] hover:border-[#A855F7]/50 text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F6] transition-colors whitespace-nowrap"
                >
                  Web Skills
                </button>
              )}
            </div>
          </section>

          {/* 4. 3D Avatar Model */}
          <section className="tab-scroll-item space-y-3 border-t border-white/[0.08] pt-5">
            <h3 className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-[#A1A1AA]">
              <Upload className="w-3.5 h-3.5 text-[#A855F7]" />
              3D Avatar Rig
            </h3>

            <div className="text-xs text-[#A1A1AA] truncate">
              {customGlbName || defaultModelFilename || 'aeon-avatar.glb'}
            </div>

            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".glb,.gltf,.bin,.png,.jpg,.jpeg,.webp"
                className="hidden"
                onChange={(e) => {
                  const files = e.target.files;
                  if (files && files.length > 0) onUploadGlb(files);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                disabled={isAutoRiggingGlb}
                onClick={() => fileInputRef.current?.click()}
                className="flex-1 h-9 rounded-xl border border-white/[0.08] bg-white/[0.04] hover:border-[#A855F7]/50 text-xs font-medium text-[#F4F4F6] inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60"
              >
                {isAutoRiggingGlb ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 text-[#D946EF] animate-spin" />
                    Auto-Rigging 52 ARKit…
                  </>
                ) : (
                  <>
                    <Upload className="w-3.5 h-3.5 text-[#A855F7]" />
                    Load .GLB / .GLTF
                  </>
                )}
              </button>
              {customGlbName && (
                <button
                  type="button"
                  onClick={onResetGlb}
                  className="h-9 px-3 rounded-xl border border-white/[0.08] bg-[#0B0C0E] text-xs text-[#A1A1AA] hover:text-[#F4F4F6] transition-colors"
                >
                  Reset
                </button>
              )}
            </div>

            {canDownloadRiggedGlb && onDownloadRiggedGlb && (
              <button
                type="button"
                onClick={onDownloadRiggedGlb}
                className="w-full h-9 rounded-xl border border-[#A855F7]/45 bg-gradient-to-r from-[#A855F7]/20 to-[#D946EF]/15 hover:from-[#A855F7]/30 hover:to-[#D946EF]/25 text-xs font-medium text-[#F4F4F6] inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <Download className="w-3.5 h-3.5 text-[#E879F9]" />
                Download Rigged GLB (52 ARKit)
              </button>
            )}

            {onLoadGlbUrl && (
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Link2 className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#71717A]" />
                  <input
                    type="url"
                    name="aeon_glb_model_url"
                    autoComplete="off"
                    spellCheck={false}
                    value={glbUrlDraft}
                    onChange={(e) => setGlbUrlDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && glbUrlDraft.trim()) {
                        onLoadGlbUrl(glbUrlDraft.trim());
                      }
                    }}
                    placeholder="/models/aeon-avatar.glb"
                    className="w-full h-9 rounded-xl border border-white/[0.08] bg-[#0B0C0E] pl-8 pr-3 text-xs text-[#F4F4F6] placeholder-[#71717A] outline-none focus:border-[#A855F7]/60"
                  />
                </div>
                <button
                  type="button"
                  disabled={!glbUrlDraft.trim()}
                  onClick={() => {
                    if (glbUrlDraft.trim()) onLoadGlbUrl(glbUrlDraft.trim());
                  }}
                  className="h-9 px-3.5 rounded-xl bg-[#A855F7]/20 hover:bg-[#A855F7]/30 border border-[#A855F7]/45 text-xs font-medium text-[#F4F4F6] transition-colors disabled:opacity-40 whitespace-nowrap"
                >
                  Load
                </button>
              </div>
            )}

            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-white/[0.08] bg-[#0B0C0E] px-3.5 py-2.5 text-xs text-[#E4E4E7]">
              <span>
                Sync Mouth to Voice
                {avatarMorphInfo && avatarMorphInfo.boundMouthMorphCount > 0
                  ? ` (${avatarMorphInfo.boundMouthMorphCount})`
                  : ''}
              </span>
              <input
                type="checkbox"
                checked={settings.syncMouthToVoice}
                onChange={(e) => onUpdateSettings({ syncMouthToVoice: e.target.checked })}
                className="h-4 w-4 accent-[#A855F7]"
              />
            </label>

            {onToggleFacialDebugHud && (
              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#A855F7]/25 bg-[#0B0C0E] px-3.5 py-2.5 text-xs text-[#E4E4E7]">
                <span className="inline-flex items-center gap-2">
                  <Sparkles className="w-3.5 h-3.5 text-[#D946EF]" />
                  Avatar Facial Debug HUD
                </span>
                <input
                  type="checkbox"
                  checked={facialDebugHudOpen}
                  onChange={(e) => onToggleFacialDebugHud(e.target.checked)}
                  className="h-4 w-4 accent-[#A855F7]"
                />
              </label>
            )}

            {glbError && (
              <div className="rounded-lg border border-[#F43F5E]/40 bg-[#F43F5E]/10 px-3 py-2 text-xs text-[#FDA4AF]">
                {glbError}
              </div>
            )}
          </section>

          {/* 5. Ambient Soundscape */}
          <section className="tab-scroll-item space-y-3 border-t border-white/[0.08] pt-5 pb-4">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-[#A1A1AA]">
                <Music className="w-3.5 h-3.5 text-[#A855F7]" />
                Ambient Soundscape
              </h3>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onToggleAmbientPlay}
                  className="h-7 px-2.5 rounded-lg border border-white/[0.08] bg-white/[0.04] text-xs text-[#F4F4F6] inline-flex items-center gap-1"
                >
                  {settings.musicEnabled ? (
                    <Pause className="w-3 h-3 text-[#A855F7]" />
                  ) : (
                    <Play className="w-3 h-3 text-[#A855F7]" />
                  )}
                  {settings.musicEnabled ? 'Pause' : 'Play'}
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ musicMuted: !settings.musicMuted })}
                  aria-label={settings.musicMuted ? 'Unmute ambient audio' : 'Mute ambient audio'}
                  className="h-7 w-7 rounded-lg border border-white/[0.08] bg-white/[0.04] text-[#A1A1AA] hover:text-[#F4F4F6] flex items-center justify-center"
                >
                  {settings.musicMuted ? (
                    <VolumeX className="w-3.5 h-3.5" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>

            {autoplayBlocked && (
              <button
                type="button"
                onClick={onUnlockAudio}
                className="w-full h-8 rounded-lg bg-[#A855F7]/20 border border-[#A855F7]/45 text-xs font-medium text-[#F4F4F6]"
              >
                Unlock Audio Playback
              </button>
            )}

            <div className="grid grid-cols-2 gap-1.5">
              {AMBIENT_TRACKS.map((track) => {
                const selected = settings.ambientTrack === track.id;
                return (
                  <button
                    key={track.id}
                    type="button"
                    onClick={() => onSelectAmbientTrack(track.id)}
                    className={`px-3 py-2 rounded-lg border text-left text-xs font-medium transition-colors truncate ${
                      selected
                        ? 'border-[#A855F7]/60 bg-[#A855F7]/20 text-[#F4F4F6]'
                        : 'border-white/[0.08] bg-[#0B0C0E] text-[#A1A1AA] hover:text-[#F4F4F6]'
                    }`}
                  >
                    {track.name}
                  </button>
                );
              })}
            </div>

            <div>
              <div className="flex items-center justify-between text-xs text-[#A1A1AA]">
                <span>Ambient Volume</span>
                <span className="font-mono text-[#C084FC] tabular-nums">
                  {Math.round(settings.musicVolume * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={settings.musicVolume}
                onChange={(e) => onUpdateSettings({ musicVolume: parseFloat(e.target.value) })}
                className="cyber-slider mt-2 w-full"
              />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
