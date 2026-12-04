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
      {/* Luminous Rose-Pink & Orchid-Violet Landing Edge Aura */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(62% 38% at 50% 0%, rgba(236, 72, 153, 0.26) 0%, rgba(168, 85, 247, 0.08) 48%, rgba(6, 6, 9, 0) 78%), radial-gradient(40% 52% at 6% 52%, rgba(217, 70, 239, 0.22) 0%, rgba(6, 6, 9, 0) 74%), radial-gradient(40% 52% at 94% 52%, rgba(244, 114, 182, 0.2) 0%, rgba(6, 6, 9, 0) 74%), radial-gradient(64% 48% at 50% 100%, rgba(236, 72, 153, 0.36) 0%, rgba(168, 85, 247, 0.18) 46%, rgba(6, 6, 9, 0) 80%)',
        }}
      />

      {/* Top Row: Clean Phase Indicator & Audio Unlock Cue */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 sm:gap-3">
        <div className="uai-panel inline-flex items-center gap-2 rounded-lg px-3 py-1.5 sm:px-3.5 sm:py-2 text-[10.5px] sm:text-[11px] font-mono text-[#E6DDF5] border-[rgba(244,114,182,0.32)] max-w-full truncate">
          <HelloEonMark size={18} animated pulse className="w-[18px] h-[18px]" />
          <span className="text-[#F472B6] uppercase tracking-[0.14em] sm:tracking-[0.16em]">EON Core</span>
          <span className="text-[#F472B6]/45">·</span>
          <span className="text-[#FFF5FC] truncate">{phaseLabel}</span>
        </div>

        {autoplayBlocked && (
          <button
            type="button"
            onClick={onUnlockAudio}
            className="pointer-events-auto uai-btn-primary inline-flex min-h-[38px] sm:min-h-[40px] items-center gap-1.5 sm:gap-2 rounded-lg px-3.5 sm:px-4 py-1.5 sm:py-2 text-xs font-semibold whitespace-nowrap touch-manipulation"
          >
            <Volume2 className="h-4 w-4 shrink-0" />
            Enable Audio
          </button>
        )}
      </div>

      {/* Bottom Cinematic HELLO EON Vector Logo, Progress Hairline & Controls */}
      <div className="relative z-10 flex flex-col items-center gap-4 sm:gap-5 pb-1 sm:pb-2">
        <div
          className="flex flex-col items-center text-center transition-opacity duration-300 max-w-full"
          style={{ opacity: Math.max(0, Math.min(1, titleOpacity)) }}
        >
          <HelloEonLogo variant="hero" pulse />
          <div className="mt-2 sm:mt-2.5 font-mono text-[10px] sm:text-xs tracking-[0.18em] sm:tracking-[0.24em] text-[#F5D0FE] uppercase">
            Your intelligence · Your universe
          </div>
        </div>

        <div className="w-full max-w-md space-y-2.5 sm:space-y-3">
          {/* Hairline Progress Track */}
          <div className="h-1 w-full overflow-hidden rounded-full bg-white/12">
            <div
              className="h-full bg-gradient-to-r from-[#A855F7] via-[#EC4899] to-[#F9A8D4] shadow-[0_0_14px_rgba(236,72,153,0.85)] transition-[width] duration-100"
              style={{ width: `${pct}%` }}
            />
          </div>

          <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 text-xs">
            <label className="uai-panel inline-flex min-h-[38px] cursor-pointer items-center gap-2 rounded-lg px-3 py-1.5 text-[11px] text-[#C7C3D8] hover:border-[#E879F9]/50 hover:text-white transition-colors touch-manipulation">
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
              className="uai-panel inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-[#F5F3FF] transition hover:border-[#E879F9] hover:text-[#E879F9] whitespace-nowrap touch-manipulation"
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
