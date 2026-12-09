import React from 'react';
import {
  Activity,
  Eye,
  FileText,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import type {
  AvatarDebugEmotionMode,
  AvatarDebugVisemeId,
  AvatarFacialTelemetry,
} from '../types/eon';

interface AvatarFacialDebugHudProps {
  open: boolean;
  telemetry: AvatarFacialTelemetry | null;
  fallbackFilename: string;
  emotionOverride: AvatarDebugEmotionMode;
  activeViseme: AvatarDebugVisemeId | null;
  eyeTrackingEnabled: boolean;
  testPhraseBusy: boolean;
  onSelectEmotion: (mode: AvatarDebugEmotionMode) => void;
  onPulseViseme: (viseme: AvatarDebugVisemeId) => void;
  onTestFullSpeechPhrase: () => void;
  onTriggerBlink: () => void;
  onToggleEyeTracking: (enabled: boolean) => void;
  onTestMemoryFilament?: () => void;
  onTestProjectionCard?: () => void;
  onClose: () => void;
}

const EMOTION_OPTIONS: Array<{
  id: Exclude<AvatarDebugEmotionMode, 'auto'>;
  label: string;
}> = [
  { id: 'neutral', label: 'Neutral' },
  { id: 'happy', label: 'Happy' },
  { id: 'curious', label: 'Curious' },
  { id: 'empathetic', label: 'Empathetic' },
  { id: 'focused', label: 'Focused' },
  { id: 'listening', label: 'Listening' },
  { id: 'speaking', label: 'Speaking' },
];

const VISEME_BUTTONS: Array<{
  id: AvatarDebugVisemeId;
  label: string;
}> = [
  { id: 'AH', label: 'A / AH' },
  { id: 'OH', label: 'O / OH' },
  { id: 'OO', label: 'U / OO' },
  { id: 'EE', label: 'E / EE' },
  { id: 'MBP', label: 'M / B / P' },
];

export const AvatarFacialDebugHud: React.FC<AvatarFacialDebugHudProps> = ({
  open,
  telemetry,
  fallbackFilename,
  emotionOverride,
  activeViseme,
  eyeTrackingEnabled,
  testPhraseBusy,
  onSelectEmotion,
  onPulseViseme,
  onTestFullSpeechPhrase,
  onTriggerBlink,
  onToggleEyeTracking,
  onTestMemoryFilament,
  onTestProjectionCard,
  onClose,
}) => {
  if (!open) return null;

  const activeFilename = telemetry?.filename || fallbackFilename || 'aeon-avatar.glb';
  const morphCount = telemetry?.morphCount ?? 52;
  const activeEmotionLabel = telemetry?.activeEmotion || (emotionOverride === 'auto' ? 'neutral' : emotionOverride);
  const topShapes = telemetry?.topShapes?.slice(0, 3) ?? [];

  return (
    <aside
      aria-label="Avatar Facial Debug HUD"
      className="pointer-events-auto fixed left-3 sm:left-5 bottom-[calc(16px+env(safe-area-inset-bottom))] z-30 w-[min(92vw,344px)] max-h-[calc(100dvh-96px)] overflow-y-auto rounded-2xl border border-white/[0.11] bg-[#060609]/92 shadow-[0_24px_64px_rgba(0,0,0,0.78)] text-[#F4F4F6]"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] px-3.5 py-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <Sparkles className="w-3.5 h-3.5 text-[#D946EF] shrink-0" />
          <div className="min-w-0">
            <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#C084FC] truncate">
              Avatar Facial Debug HUD
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Avatar Facial Debug HUD"
          className="h-6 w-6 rounded-md border border-white/[0.08] bg-white/[0.03] text-[#A1A1AA] hover:text-[#F4F4F6] hover:border-white/[0.18] flex items-center justify-center transition-colors shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="p-3.5 space-y-3.5">
        {/* Live Telemetry Block */}
        <div className="rounded-xl border border-white/[0.08] bg-[#0B0B10] px-3 py-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span
              title={activeFilename}
              className="font-mono text-[11px] text-[#E4E4E7] truncate"
            >
              {activeFilename}
            </span>
            <span className="shrink-0 rounded-md border border-[#A855F7]/40 bg-[#A855F7]/15 px-1.5 py-0.5 font-mono text-[10px] text-[#E9D5FF] tabular-nums">
              {morphCount} morphs
            </span>
          </div>

          <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.12em] text-[#A1A1AA]">
            <span className="inline-flex items-center gap-1">
              <Activity className="w-3 h-3 text-[#A855F7]" />
              Top 3 ARKit Weights
            </span>
            <span className="text-[#D946EF]">{activeEmotionLabel}</span>
          </div>

          <div className="space-y-1.5">
            {topShapes.length > 0 ? (
              topShapes.map((shape) => {
                const pct = Math.max(0, Math.min(100, Math.round(shape.weight * 100)));
                return (
                  <div key={shape.name} className="space-y-0.5">
                    <div className="flex items-center justify-between font-mono text-[10px]">
                      <span className="text-[#D4D4D8] truncate">{shape.name}</span>
                      <span className="text-[#C084FC] tabular-nums">
                        {shape.weight.toFixed(2)}
                      </span>
                    </div>
                    <div className="h-1 w-full overflow-hidden rounded-full bg-white/[0.06]">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#A855F7] to-[#D946EF] transition-[width] duration-75"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="font-mono text-[10px] text-[#71717A]">
                Resting neutral pose (0.00)
              </div>
            )}
          </div>
        </div>

        {/* Emotion Overrides */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#A1A1AA]">
              Emotion Override
            </span>
            <button
              type="button"
              onClick={() => onSelectEmotion('auto')}
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-medium transition-colors ${
                emotionOverride === 'auto'
                  ? 'border-[#A855F7]/55 bg-[#A855F7]/20 text-[#F4F4F6]'
                  : 'border-white/[0.1] bg-[#0B0B10] text-[#A1A1AA] hover:text-[#F4F4F6] hover:border-[#A855F7]/40'
              }`}
            >
              <RotateCcw className="w-2.5 h-2.5" />
              Reset to Auto
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {EMOTION_OPTIONS.map((item) => {
              const selected = emotionOverride === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectEmotion(item.id)}
                  className={`h-7 rounded-lg border px-2.5 text-[11px] font-medium transition-colors ${
                    selected
                      ? 'border-[#D946EF]/70 bg-gradient-to-r from-[#A855F7]/30 to-[#D946EF]/25 text-[#F4F4F6]'
                      : 'border-white/[0.08] bg-[#0B0B10] text-[#A1A1AA] hover:text-[#F4F4F6] hover:border-white/[0.18]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Viseme / Syllable Formant Tester */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#A1A1AA]">
              <Volume2 className="w-3 h-3 text-[#A855F7]" />
              Viseme &amp; Lip-Sync Test
            </span>
            {activeViseme && (
              <span className="font-mono text-[10px] text-[#D946EF]">
                {activeViseme}
              </span>
            )}
          </div>

          <div className="grid grid-cols-5 gap-1">
            {VISEME_BUTTONS.map((btn) => {
              const active = activeViseme === btn.id;
              return (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => onPulseViseme(btn.id)}
                  className={`h-7 rounded-lg border px-1 font-mono text-[10px] font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'border-[#D946EF]/75 bg-[#D946EF]/25 text-[#F4F4F6]'
                      : 'border-white/[0.08] bg-[#0B0B10] text-[#D4D4D8] hover:border-[#A855F7]/50 hover:text-[#F4F4F6]'
                  }`}
                >
                  {btn.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={testPhraseBusy}
            onClick={onTestFullSpeechPhrase}
            className="w-full h-8 rounded-xl border border-[#A855F7]/50 bg-gradient-to-r from-[#A855F7]/25 to-[#D946EF]/20 hover:from-[#A855F7]/35 hover:to-[#D946EF]/30 text-xs font-medium text-[#F4F4F6] inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60"
          >
            <Play className="w-3.5 h-3.5 text-[#E879F9]" />
            {testPhraseBusy ? 'Playing 3s Formant Sequence…' : 'Test Full Speech Phrase'}
          </button>
        </div>

        {/* Blink & Mouse Eye-Tracking Controls */}
        <div className="flex items-center gap-2 pt-0.5">
          <button
            type="button"
            onClick={onTriggerBlink}
            className="h-8 px-3 rounded-xl border border-white/[0.1] bg-[#0B0B10] hover:border-[#A855F7]/55 text-xs font-medium text-[#F4F4F6] inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Eye className="w-3.5 h-3.5 text-[#A855F7]" />
            Trigger Blink
          </button>

          <label className="flex-1 h-8 cursor-pointer flex items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#0B0B10] px-2.5 text-[11px] text-[#E4E4E7] select-none">
            <span className="truncate">Mouse Eye-Tracking</span>
            <input
              type="checkbox"
              checked={eyeTrackingEnabled}
              onChange={(e) => onToggleEyeTracking(e.target.checked)}
              className="h-3.5 w-3.5 accent-[#A855F7] shrink-0"
            />
          </label>
        </div>

        {/* Phase 2 Experience Hooks */}
        {(onTestMemoryFilament || onTestProjectionCard) && (
          <div className="space-y-1.5 border-t border-white/[0.08] pt-3">
            <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#A1A1AA]">
              Stage FX &amp; Projection Tests
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {onTestMemoryFilament && (
                <button
                  type="button"
                  onClick={onTestMemoryFilament}
                  className="h-8 rounded-xl border border-[#A855F7]/40 bg-[#0B0B10] hover:border-[#D946EF]/65 hover:bg-[#A855F7]/15 px-2 text-[11px] font-medium text-[#F4F4F6] inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <Sparkles className="w-3 h-3 text-[#D946EF] shrink-0" />
                  <span className="truncate">Test Memory Filament</span>
                </button>
              )}
              {onTestProjectionCard && (
                <button
                  type="button"
                  onClick={onTestProjectionCard}
                  className="h-8 rounded-xl border border-[#38BDF8]/35 bg-[#0B0B10] hover:border-[#A855F7]/65 hover:bg-[#38BDF8]/12 px-2 text-[11px] font-medium text-[#F4F4F6] inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <FileText className="w-3 h-3 text-[#38BDF8] shrink-0" />
                  <span className="truncate">Test Projection Card</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
