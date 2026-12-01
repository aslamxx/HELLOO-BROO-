import React from 'react';
import { FastForward, Volume2 } from 'lucide-react';
import { HelloEonLogo } from './HelloEonLogo';

interface AwakeningOverlayProps {
  visible: boolean;
  progress: number;
  phaseLabel: string;
  autoplayBlocked: boolean;
  skipOnLaunch: boolean;
  onSkip: () => void;
  onUnlockAudio: () => void;
  onToggleSkipOnLaunch: (skip: boolean) => void;
}

export const AwakeningOverlay: React.FC<AwakeningOverlayProps> = ({
  visible,
  progress,
  phaseLabel,
  autoplayBlocked,
  skipOnLaunch,
  onSkip,
  onUnlockAudio,
  onToggleSkipOnLaunch,
}) => {
  if (!visible) return null;

  const pct = Math.max(0, Math.min(100, Math.round(progress * 100)));
  const titleOpacity =
    progress < 0.12 ? progress / 0.12 : progress > 0.9 ? (1 - progress) / 0.1 : 1;

  return (
    <div
      className="pointer-events-none absolute inset-0 z-30 flex flex-col justify-between p-5 sm:p-8"
      aria-live="polite"
    >
      {/* Subtle Ambient Violet-Magenta Edge Aura */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-64"
        style={{
          background:
            'radial-gradient(56% 80% at 50% 100%, rgba(112, 26, 117, 0.34) 0%, rgba(76, 29, 149, 0.18) 45%, rgba(6, 6, 9, 0) 80%)',
        }}
      />

      {/* Top Row: Monospace Phase Telemetry & Audio Unlock Cue */}
      <div className="relative z-10 flex items-start justify-between gap-3">
        <div className="uai-panel rounded-lg px-3.5 py-2 text-[11px] font-mono text-[#D7D2EA]">
          <span className="text-[#E879F9] uppercase tracking-[0.16em]">[ EON CORE ]</span>
          <span className="mx-2 text-[#D946EF]/40">/</span>
          <span className="text-[#F5F3FF]">{phaseLabel}</span>
        </div>

        {autoplayBlocked && (
          <button
            type="button"
            onClick={onUnlockAudio}
            className="pointer-events-auto uai-btn-primary inline-flex min-h-[40px] items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold whitespace-nowrap"
          >
            <Volume2 className="h-4 w-4" />
            Enable Audio
          </button>
        )}
      </div>

      {/* Bottom Cinematic HELLO EON Vector Logo, Progress Hairline & Controls */}
      <div className="relative z-10 flex flex-col items-center gap-5 pb-2">
        <div
          className="flex flex-col items-center text-center transition-opacity duration-300"
          style={{ opacity: Math.max(0, Math.min(1, titleOpacity)) }}
        >
          <HelloEonLogo variant="hero" />
          <div className="mt-2.5 font-mono text-[11px] sm:text-xs tracking-[0.24em] text-[#C7C3D8] uppercase">
            Your intelligence · Your universe
          </div>
        </div>

        <div className="w-full max-w-md space-y-3">
          {/* Hairline Progress Track */}
          <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full bg-gradient-to-r from-[#A855F7] via-[#D946EF] to-[#E879F9] shadow-[0_0_12px_rgba(217,70,239,0.75)] transition-[width] duration-100"
              style={{ width: `${pct}%` }}
            />
          </div>

          <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-3 text-xs">
            <label className="uai-panel inline-flex cursor-pointer items-center gap-2 rounded-lg px-3 py-1.5 text-[11px] text-[#C7C3D8] hover:border-[#E879F9]/50 hover:text-white transition-colors">
              <input
                type="checkbox"
                checked={skipOnLaunch}
                onChange={(e) => onToggleSkipOnLaunch(e.target.checked)}
                className="h-3.5 w-3.5 accent-[#D946EF]"
              />
              Skip intro on launch
            </label>

            <button
              type="button"
              onClick={onSkip}
              className="uai-panel inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-[#F5F3FF] transition hover:border-[#E879F9] hover:text-[#E879F9] whitespace-nowrap"
            >
              <FastForward className="h-3.5 w-3.5 text-[#E879F9]" />
              Skip Intro
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
