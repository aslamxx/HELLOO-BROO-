import React from 'react';
import { Sparkles, Orbit, Layers, X } from 'lucide-react';
import type { EonVisualMode } from '../types/eon';
import { VISUAL_MODES } from '../engine/modes/visualModeController';
import type { CosmicEventType } from '../engine/cosmos/cosmicEventDirector';

interface VisualModeBarProps {
  open: boolean;
  activeMode: EonVisualMode;
  lastCosmicEvent: string | null;
  onSelectMode: (mode: EonVisualMode) => void;
  onTriggerCosmicEvent: (type?: CosmicEventType) => void;
  onClose: () => void;
}

const EVENT_TRIGGERS: Array<{ id: CosmicEventType; label: string }> = [
  { id: 'meteor_shower', label: 'Meteor Shower' },
  { id: 'energy_wave', label: 'Energy Wave' },
  { id: 'particle_burst', label: 'Particle Burst' },
  { id: 'gravitational_vortex', label: 'Gravity Vortex' },
];

export const VisualModeBar: React.FC<VisualModeBarProps> = ({
  open,
  activeMode,
  lastCosmicEvent,
  onSelectMode,
  onTriggerCosmicEvent,
  onClose,
}) => {
  if (!open) return null;

  const activeDef = VISUAL_MODES.find((m) => m.id === activeMode) || VISUAL_MODES[0];

  return (
    <div className="pointer-events-auto mb-2.5 w-full max-w-[740px] rounded-2xl eon-smoked-surface p-4 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/[0.06]">
        <div className="flex items-center gap-2.5">
          <Layers className="w-4 h-4 text-[#A855F7]" />
          <div>
            <h3 className="font-display text-sm font-semibold text-[#F4F4F6]">
              Stage Modes &amp; Cosmic FX
            </h3>
            <p className="text-[11px] text-[#71717A]">
              Active: <span className="text-[#F4F4F6] font-medium">{activeDef.label}</span>
              {' · '}
              <span className="font-mono text-[10px] text-[#A1A1AA]">{activeDef.dataBasis}</span>
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Visual Modes"
          className="h-8 w-8 rounded-full uai-watercolor-chip text-[#A1A1AA] hover:text-[#F4F4F6] flex items-center justify-center transition-colors"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* 5 Content-Aware Visual Modes */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
        {VISUAL_MODES.map((mode) => {
          const selected = mode.id === activeMode;
          return (
            <button
              key={mode.id}
              type="button"
              onClick={() => onSelectMode(mode.id)}
              className={`rounded-xl p-2.5 text-left transition-colors border ${
                selected
                  ? 'bg-[#A855F7]/16 border-[#A855F7]/50 text-[#F4F4F6]'
                  : 'bg-white/[0.025] border-white/[0.06] hover:bg-white/[0.05] hover:border-white/[0.12]'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-xs font-medium text-[#F4F4F6] truncate">
                  {mode.shortLabel}
                </span>
                <span
                  className={`h-1.5 w-1.5 rounded-full shrink-0 ${
                    selected ? 'bg-[#A855F7]' : 'bg-white/25'
                  }`}
                />
              </div>
              <div className="mt-1 text-[10.5px] text-[#A1A1AA] leading-snug line-clamp-2">
                {mode.tagline}
              </div>
            </button>
          );
        })}
      </div>

      {/* Dynamic Cosmic Events Manual Trigger Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-white/[0.06]">
        <div className="flex items-center gap-1.5 text-[11px] text-[#A1A1AA]">
          <Orbit className="w-3.5 h-3.5 text-[#A855F7]" />
          <span>Cosmic FX</span>
          {lastCosmicEvent && (
            <span className="text-[#F4F4F6]">· {lastCosmicEvent}</span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {EVENT_TRIGGERS.map((ev) => (
            <button
              key={ev.id}
              type="button"
              onClick={() => onTriggerCosmicEvent(ev.id)}
              className="px-2.5 py-1 rounded-full uai-watercolor-chip text-[11px] font-medium text-[#F4F4F6] transition-colors whitespace-nowrap"
            >
              {ev.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => onTriggerCosmicEvent()}
            className="px-3 py-1 rounded-full uai-btn-primary text-[11px] font-medium flex items-center gap-1 whitespace-nowrap"
          >
            <Sparkles className="w-3 h-3" />
            <span>Random</span>
          </button>
        </div>
      </div>
    </div>
  );
};
