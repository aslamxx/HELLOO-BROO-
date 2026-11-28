import React from 'react';
import { FastForward, Volume2 } from 'lucide-react';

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
  const titleOpacity = progress < 0.12 ? progress / 0.12 : progress > 0.9 ? (1 - progress) / 0.1 : 1;

  return (
    <div
      className="pointer-events-none absolute inset-0 z-30 flex flex-col justify-between p-5 sm:p-8"
      aria-live="polite"
    >
      {/* Top Row: Subtle Phase Telemetry & Audio Unlock Cue */}
      <div className="flex items-start justify-between gap-3">
        <div className="rounded-lg border border-[#22D3EE]/30 bg-[#0C0E18]/92 px-3 py-1.5 text-[11px] font-mono text-[#C2CCE0]">
          <span className="text-[#22D3EE] uppercase tracking-[0.16em]">EON Awakening</span>
          <span className="mx-2 text-white/25">·</span>
          <span>{phaseLabel}</span>
        </div>

        {autoplayBlocked && (
          <button
            type="button"
            onClick={onUnlockAudio}
            className="pointer-events-auto inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#22D3EE]/60 bg-[#0C0E18]/95 px-3.5 py-2 text-xs font-semibold text-[#22D3EE] shadow-xl transition hover:bg-[#141A2E]"
          >
            <Volume2 className="h-4 w-4" />
            Enable Awakening Audio
          </button>
        )}
      </div>

      {/* Bottom Cinematic Title, Progress Hairline & Skip Controls */}
      <div className="flex flex-col items-center gap-4 pb-2">
        <div
          className="text-center transition-opacity duration-300"
          style={{ opacity: Math.max(0, Math.min(1, titleOpacity)) }}
        >
          <div className="font-display text-2xl sm:text-3xl font-bold tracking-[0.26em] text-[#F2F5FA]">
            HELLO EON
          </div>
          <div className="mt-1 text-xs sm:text-sm tracking-[0.18em] text-[#8E9BB2] uppercase">
            Your intelligence. Your universe.
          </div>
        </div>

        <div className="w-full max-w-md space-y-2.5">
          {/* Hairline Progress Track */}
          <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full bg-gradient-to-r from-[#22D3EE] via-[#8B5CF6] to-[#E040A0] transition-[width] duration-100"
              style={{ width: `${pct}%` }}
            />
          </div>

          <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-3 text-xs">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-white/10 bg-[#0C0E18]/90 px-3 py-1.5 text-[11px] text-[#8E9BB2] hover:text-[#F2F5FA]">
              <input
                type="checkbox"
                checked={skipOnLaunch}
                onChange={(e) => onToggleSkipOnLaunch(e.target.checked)}
                className="h-3.5 w-3.5 accent-[#22D3EE]"
              />
              Disable intro on launch
            </label>

            <button
              type="button"
              onClick={onSkip}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#22D3EE]/45 bg-[#0C0E18]/95 px-4 py-2 text-xs font-semibold text-[#F2F5FA] shadow-lg transition hover:border-[#22D3EE] hover:text-[#22D3EE]"
            >
              <FastForward className="h-3.5 w-3.5 text-[#22D3EE]" />
              Skip Intro
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
