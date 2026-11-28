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
    <div className="pointer-events-auto mb-2.5 w-full max-w-[760px] rounded-xl bg-[#0C0E18] border border-[#8B5CF6]/35 p-4 shadow-2xl space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-[#8B5CF6]" />
          <div>
            <h3 className="font-display text-sm font-semibold text-[#F2F5FA]">
              Content-Aware Spatial Modes & Cosmic Events
            </h3>
            <p className="text-[11px] text-[#8E9BB2]">
              Active layer: <span className="text-[#22D3EE] font-medium">{activeDef.label}</span>
              {' · '}
              <span className="font-mono text-[10px] text-[#C2CCE0]">{activeDef.dataBasis}</span>
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Visual Modes"
          className="h-8 w-8 rounded-md border border-white/10 bg-[#141827] text-[#8E9BB2] hover:text-[#F2F5FA] flex items-center justify-center"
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
              className={`rounded-lg border p-2.5 text-left transition-colors ${
                selected
                  ? 'border-[#22D3EE] bg-[#172038]'
                  : 'border-white/10 bg-[#141827] hover:border-white/25'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-xs font-semibold text-[#F2F5FA] truncate">
                  {mode.shortLabel}
                </span>
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{ backgroundColor: mode.primaryHex }}
                />
              </div>
              <div className="mt-1 text-[10px] text-[#8E9BB2] leading-snug line-clamp-2">
                {mode.tagline}
              </div>
            </button>
          );
        })}
      </div>

      {/* Dynamic Cosmic Events Manual Trigger Strip (supplements autonomous randomized scheduler) */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-white/10">
        <div className="flex items-center gap-1.5 text-[11px] text-[#8E9BB2]">
          <Orbit className="w-3.5 h-3.5 text-[#22D3EE]" />
          <span>Cosmic Phenomena</span>
          {lastCosmicEvent && (
            <span className="font-mono text-[10px] text-[#22D3EE]">· {lastCosmicEvent}</span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {EVENT_TRIGGERS.map((ev) => (
            <button
              key={ev.id}
              type="button"
              onClick={() => onTriggerCosmicEvent(ev.id)}
              className="px-2.5 py-1 rounded-md bg-[#141827] hover:bg-[#1E243B] border border-white/12 hover:border-[#22D3EE]/50 text-[11px] font-medium text-[#F2F5FA] transition-colors whitespace-nowrap"
            >
              {ev.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => onTriggerCosmicEvent()}
            className="px-2.5 py-1 rounded-md bg-[#8B5CF6]/20 hover:bg-[#8B5CF6]/35 border border-[#8B5CF6]/50 text-[11px] font-semibold text-[#DDD6FE] flex items-center gap-1 transition-colors whitespace-nowrap"
          >
            <Sparkles className="w-3 h-3" />
            Random
          </button>
        </div>
      </div>
    </div>
  );
};
