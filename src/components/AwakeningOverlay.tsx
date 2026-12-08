import React from 'react';
import { FastForward, Volume2 } from 'lucide-react';
import { HelloEonLogo, HelloEonMark } from './HelloEonLogo';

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
      className="pointer-events-none absolute inset-0 z-30 flex flex-col justify-between px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-8"
      aria-live="polite"
    >
      {/* Subtle Restrained Obsidian & Amethyst Edge Vignette */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(62% 40% at 50% 0%, rgba(168, 85, 247, 0.1) 0%, rgba(8, 8, 10, 0) 76%), radial-gradient(64% 44% at 50% 100%, rgba(168, 85, 247, 0.12) 0%, rgba(8, 8, 10, 0) 78%)',
        }}
      />

      {/* Top Row: Quiet Phase Indicator & Audio Unlock Cue */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 sm:gap-3">
        <div className="eon-floating-capsule inline-flex items-center gap-2.5 px-3.5 py-1.5 text-[11px] font-mono text-[#A1A1AA] max-w-full truncate">
          <HelloEonMark size={18} pulse />
          <span className="text-white/25">·</span>
          <span className="text-[#F4F4F6] truncate">{phaseLabel}</span>
        </div>

        {autoplayBlocked && (
          <button
            type="button"
            onClick={onUnlockAudio}
            className="pointer-events-auto uai-btn-primary inline-flex min-h-[38px] items-center gap-2 rounded-full px-4 py-1.5 text-xs font-medium whitespace-nowrap touch-manipulation"
          >
            <Volume2 className="h-3.5 w-3.5 shrink-0" />
            Enable Audio
          </button>
        )}
      </div>

      {/* Bottom AEON Transparent Cutout Logo, Hairline Progress & Controls */}
      <div className="relative z-10 flex flex-col items-center gap-4 sm:gap-5 pb-1 sm:pb-2">
        <div
          className="flex flex-col items-center text-center transition-opacity duration-300 max-w-full"
          style={{ opacity: Math.max(0, Math.min(1, titleOpacity)) }}
        >
          <HelloEonLogo variant="hero" pulse />
          <div className="mt-3 text-xs tracking-[0.04em] text-[#71717A]">
            Unlimited voice. Living memory.
          </div>
        </div>

        <div className="w-full max-w-md space-y-3">
          {/* Hairline Progress Track */}
          <div className="h-[2px] w-full overflow-hidden rounded-full bg-white/[0.08]">
            <div
              className="h-full bg-[#A855F7] transition-[width] duration-100"
              style={{ width: `${pct}%` }}
            />
          </div>

          <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-2.5 text-xs">
            <label className="eon-floating-capsule inline-flex min-h-[36px] cursor-pointer items-center gap-2 px-3.5 py-1.5 text-[11px] text-[#A1A1AA] hover:text-[#F4F4F6] transition-colors touch-manipulation">
              <input
                type="checkbox"
                checked={skipOnLaunch}
                onChange={(e) => onToggleSkipOnLaunch(e.target.checked)}
                className="h-3.5 w-3.5 accent-[#A855F7]"
              />
              Skip intro on launch
            </label>

            <button
              type="button"
              onClick={onSkip}
              className="eon-floating-capsule inline-flex min-h-[36px] items-center gap-1.5 px-4 py-1.5 text-xs font-medium text-[#F4F4F6] transition hover:border-white/[0.18] whitespace-nowrap touch-manipulation"
            >
              <FastForward className="h-3.5 w-3.5 text-[#A855F7]" />
              Skip Intro
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
