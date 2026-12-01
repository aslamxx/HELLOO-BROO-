import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Volume2,
  Mic,
  Music,
  Play,
  Upload,
  RotateCcw,
  Sparkles,
  Sliders,
  User,
  Eye,
} from 'lucide-react';
import type { AmbientTrackId, EonSettings, EonVoiceName, GraphicsTier } from '../types/eon';
import { AMBIENT_TRACKS } from '../services/audio/ambientMusicController';

interface SettingsModalProps {
  open: boolean;
  settings: EonSettings;
  customGlbName: string | null;
  glbError: string | null;
  isTestingVoice: boolean;
  onClose: () => void;
  onUpdateSettings: (patch: Partial<EonSettings>) => void;
  onTestVoice: (voiceName: EonVoiceName) => void;
  onReplayIntro: () => void;
  onUploadGlb: (file: File) => void;
  onResetGlb: () => void;
}

const VOICE_OPTIONS: Array<{ id: EonVoiceName; label: string; character: string }> = [
  { id: 'Kore', label: 'Kore (EON Signature)', character: 'Feminine · Deep, warm & calm' },
  { id: 'Zephyr', label: 'Zephyr', character: 'Feminine · Crisp & luminous' },
  { id: 'Puck', label: 'Puck', character: 'Neutral · Agile & bright' },
  { id: 'Charon', label: 'Charon', character: 'Deep · Grounded & resonant' },
  { id: 'Fenrir', label: 'Fenrir', character: 'Bold · Rich cinematic cadence' },
];

