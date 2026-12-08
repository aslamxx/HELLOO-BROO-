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
  Bell,
  Smartphone,
  Database,
  Ear,
} from 'lucide-react';
import type {
  AmbientTrackId,
  AvatarMorphSyncInfo,
  ConversationToneMode,
  EonSettings,
  EonVoiceName,
  GraphicsTier,
  WelcomeGreetingStyle,
} from '../types/eon';
import {
  WELCOME_GREETING_PRESETS,
  resolveWelcomeGreetingMessage,
} from '../utils/welcomeGreetings';
import { AMBIENT_TRACKS } from '../services/audio/ambientMusicController';
import {
  getNotificationPermission,
  isWakeLockSupported,
  requestNotificationPermission,
} from '../services/deviceBridge';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsModalProps {
  open: boolean;
  settings: EonSettings;
  customGlbName: string | null;
  defaultModelFilename: string | null;
  glbError: string | null;
  avatarMorphInfo: AvatarMorphSyncInfo | null;
  isTestingVoice: boolean;
  onClose: () => void;
  onUpdateSettings: (patch: Partial<EonSettings>) => void;
  onTestVoice: (voiceName: EonVoiceName, greetingStyle?: WelcomeGreetingStyle) => void;
  onReplayIntro: () => void;
  onUploadGlb: (files: FileList | File[]) => void;
  onResetGlb: () => void;
  onOpenDataHistory?: () => void;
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

const TONE_OPTIONS: Array<{ id: ConversationToneMode; label: string; desc: string }> = [
  { id: 'adaptive', label: 'Auto Situational', desc: 'Funny, Gen-Z, or serious based on context' },
  { id: 'funny', label: 'Funny & Witty', desc: 'Playful banter & sharp comedic timing' },
  { id: 'genz', label: 'Gen-Z Vibe', desc: 'Chill modern energy, zero cringe' },
  { id: 'serious', label: 'Serious & Focused', desc: 'Direct, calm, executive precision' },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  settings,
  customGlbName,
  defaultModelFilename,
  glbError,
  avatarMorphInfo,
  isTestingVoice,
  onClose,
  onUpdateSettings,
  onTestVoice,
  onReplayIntro,
  onUploadGlb,
  onResetGlb,
  onOpenDataHistory,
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#060609]/84 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="EON Settings"
    >
      <div className="flex max-h-[88dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl uai-panel-strong text-[#F5F3FF]">
        {/* Header */}
        <div
          className="flex items-center justify-between border-b border-[rgba(217,70,239,0.2)] px-5 py-4"
          style={{
            background:
              'radial-gradient(52% 130% at 0% 0%, rgba(76, 29, 149, 0.34) 0%, rgba(17, 17, 24, 0) 72%)',
          }}
        >
          <div>
            <div className="text-[10px] font-mono uppercase tracking-[0.22em] text-[#E879F9]">
              Preferences
            </div>
            <h2 className="mt-0.5 font-display text-base font-semibold tracking-wide text-[#F5F3FF]">
              Voice, Avatar &amp; Spatial Engine
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="rounded-lg border border-[rgba(217,70,239,0.24)] bg-[#060609]/80 p-1.5 text-[#B8B0CE] transition hover:border-[#E879F9] hover:text-[#E879F9]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="custom-scroll flex-1 space-y-6 overflow-y-auto px-5 py-5">
          {/* 1. EON Voice & Acoustics */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-xs font-mono uppercase tracking-[0.16em] text-[#E879F9]">
                <Volume2 className="h-3.5 w-3.5" />
                Voice Profile
              </h3>
              <button
                type="button"
                disabled={isTestingVoice}
                onClick={() => onTestVoice(settings.voiceName)}
                className="inline-flex items-center gap-1.5 rounded-lg uai-btn-primary px-3 py-1 text-xs font-semibold disabled:opacity-50"
              >
                <Sparkles className="h-3 w-3" />
                {isTestingVoice ? 'Synthesizing...' : 'Test Voice'}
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
                        ? 'border-[#E879F9] bg-[#241338] text-white'
                        : 'border-white/10 bg-[#0B0B11] text-[#E4DFF2] hover:border-[#E879F9]/50'
                    }`}
                  >
                    <div className="text-xs font-semibold">{v.label}</div>
                    <div className="mt-0.5 text-[11px] text-[#C7C3D8]">{v.character}</div>
                  </button>
                );
              })}
            </div>

            {/* Welcome Back Greeting Voice Message Style */}
            <div className="space-y-2.5 pt-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#E4DFF2]">
                  Welcome Back Greeting Style
                </span>
                <button
                  type="button"
                  disabled={isTestingVoice}
                  onClick={() =>
                    onTestVoice(
                      settings.voiceName,
                      settings.welcomeGreetingStyle || 'classic'
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[rgba(217,70,239,0.38)] bg-[#A855F7]/18 px-2.5 py-1 text-[11px] font-medium text-[#F5F3FF] transition hover:border-[#E879F9] hover:bg-[#D946EF]/25 disabled:opacity-50"
                >
                  <Play className="h-3 w-3 text-[#E879F9]" />
                  {isTestingVoice ? 'Playing...' : 'Preview Greeting'}
                </button>
              </div>
              <div className="rounded-xl border border-white/10 bg-[#08080F] px-3 py-2 text-[11px] italic text-[#D8D0EB]">
                &ldquo;
                {resolveWelcomeGreetingMessage(
                  settings.welcomeGreetingStyle,
                  settings.userHandle
                )}
                &rdquo;
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {WELCOME_GREETING_PRESETS.map((preset) => {
                  const selected =
                    (settings.welcomeGreetingStyle || 'classic') === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() =>
                        onUpdateSettings({ welcomeGreetingStyle: preset.id })
                      }
                      className={`rounded-xl border px-3 py-2 text-left transition ${
                        selected
                          ? 'border-[#E879F9] bg-[#241338] text-white'
                          : 'border-white/10 bg-[#0B0B11] text-[#E4DFF2] hover:border-[#E879F9]/50'
                      }`}
                    >
                      <div className="text-xs font-semibold">{preset.label}</div>
                      <div className="mt-0.5 text-[11px] text-[#C7C3D8]">
                        {preset.description}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 pt-1 sm:grid-cols-2">
              <div>
                <div className="flex items-center justify-between text-xs text-[#C7C3D8]">
                  <span>Voice Output Volume</span>
                  <span className="font-mono text-[#E879F9] tabular-nums">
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
                <div className="flex items-center justify-between text-xs text-[#C7C3D8]">
                  <span>Audio FFT Reactivity</span>
                  <span className="font-mono text-[#E879F9] tabular-nums">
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
              <label className="flex items-center gap-1.5 text-xs text-[#C7C3D8]">
                <Mic className="h-3.5 w-3.5 text-[#A855F7]" />
                Microphone Input Device
              </label>
              <select
                value={settings.micDeviceId}
                onChange={(e) => onUpdateSettings({ micDeviceId: e.target.value })}
                className="mt-1.5 w-full rounded-lg border border-[rgba(217,70,239,0.22)] bg-[#060609] px-3 py-2 text-xs text-[#F5F3FF] outline-none focus:border-[#E879F9]"
              >
                <option value="">System Default Microphone</option>
                {micDevices.map((dev, idx) => (
                  <option key={dev.deviceId || idx} value={dev.deviceId}>
                    {dev.label || `Microphone ${idx + 1}`}
                  </option>
                ))}
              </select>
            </div>

            {/* Always-On Hearing ("AEON" Wake Word) */}
            <div className="rounded-xl bg-[radial-gradient(ellipse_at_0%_50%,rgba(34,211,238,0.14)_0%,rgba(11,11,17,0.85)_72%)] px-3.5 py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#F5F3FF]">
                  <Ear className="h-3.5 w-3.5 text-[#67E8F9]" />
                  <span>Always-On Hearing (&ldquo;AEON&rdquo; Wake Word)</span>
                </div>
                <p className="mt-0.5 text-[11px] text-[#C7C3D8]">
                  Stays ready in standby and speaks back as soon as you say &ldquo;AEON&rdquo;.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.alwaysOnHearing}
                onClick={() => onUpdateSettings({ alwaysOnHearing: !settings.alwaysOnHearing })}
                className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                  settings.alwaysOnHearing ? 'bg-[#22D3EE]' : 'bg-white/15'
                }`}
              >
                <span
                  className={`block h-5 w-5 rounded-full bg-white shadow transition-transform ${
                    settings.alwaysOnHearing ? 'translate-x-[22px]' : 'translate-x-0.5'
                  }`}
                />
              </button>
            </div>

            {/* Situational Personality & Tone */}
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between text-xs text-[#C7C3D8]">
                <span>Conversation Personality</span>
                <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#67E8F9]">
                  Zero-Hallucination Active
                </span>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {TONE_OPTIONS.map((t) => {
                  const selected = (settings.conversationTone || 'adaptive') === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onUpdateSettings({ conversationTone: t.id })}
                      className={`rounded-xl px-3 py-2 text-left transition ${
                        selected
                          ? 'uai-watercolor-tab-active text-white'
                          : 'bg-[#0B0B11]/85 text-[#E4DFF2] hover:bg-[#191229]'
                      }`}
                    >
                      <div className="text-xs font-semibold">{t.label}</div>
                      <div className="mt-0.5 text-[11px] text-[#C7C3D8]">{t.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* 1B. Environment Ambient Music Engine */}
          <section className="space-y-3 border-t border-[rgba(217,70,239,0.18)] pt-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-xs font-mono uppercase tracking-[0.16em] text-[#E879F9]">
                <Music className="h-3.5 w-3.5" />
                Ambient Soundscape
              </h3>
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#E4DFF2]">
                <input
                  type="checkbox"
                  checked={settings.musicEnabled}
                  onChange={(e) => onUpdateSettings({ musicEnabled: e.target.checked })}
                  className="h-3.5 w-3.5 accent-[#D946EF]"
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
                        ? 'border-[#E879F9] bg-[#241338] text-white'
                        : 'border-white/10 bg-[#0B0B11] text-[#E4DFF2] hover:border-[#E879F9]/50'
                    }`}
                  >
                    <div className="text-xs font-semibold">{track.name}</div>
                    <div className="mt-0.5 text-[11px] text-[#C7C3D8]">{track.subtitle}</div>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 gap-4 pt-1 sm:grid-cols-2">
              <div>
                <div className="flex items-center justify-between text-xs text-[#C7C3D8]">
                  <span>Ambient Music Volume</span>
                  <span className="font-mono text-[#E879F9] tabular-nums">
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
                <div className="text-xs text-[#C7C3D8]">Behavior During EON Speech</div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ musicDuckMode: 'duck' })}
                    className={`rounded-lg border py-1.5 text-xs font-medium transition ${
                      settings.musicDuckMode === 'duck'
                        ? 'border-[#E879F9] bg-[#D946EF]/20 text-[#F5F3FF]'
                        : 'border-white/10 bg-[#0B0B11] text-[#C7C3D8] hover:border-[#E879F9]/50'
                    }`}
                  >
                    Duck Low
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ musicDuckMode: 'pause' })}
                    className={`rounded-lg border py-1.5 text-xs font-medium transition ${
                      settings.musicDuckMode === 'pause'
                        ? 'border-[#E879F9] bg-[#A855F7]/25 text-[#F5F3FF]'
                        : 'border-white/10 bg-[#0B0B11] text-[#C7C3D8] hover:border-[#E879F9]/50'
                    }`}
                  >
                    Silence
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* 2. EON 3D Avatar (granado_espada_meriel_3d_model_extract .GLB / .GLTF) */}
          <section className="space-y-3 border-t border-[rgba(217,70,239,0.18)] pt-5">
            <h3 className="flex items-center gap-2 text-xs font-mono uppercase tracking-[0.16em] text-[#E879F9]">
              <Upload className="h-3.5 w-3.5" />
              3D Avatar Model
            </h3>
            <p className="text-xs leading-relaxed text-[#C7C3D8]">
              Active model:{' '}
              <span className="font-medium text-[#F5F3FF]">
                {customGlbName ||
                  (defaultModelFilename
                    ? `${defaultModelFilename} (Public Models)`
                    : 'Holographic Pedestal Core — Ready for granado_espada_meriel_3d_model_extract')}
              </span>
              . Place{' '}
              <code className="text-[#E879F9]">granado_espada_meriel_3d_model_extract.glb</code> or{' '}
              <code className="text-[#E879F9]">.gltf</code> in{' '}
              <code className="text-[#E879F9]">/public/models/</code>, or upload the model asset
              below (select multiple files if loading a <code className="text-[#E879F9]">.gltf</code>{' '}
              with external <code className="text-[#E879F9]">.bin</code> &amp; textures).
            </p>
            <div className="flex flex-wrap items-center gap-2">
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
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[rgba(217,70,239,0.38)] bg-[#A855F7]/18 px-3 py-1.5 text-xs font-medium text-[#F5F3FF] transition hover:border-[#E879F9] hover:bg-[#D946EF]/25"
              >
                <Upload className="h-3.5 w-3.5" />
                Load Meriel / .GLB / .GLTF Asset
              </button>
              {customGlbName && (
                <button
                  type="button"
                  onClick={onResetGlb}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#0B0B11] px-3 py-1.5 text-xs font-medium text-[#E4DFF2] transition hover:border-[#E879F9] hover:text-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Restore Default
                </button>
              )}
            </div>
            {/* Real-time Audio Amplitude Spectrum -> Morph Targets Toggle */}
            <div className="rounded-xl border border-white/10 bg-[#0B0B11] px-3.5 py-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#F5F3FF]">
                    Sync Mouth to Voice
                  </div>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-[#C7C3D8]">
                    Binds the avatar&apos;s internal mouth &amp; viseme morph targets to the real-time
                    audio amplitude spectrum from LiveVoiceClient.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.syncMouthToVoice}
                  aria-label="Sync Mouth to Voice"
                  onClick={() =>
                    onUpdateSettings({ syncMouthToVoice: !settings.syncMouthToVoice })
                  }
                  className={`relative mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors focus:outline-none focus:ring-2 focus:ring-[#E879F9]/60 ${
                    settings.syncMouthToVoice
                      ? 'border-[#E879F9] bg-[#D946EF]'
                      : 'border-white/20 bg-[#1B1826]'
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${
                      settings.syncMouthToVoice ? 'translate-x-4' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>
              {avatarMorphInfo && (
                <p className="mt-2 border-t border-white/8 pt-2 text-[11px] text-[#B8B0CE]">
                  {avatarMorphInfo.boundMouthMorphCount > 0
                    ? `Active rig: ${avatarMorphInfo.boundMouthMorphCount} mouth morph target${
                        avatarMorphInfo.boundMouthMorphCount === 1 ? '' : 's'
                      }${avatarMorphInfo.hasJawBone ? ' + jaw bone' : ''} ready for real-time voice sync.`
                    : avatarMorphInfo.hasJawBone
                      ? 'Active rig: articulated jaw bone bound to real-time voice spectrum.'
                      : 'Current .glb has no mouth morph targets or jaw bone — upload a blendshape-rigged .glb (ARKit, VRM, or Ready Player Me) to animate mouth morphs.'}
                </p>
              )}
            </div>

            {glbError && (
              <div className="rounded-lg border border-[#F43F5E]/40 bg-[#F43F5E]/10 px-3 py-2 text-xs text-[#FDA4AF]">
                {glbError}
              </div>
            )}
          </section>

          {/* 3. Graphics, Selective Bloom & Accessibility */}
          <section className="space-y-3 border-t border-[rgba(217,70,239,0.18)] pt-5">
            <h3 className="flex items-center gap-2 text-xs font-mono uppercase tracking-[0.16em] text-[#E879F9]">
              <Sliders className="h-3.5 w-3.5" />
              Graphics &amp; Accessibility
            </h3>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {GRAPHICS_TIERS.map((tier) => (
                <button
                  key={tier.id}
                  type="button"
                  onClick={() => onUpdateSettings({ graphicsTier: tier.id })}
                  className={`rounded-lg border px-2.5 py-2 text-xs font-medium transition ${
                    settings.graphicsTier === tier.id
                      ? 'border-[#E879F9] bg-[#241338] text-[#F5F3FF]'
                      : 'border-white/10 bg-[#0B0B11] text-[#C7C3D8] hover:border-[#E879F9]/50'
                  }`}
                >
                  {tier.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-[#0B0B11] px-3.5 py-2.5">
                <span className="text-xs text-[#E4DFF2]">Selective Hologram Bloom (GPU)</span>
                <input
                  type="checkbox"
                  checked={settings.bloomEnabled}
                  onChange={(e) => onUpdateSettings({ bloomEnabled: e.target.checked })}
                  className="h-4 w-4 accent-[#D946EF]"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-[#0B0B11] px-3.5 py-2.5">
                <span className="text-xs text-[#E4DFF2]">Camera Motion Blur (GPU)</span>
                <input
                  type="checkbox"
                  checked={settings.motionBlurEnabled}
                  onChange={(e) => onUpdateSettings({ motionBlurEnabled: e.target.checked })}
                  className="h-4 w-4 accent-[#D946EF]"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-[#0B0B11] px-3.5 py-2.5">
                <span className="flex items-center gap-1.5 text-xs text-[#E4DFF2]">
                  <Eye className="h-3.5 w-3.5 text-[#B8B0CE]" />
                  Reduced Motion
                </span>
                <input
                  type="checkbox"
                  checked={settings.reducedMotion}
                  onChange={(e) => onUpdateSettings({ reducedMotion: e.target.checked })}
                  className="h-4 w-4 accent-[#D946EF]"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-[#0B0B11] px-3.5 py-2.5">
                <span className="text-xs text-[#E4DFF2]">Cinematic Idle Camera Orbit</span>
                <input
                  type="checkbox"
                  checked={settings.idleOrbit}
                  onChange={(e) => onUpdateSettings({ idleOrbit: e.target.checked })}
                  className="h-4 w-4 accent-[#D946EF]"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-[#0B0B11] px-3.5 py-2.5">
                <span className="text-xs text-[#E4DFF2]">Skip Awakening Intro on Launch</span>
                <input
                  type="checkbox"
                  checked={settings.skipIntroOnLaunch}
                  onChange={(e) =>
                    onUpdateSettings({ skipIntroOnLaunch: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#D946EF]"
                />
              </label>
            </div>

            <div className="pt-1 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onReplayIntro();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[rgba(217,70,239,0.38)] bg-[#A855F7]/18 px-3.5 py-2 text-xs font-medium text-[#F5F3FF] transition hover:border-[#E879F9] hover:bg-[#D946EF]/25"
              >
                <Play className="h-3.5 w-3.5 text-[#E879F9]" />
                Replay Awakening Intro
              </button>
              <PWAInstallButton />
            </div>
          </section>

          {/* 4. Device Capabilities & Alerts */}
          <section className="space-y-3 border-t border-[rgba(217,70,239,0.18)] pt-5">
            <h3 className="flex items-center gap-2 text-xs font-mono uppercase tracking-[0.16em] text-[#E879F9]">
              <Smartphone className="h-3.5 w-3.5" />
              Device &amp; Alerts
            </h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#0B0B11] px-3.5 py-2.5 gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[#E4DFF2]">Browser Notifications</div>
                  <div className="text-[11px] text-[#9B95B3]">
                    {getNotificationPermission() === 'granted'
                      ? 'Active for routines & reminders'
                      : getNotificationPermission() === 'denied'
                        ? 'Blocked in browser settings'
                        : 'Enable for routine & task alerts'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void requestNotificationPermission()}
                  className="min-h-[32px] px-2.5 rounded-lg bg-[#D946EF]/18 hover:bg-[#D946EF]/28 border border-[#F472B6]/40 text-xs font-medium text-[#FCE7F3] flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <Bell className="w-3 h-3" />
                  {getNotificationPermission() === 'granted' ? 'Ready' : 'Allow'}
                </button>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#0B0B11] px-3.5 py-2.5 gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[#E4DFF2]">Voice Screen Wake Lock</div>
                  <div className="text-[11px] text-[#9B95B3]">
                    {isWakeLockSupported()
                      ? 'Automatic while Live Voice is active'
                      : 'Managed by device power settings'}
                  </div>
                </div>
                <span className="text-[11px] font-mono text-[#F9A8D4] shrink-0">
                  {isWakeLockSupported() ? 'Auto' : 'OS'}
                </span>
              </div>
            </div>

            {onOpenDataHistory && (
              <div className="flex items-center justify-between rounded-xl border border-[rgba(217,70,239,0.28)] bg-[#140B1C]/80 px-3.5 py-2.5 gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[#FFF5FC]">
                    Data Collection &amp; Location History
                  </div>
                  <div className="text-[11px] text-[#B6ADCA]">
                    Inspect saved login details, precise GPS captures, auto-capture settings, and JSON exports
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenDataHistory();
                  }}
                  className="min-h-[34px] px-3 rounded-lg bg-[#D946EF]/20 hover:bg-[#D946EF]/32 border border-[#F472B6]/45 text-xs font-medium text-[#FCE7F3] flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                >
                  <Database className="w-3.5 h-3.5 text-[#F472B6]" />
                  Open History
                </button>
              </div>
            )}
          </section>

          {/* 4. Collaborative Room Identity */}
          <section className="space-y-2.5 border-t border-[rgba(217,70,239,0.18)] pt-5">
            <h3 className="flex items-center gap-2 text-xs font-mono uppercase tracking-[0.16em] text-[#E879F9]">
              <User className="h-3.5 w-3.5" />
              Space Handle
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
                className="flex-1 rounded-lg border border-[rgba(217,70,239,0.22)] bg-[#060609] px-3 py-2 text-xs text-white outline-none focus:border-[#E879F9]"
              />
              <button
                type="button"
                onClick={commitHandle}
                className="rounded-lg uai-btn-primary px-3.5 py-2 text-xs font-semibold"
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
