import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Box,
  Database,
  Ear,
  Gauge,
  Link2,
  Mic,
  RotateCcw,
  Sparkles,
  Upload,
  User,
  Volume2,
  X,
} from 'lucide-react';
import type {
  AvatarMorphSyncInfo,
  ConversationToneMode,
  EonSettings,
  EonVoiceName,
  WelcomeGreetingStyle,
} from '../types/eon';
import { WELCOME_GREETING_PRESETS } from '../utils/welcomeGreetings';
import {
  getNotificationPermission,
  requestNotificationPermission,
} from '../services/deviceBridge';

interface SettingsModalProps {
  open: boolean;
  settings: EonSettings;
  isTestingVoice: boolean;
  customGlbName?: string | null;
  customGlbUrl?: string | null;
  defaultModelFilename?: string | null;
  glbError?: string | null;
  avatarMorphInfo?: AvatarMorphSyncInfo | null;
  onClose: () => void;
  onUpdateSettings: (patch: Partial<EonSettings>) => void;
  onTestVoice: (voiceName: EonVoiceName, greetingStyle?: WelcomeGreetingStyle) => void;
  onUploadGlb?: (files: FileList) => void;
  onLoadGlbUrl?: (url: string) => void;
  onResetGlb?: () => void;
  onOpenDataHistory?: () => void;
}

const VOICES: Array<{ id: EonVoiceName; label: string }> = [
  { id: 'Kore', label: 'Kore' },
  { id: 'Zephyr', label: 'Zephyr' },
  { id: 'Puck', label: 'Puck' },
  { id: 'Charon', label: 'Charon' },
  { id: 'Fenrir', label: 'Fenrir' },
];

const TONE_OPTIONS: Array<{ id: ConversationToneMode; label: string }> = [
  { id: 'adaptive', label: 'Adaptive' },
  { id: 'funny', label: 'Witty' },
  { id: 'genz', label: 'Casual' },
  { id: 'serious', label: 'Focused' },
];