const GRAPHICS_TIERS: Array<{ id: GraphicsTier; label: string }> = [
  { id: 'auto', label: 'Auto' },
  { id: 'high', label: 'High (12k)' },
  { id: 'balanced', label: 'Balanced (8k)' },
  { id: 'low', label: 'Low (4k)' },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  settings,
  customGlbName,
  glbError,
  isTestingVoice,
  onClose,
  onUpdateSettings,
  onTestVoice,
  onReplayIntro,
  onUploadGlb,
  onResetGlb,
}) => {
  const [micDevices, setMicDevices] = useState<MediaDeviceInfo[]>([]);
  const [handleDraft, setHandleDraft] = useState(settings.userHandle);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setHandleDraft(settings.userHandle);
  }, [settings.userHandle, open]);

  useEffect(() => {
    if (!open || !navigator.mediaDevices?.enumerateDevices) return;
    navigator.mediaDevices
      .enumerateDevices()
      .then((devices) => {
        setMicDevices(devices.filter((d) => d.kind === 'audioinput'));
      })
      .catch(() => {
        setMicDevices([]);
      });
  }, [open]);

  if (!open) return null;

  const commitHandle = () => {
    const cleaned = handleDraft.trim().slice(0, 24) || 'Explorer';
    setHandleDraft(cleaned);
    onUpdateSettings({ userHandle: cleaned });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#05060B]/82 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="HELLO EON Settings"
    >
      <div className="flex max-h-[88dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#22D3EE]/30 bg-[#0C0E18] text-[#F2F5FA] shadow-[0_24px_80px_rgba(0,0,0,0.75)]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div>
            <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#22D3EE]">
              HELLO EON · Configuration
            </div>
            <h2 className="mt-0.5 text-base font-semibold tracking-wide">
              Voice, Avatar & Spatial Engine
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="rounded-lg border border-white/12 p-1.5 text-[#8E9BB2] transition hover:border-[#22D3EE]/40 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="custom-scroll flex-1 space-y-6 overflow-y-auto px-5 py-5">
          {/* 1. EON Voice & Acoustics */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-xs font-mono uppercase tracking-[0.16em] text-[#22D3EE]">
                <Volume2 className="h-3.5 w-3.5" />
                EON Voice Profile
              </h3>
              <button
                type="button"
                disabled={isTestingVoice}
                onClick={() => onTestVoice(settings.voiceName)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#22D3EE]/45 bg-[#22D3EE]/12 px-3 py-1 text-xs font-medium text-[#22D3EE] transition hover:bg-[#22D3EE]/22 disabled:opacity-50"
              >
                <Sparkles className="h-3 w-3" />
                {isTestingVoice ? 'Synthesizing...' : 'Test EON Voice'}
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {VOICE_OPTIONS.map((v) => {
                const selected = settings.voiceName === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => onUpdateSettings({ voiceName: v.id })}
                    className={`rounded-xl border px-3 py-2.5 text-left transition ${
                      selected
                        ? 'border-[#22D3EE] bg-[#22D3EE]/12 text-white'
                        : 'border-white/10 bg-[#141827]/75 text-[#C2CCE0] hover:border-white/25'
                    }`}
                  >
                    <div className="text-xs font-semibold">{v.label}</div>
                    <div className="mt-0.5 text-[11px] text-[#8E9BB2]">{v.character}</div>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 gap-4 pt-1 sm:grid-cols-2">
              <div>
                <div className="flex items-center justify-between text-xs text-[#C2CCE0]">
                  <span>Voice Output Volume</span>
                  <span className="font-mono text-[#22D3EE] tabular-nums">
                    {Math.round(settings.voiceVolume * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={settings.voiceVolume}
                  onChange={(e) =>
                    onUpdateSettings({ voiceVolume: parseFloat(e.target.value) })
                  }
                  className="cyber-slider mt-2 w-full"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs text-[#C2CCE0]">
                  <span>Audio FFT Reactivity</span>
                  <span className="font-mono text-[#22D3EE] tabular-nums">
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
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-xs text-[#C2CCE0]">
                <Mic className="h-3.5 w-3.5 text-[#8B5CF6]" />
                Microphone Input Device
              </label>
              <select
                value={settings.micDeviceId}
                onChange={(e) => onUpdateSettings({ micDeviceId: e.target.value })}
                className="mt-1.5 w-full rounded-lg border border-white/12 bg-[#141827] px-3 py-2 text-xs text-[#F2F5FA] outline-none focus:border-[#22D3EE]"
              >
                <option value="">System Default Microphone</option>
                {micDevices.map((dev, idx) => (
                  <option key={dev.deviceId || idx} value={dev.deviceId}>
                    {dev.label || `Microphone ${idx + 1}`}
                  </option>
                ))}
              </select>
            </div>
          </section>

          {/* 1B. Environment Ambient Music Engine */}
          <section className="space-y-3 border-t border-white/10 pt-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-xs font-mono uppercase tracking-[0.16em] text-[#22D3EE]">
                <Music className="h-3.5 w-3.5" />
                Ambient Soundscape Engine
              </h3>
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#C2CCE0]">
                <input
                  type="checkbox"
                  checked={settings.musicEnabled}
                  onChange={(e) => onUpdateSettings({ musicEnabled: e.target.checked })}
                  className="h-3.5 w-3.5 accent-[#22D3EE]"
                />
                Enabled
              </label>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {AMBIENT_TRACKS.map((track) => {
                const selected = settings.ambientTrack === track.id;
                return (
                  <button
                    key={track.id}
                    type="button"
                    onClick={() =>
                      onUpdateSettings({
                        ambientTrack: track.id as AmbientTrackId,
                        musicEnabled: true,
                      })
                    }
                    className={`rounded-xl border px-3 py-2 text-left transition ${
                      selected
                        ? 'border-[#22D3EE] bg-[#22D3EE]/12 text-white'
                        : 'border-white/10 bg-[#141827]/75 text-[#C2CCE0] hover:border-white/25'
                    }`}
                  >
                    <div className="text-xs font-semibold">{track.name}</div>
                    <div className="mt-0.5 text-[11px] text-[#8E9BB2]">{track.subtitle}</div>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 gap-4 pt-1 sm:grid-cols-2">
              <div>
                <div className="flex items-center justify-between text-xs text-[#C2CCE0]">
                  <span>Ambient Music Volume</span>
                  <span className="font-mono text-[#22D3EE] tabular-nums">
                    {Math.round(settings.musicVolume * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={settings.musicVolume}
                  onChange={(e) =>
                    onUpdateSettings({ musicVolume: parseFloat(e.target.value) })
                  }
                  className="cyber-slider mt-2 w-full"
                />
              </div>

              <div className="space-y-1.5">
                <div className="text-xs text-[#C2CCE0]">Behavior During EON Speech</div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ musicDuckMode: 'duck' })}
                    className={`rounded-lg border py-1.5 text-xs font-medium transition ${
                      settings.musicDuckMode === 'duck'
                        ? 'border-[#22D3EE] bg-[#22D3EE]/15 text-[#22D3EE]'
                        : 'border-white/10 bg-[#141827] text-[#C2CCE0]'
                    }`}
                  >
                    Duck Low
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ musicDuckMode: 'pause' })}
                    className={`rounded-lg border py-1.5 text-xs font-medium transition ${
                      settings.musicDuckMode === 'pause'
                        ? 'border-[#8B5CF6] bg-[#8B5CF6]/20 text-[#DDD6FE]'
                        : 'border-white/10 bg-[#141827] text-[#C2CCE0]'
                    }`}
                  >
                    Silence
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* 2. EON Holographic Avatar (.GLB / .GLTF Override) */}
          <section className="space-y-3 border-t border-white/10 pt-5">
            <h3 className="flex items-center gap-2 text-xs font-mono uppercase tracking-[0.16em] text-[#8B5CF6]">
              <Upload className="h-3.5 w-3.5" />
              EON Synthetic Avatar Mesh
            </h3>
            <p className="text-xs leading-relaxed text-[#8E9BB2]">
              Active model:{' '}
              <span className="font-medium text-[#F2F5FA]">
                {customGlbName || 'EON Sculpted Procedural Hologram (Built-in)'}
              </span>
              . You can optionally load a custom rigged <code className="text-[#22D3EE]">.glb</code> or{' '}
              <code className="text-[#22D3EE]">.gltf</code> humanoid with ARKit/viseme morph targets.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".glb,.gltf"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onUploadGlb(file);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#8B5CF6]/50 bg-[#8B5CF6]/15 px-3 py-1.5 text-xs font-medium text-[#DDD6FE] transition hover:bg-[#8B5CF6]/25"
              >
                <Upload className="h-3.5 w-3.5" />
                Load Custom .GLB / .GLTF
              </button>
              {customGlbName && (
                <button
                  type="button"
                  onClick={onResetGlb}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#141827] px-3 py-1.5 text-xs font-medium text-[#C2CCE0] transition hover:border-white/30 hover:text-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Restore EON Default
                </button>
              )}
            </div>
            {glbError && (
              <div className="rounded-lg border border-[#E040A0]/40 bg-[#E040A0]/10 px-3 py-2 text-xs text-[#F9A8D4]">
                {glbError}
              </div>
            )}
          </section>

          {/* 3. Graphics, Selective Bloom & Accessibility */}
          <section className="space-y-3 border-t border-white/10 pt-5">
            <h3 className="flex items-center gap-2 text-xs font-mono uppercase tracking-[0.16em] text-[#22D3EE]">
              <Sliders className="h-3.5 w-3.5" />
              Graphics & Accessibility
            </h3>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {GRAPHICS_TIERS.map((tier) => (
                <button
                  key={tier.id}
                  type="button"
                  onClick={() => onUpdateSettings({ graphicsTier: tier.id })}
                  className={`rounded-lg border px-2.5 py-2 text-xs font-medium transition ${
                    settings.graphicsTier === tier.id
                      ? 'border-[#22D3EE] bg-[#22D3EE]/15 text-[#22D3EE]'
                      : 'border-white/10 bg-[#141827] text-[#C2CCE0] hover:border-white/25'
                  }`}
                >
                  {tier.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-[#141827]/70 px-3.5 py-2.5">
                <span className="text-xs text-[#E2E8F0]">Selective Hologram Bloom (GPU)</span>
                <input
                  type="checkbox"
                  checked={settings.bloomEnabled}
                  onChange={(e) => onUpdateSettings({ bloomEnabled: e.target.checked })}
                  className="h-4 w-4 accent-[#22D3EE]"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-[#141827]/70 px-3.5 py-2.5">
                <span className="text-xs text-[#E2E8F0]">Camera Motion Blur (GPU)</span>
                <input
                  type="checkbox"
                  checked={settings.motionBlurEnabled}
                  onChange={(e) => onUpdateSettings({ motionBlurEnabled: e.target.checked })}
                  className="h-4 w-4 accent-[#22D3EE]"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-[#141827]/70 px-3.5 py-2.5">
                <span className="flex items-center gap-1.5 text-xs text-[#E2E8F0]">
                  <Eye className="h-3.5 w-3.5 text-[#8E9BB2]" />
                  Reduced Motion
                </span>
                <input
                  type="checkbox"
                  checked={settings.reducedMotion}
                  onChange={(e) => onUpdateSettings({ reducedMotion: e.target.checked })}
                  className="h-4 w-4 accent-[#22D3EE]"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-[#141827]/70 px-3.5 py-2.5">
                <span className="text-xs text-[#E2E8F0]">Cinematic Idle Camera Orbit</span>
                <input
                  type="checkbox"
                  checked={settings.idleOrbit}
                  onChange={(e) => onUpdateSettings({ idleOrbit: e.target.checked })}
                  className="h-4 w-4 accent-[#22D3EE]"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-[#141827]/70 px-3.5 py-2.5">
                <span className="text-xs text-[#E2E8F0]">Skip Awakening Intro on Launch</span>
                <input
                  type="checkbox"
                  checked={settings.skipIntroOnLaunch}
                  onChange={(e) =>
                    onUpdateSettings({ skipIntroOnLaunch: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#22D3EE]"
                />
              </label>
            </div>

            <div className="pt-1">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onReplayIntro();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#22D3EE]/40 bg-[#22D3EE]/12 px-3.5 py-2 text-xs font-medium text-[#22D3EE] transition hover:bg-[#22D3EE]/22"
              >
                <Play className="h-3.5 w-3.5" />
                Replay 7s EON Awakening Intro
              </button>
            </div>
          </section>

          {/* 4. Collaborative Room Identity */}
          <section className="space-y-2.5 border-t border-white/10 pt-5">
            <h3 className="flex items-center gap-2 text-xs font-mono uppercase tracking-[0.16em] text-[#E040A0]">
              <User className="h-3.5 w-3.5" />
              Collaborative Space Handle
            </h3>
            <div className="flex gap-2">
              <input
                type="text"
                value={handleDraft}
                maxLength={24}
                onChange={(e) => setHandleDraft(e.target.value)}
                onBlur={commitHandle}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitHandle();
                }}
                placeholder="Explorer"
                className="flex-1 rounded-lg border border-white/12 bg-[#141827] px-3 py-2 text-xs text-white outline-none focus:border-[#22D3EE]"
              />
              <button
                type="button"
                onClick={commitHandle}
                className="rounded-lg border border-[#22D3EE]/40 bg-[#22D3EE]/12 px-3.5 py-2 text-xs font-medium text-[#22D3EE] transition hover:bg-[#22D3EE]/22"
              >
                Save Handle
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