const PLAYBACK_SPEED_PRESETS: number[] = [0.75, 1.0, 1.25, 1.5, 1.75, 2.0];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  settings,
  isTestingVoice,
  customGlbName,
  customGlbUrl,
  defaultModelFilename,
  glbError,
  avatarMorphInfo,
  onClose,
  onUpdateSettings,
  onTestVoice,
  onUploadGlb,
  onLoadGlbUrl,
  onResetGlb,
  onOpenDataHistory,
}) => {
  const [micDevices, setMicDevices] = useState<MediaDeviceInfo[]>([]);
  const [handleDraft, setHandleDraft] = useState(settings.userHandle);
  const [glbUrlDraft, setGlbUrlDraft] = useState(customGlbUrl ?? '');
  const [notifPerm, setNotifPerm] = useState(getNotificationPermission());
  const glbFileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setHandleDraft(settings.userHandle);
  }, [settings.userHandle]);

  useEffect(() => {
    setGlbUrlDraft(customGlbUrl ?? '');
  }, [customGlbUrl]);

  useEffect(() => {
    if (!open) return;
    setNotifPerm(getNotificationPermission());
    let active = true;
    const loadDevices = async () => {
      try {
        if (!navigator.mediaDevices?.enumerateDevices) return;
        const list = await navigator.mediaDevices.enumerateDevices();
        if (!active) return;
        setMicDevices(list.filter((d) => d.kind === 'audioinput'));
      } catch {
        // Ignore device enumeration permission issues
      }
    };
    void loadDevices();
    return () => {
      active = false;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const commitHandle = () => {
    const cleaned = handleDraft.trim() || 'Explorer';
    setHandleDraft(cleaned);
    if (cleaned !== settings.userHandle) {
      onUpdateSettings({ userHandle: cleaned });
    }
  };

  const commitGlbUrl = () => {
    const trimmed = glbUrlDraft.trim();
    if (!trimmed || !onLoadGlbUrl) return;
    onLoadGlbUrl(trimmed);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Preferences"
        className="w-full max-w-lg max-h-[88dvh] overflow-hidden rounded-2xl eon-smoked-surface text-[#F4F4F6] flex flex-col"
      >
        <div className="flex items-center justify-between border-b border-white/[0.08] px-6 py-4 shrink-0">
          <h2 className="font-display text-base font-semibold text-[#F4F4F6]">Preferences</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Preferences"
            className="h-8 w-8 rounded-lg border border-white/[0.08] bg-white/[0.03] text-[#A1A1AA] hover:text-[#F4F4F6] hover:border-white/[0.16] flex items-center justify-center transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 tab-scroll-container px-6 py-6 space-y-7">
          {/* 1. Voice & Greeting */}
          <section className="tab-scroll-item space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-[#A1A1AA]">
                <Volume2 className="h-3.5 w-3.5 text-[#A855F7]" />
                Voice &amp; Greeting
              </h3>
              <button
                type="button"
                disabled={isTestingVoice}
                onClick={() => onTestVoice(settings.voiceName, settings.welcomeGreetingStyle)}
                className="h-7 px-3 rounded-lg bg-[#A855F7]/20 hover:bg-[#A855F7]/30 border border-[#A855F7]/45 text-xs font-medium text-[#F4F4F6] transition-colors disabled:opacity-50 whitespace-nowrap"
              >
                {isTestingVoice ? 'Speaking...' : 'Preview'}
              </button>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
              {VOICES.map((v) => {
                const selected = settings.voiceName === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => onUpdateSettings({ voiceName: v.id })}
                    className={`h-9 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap ${
                      selected
                        ? 'border-[#A855F7]/65 bg-[#A855F7]/20 text-[#F4F4F6]'
                        : 'border-white/[0.08] bg-[#0B0C0E] text-[#A1A1AA] hover:text-[#F4F4F6]'
                    }`}
                  >
                    {v.label}
                  </button>
                );
              })}
            </div>

            <div className="space-y-1.5">
              <div className="text-xs text-[#A1A1AA]">Welcome Back Greeting</div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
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
                      className={`h-9 px-2.5 rounded-xl border text-xs font-medium transition-colors truncate ${
                        selected
                          ? 'border-[#A855F7]/65 bg-[#A855F7]/20 text-[#F4F4F6]'
                          : 'border-white/[0.08] bg-[#0B0C0E] text-[#A1A1AA] hover:text-[#F4F4F6]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2.5 rounded-xl border border-white/[0.08] bg-[#0B0C0E] p-3.5">
              <div className="flex items-center justify-between gap-2 text-xs text-[#A1A1AA]">
                <span className="flex items-center gap-1.5 font-medium text-[#F4F4F6]">
                  <Gauge className="h-3.5 w-3.5 text-[#A855F7]" />
                  Playback Speed
                </span>
                <span className="font-mono text-[#C084FC] tabular-nums">
                  {(settings.voicePlaybackSpeed ?? 1.0).toFixed(2)}x
                </span>
              </div>
              <input
                type="range"
                aria-label="Voice playback speed"
                min={0.75}
                max={2.0}
                step={0.05}
                value={settings.voicePlaybackSpeed ?? 1.0}
                onChange={(e) =>
                  onUpdateSettings({ voicePlaybackSpeed: parseFloat(e.target.value) })
                }
                className="cyber-slider w-full"
              />
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 pt-0.5">
                {PLAYBACK_SPEED_PRESETS.map((speed) => {
                  const selected =
                    Math.abs((settings.voicePlaybackSpeed ?? 1.0) - speed) < 0.015;
                  return (
                    <button
                      key={speed}
                      type="button"
                      onClick={() => onUpdateSettings({ voicePlaybackSpeed: speed })}
                      className={`h-7 rounded-lg border font-mono text-[11px] tabular-nums transition-colors ${
                        selected
                          ? 'border-[#A855F7]/65 bg-[#A855F7]/20 text-[#F4F4F6]'
                          : 'border-white/[0.08] bg-white/[0.02] text-[#A1A1AA] hover:text-[#F4F4F6]'
                      }`}
                    >
                      {speed}x
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div>
                <div className="flex items-center justify-between text-xs text-[#A1A1AA]">
                  <span>Volume</span>
                  <span className="font-mono text-[#C084FC] tabular-nums">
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
                <label className="flex items-center gap-1.5 text-xs text-[#A1A1AA] mb-1.5">
                  <Mic className="h-3.5 w-3.5 text-[#A855F7]" />
                  Microphone
                </label>
                <select
                  value={settings.micDeviceId}
                  onChange={(e) => onUpdateSettings({ micDeviceId: e.target.value })}
                  className="w-full h-9 rounded-xl border border-white/[0.08] bg-[#0B0C0E] px-3 text-xs text-[#F4F4F6] outline-none focus:border-[#A855F7]/60"
                >
                  <option value="">System Default</option>
                  {micDevices.map((dev, idx) => (
                    <option key={dev.deviceId || idx} value={dev.deviceId}>
                      {dev.label || `Microphone ${idx + 1}`}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="rounded-xl border border-white/[0.08] bg-[#0B0C0E] px-4 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-medium text-[#F4F4F6]">
                <Ear className="h-3.5 w-3.5 text-[#A855F7]" />
                <span>Always-On &ldquo;AEON&rdquo; Wake Word</span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.alwaysOnHearing}
                onClick={() =>
                  onUpdateSettings({ alwaysOnHearing: !settings.alwaysOnHearing })
                }
                className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                  settings.alwaysOnHearing ? 'bg-[#A855F7]' : 'bg-white/15'
                }`}
              >
                <span
                  className={`block h-5 w-5 rounded-full bg-white shadow transition-transform ${
                    settings.alwaysOnHearing ? 'translate-x-[22px]' : 'translate-x-0.5'
                  }`}
                />
              </button>
            </div>

            <div className="rounded-xl border border-white/[0.08] bg-[#0B0C0E] px-4 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-medium text-[#F4F4F6]">
                <Volume2 className="h-3.5 w-3.5 text-[#A855F7]" />
                <span>UI Sound Effects</span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.uiSoundEffects !== false}
                onClick={() =>
                  onUpdateSettings({
                    uiSoundEffects: !(settings.uiSoundEffects !== false),
                  })
                }
                className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                  settings.uiSoundEffects !== false ? 'bg-[#A855F7]' : 'bg-white/15'
                }`}
              >
                <span
                  className={`block h-5 w-5 rounded-full bg-white shadow transition-transform ${
                    settings.uiSoundEffects !== false ? 'translate-x-[22px]' : 'translate-x-0.5'
                  }`}
                />
              </button>
            </div>
          </section>

          {/* 2. Conversation Tone */}
          <section className="tab-scroll-item space-y-3 border-t border-white/[0.08] pt-6">
            <h3 className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-[#A1A1AA]">
              <Sparkles className="h-3.5 w-3.5 text-[#A855F7]" />
              Conversation Tone
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {TONE_OPTIONS.map((t) => {
                const selected = (settings.conversationTone || 'adaptive') === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onUpdateSettings({ conversationTone: t.id })}
                    className={`h-9 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap ${
                      selected
                        ? 'border-[#A855F7]/65 bg-[#A855F7]/20 text-[#F4F4F6]'
                        : 'border-white/[0.08] bg-[#0B0C0E] text-[#A1A1AA] hover:text-[#F4F4F6]'
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
          </section>

          {/* 3. 3D Character Avatar (.glb Upload & URL Hook) */}
          {(onUploadGlb || onLoadGlbUrl) && (
            <section className="tab-scroll-item space-y-3 border-t border-white/[0.08] pt-6">
              <div className="flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-[#A1A1AA]">
                  <Box className="h-3.5 w-3.5 text-[#A855F7]" />
                  3D Character Avatar (.GLB)
                </h3>
                {customGlbName && onResetGlb && (
                  <button
                    type="button"
                    onClick={onResetGlb}
                    className="h-7 px-2.5 rounded-lg border border-white/[0.08] bg-[#0B0C0E] hover:border-white/[0.18] text-[11px] text-[#A1A1AA] hover:text-[#F4F4F6] inline-flex items-center gap-1 transition-colors"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Reset
                  </button>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#0B0C0E] px-3.5 py-2.5 text-xs">
                <span className="text-[#F4F4F6] truncate">
                  {customGlbName || defaultModelFilename || 'aeon-avatar.glb'}
                </span>
                {avatarMorphInfo && avatarMorphInfo.boundMouthMorphCount > 0 && (
                  <span className="font-mono text-[10px] text-[#C084FC] shrink-0">
                    {avatarMorphInfo.boundMouthMorphCount} lip-sync morphs
                  </span>
                )}
              </div>

              {onUploadGlb && (
                <div className="flex items-center gap-2">
                  <input
                    ref={glbFileInputRef}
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
                    onClick={() => glbFileInputRef.current?.click()}
                    className="w-full h-9 rounded-xl border border-white/[0.08] bg-white/[0.04] hover:border-[#A855F7]/50 text-xs font-medium text-[#F4F4F6] inline-flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Upload className="h-3.5 w-3.5 text-[#A855F7]" />
                    Upload .GLB / .GLTF Model
                  </button>
                </div>
              )}

              {onLoadGlbUrl && (
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Link2 className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#71717A]" />
                    <input
                      type="url"
                      name="aeon_glb_model_url"
                      autoComplete="off"
                      spellCheck={false}
                      value={glbUrlDraft}
                      onChange={(e) => setGlbUrlDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') commitGlbUrl();
                      }}
                      placeholder="/models/aeon-avatar.glb"
                      className="w-full h-9 rounded-xl border border-white/[0.08] bg-[#0B0C0E] pl-8 pr-3 text-xs text-[#F4F4F6] placeholder-[#71717A] outline-none focus:border-[#A855F7]/60"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={commitGlbUrl}
                    disabled={!glbUrlDraft.trim()}
                    className="h-9 px-4 rounded-xl bg-[#A855F7]/20 hover:bg-[#A855F7]/30 border border-[#A855F7]/45 text-xs font-medium text-[#F4F4F6] transition-colors disabled:opacity-40 whitespace-nowrap"
                  >
                    Load
                  </button>
                </div>
              )}

              {glbError && (
                <div className="rounded-lg border border-[#F43F5E]/40 bg-[#F43F5E]/10 px-3 py-2 text-xs text-[#FDA4AF]">
                  {glbError}
                </div>
              )}
            </section>
          )}

          {/* 4. Profile & Alerts */}
          <section className="tab-scroll-item space-y-3 border-t border-white/[0.08] pt-6 pb-2">
            <h3 className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-[#A1A1AA]">
              <User className="h-3.5 w-3.5 text-[#A855F7]" />
              Profile &amp; Alerts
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
                placeholder="Your name"
                className="flex-1 h-9 rounded-xl border border-white/[0.08] bg-[#0B0C0E] px-3 text-xs text-[#F4F4F6] placeholder-[#71717A] outline-none focus:border-[#A855F7]/60"
              />
              <button
                type="button"
                onClick={commitHandle}
                className="h-9 px-4 rounded-xl bg-[#A855F7]/20 hover:bg-[#A855F7]/30 border border-[#A855F7]/45 text-xs font-medium text-[#F4F4F6] transition-colors whitespace-nowrap"
              >
                Save
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={async () => {
                  const res = await requestNotificationPermission();
                  setNotifPerm(res);
                }}
                className="h-9 px-3.5 rounded-xl border border-white/[0.08] bg-[#0B0C0E] hover:border-[#A855F7]/50 text-xs font-medium text-[#F4F4F6] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Bell className="w-3.5 h-3.5 text-[#A855F7]" />
                {notifPerm === 'granted' ? 'Alerts Enabled' : 'Enable Alerts'}
              </button>

              {onOpenDataHistory && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenDataHistory();
                  }}
                  className="h-9 px-3.5 rounded-xl border border-white/[0.08] bg-[#0B0C0E] hover:border-[#A855F7]/50 text-xs font-medium text-[#F4F4F6] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <Database className="w-3.5 h-3.5 text-[#A855F7]" />
                  Data History
                </button>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
