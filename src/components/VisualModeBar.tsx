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
    <div className="pointer-events-auto mb-2.5 w-full max-w-[760px] rounded-2xl uai-panel-strong p-4 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <Layers className="w-4 h-4 text-[#E879F9] drop-shadow-[0_0_8px_rgba(232,121,249,0.7)]" />
          <div>
            <div className="font-mono text-[10px] tracking-[0.2em] uppercase text-[#F0ABFC] uai-text-shadow-active">
              Visual Modes
            </div>
            <h3 className="font-display text-sm font-semibold text-[#FFF5FC] uai-text-shadow-display">
              Stage Modes &amp; Cosmic Events
            </h3>
            <p className="text-[11px] text-[#D8D2EC] uai-text-shadow">
              Active: <span className="text-[#F0ABFC] font-medium">{activeDef.label}</span>
              {' · '}
              <span className="font-mono text-[10px] text-[#C2B8D8]">{activeDef.dataBasis}</span>
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Visual Modes"
          className="h-8 w-8 rounded-lg uai-watercolor-chip text-[#D4CBE6] hover:text-white flex items-center justify-center transition-all"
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
              className={`rounded-xl p-2.5 text-left transition-all ${
                selected
                  ? 'bg-[radial-gradient(100%_130%_at_20%_0%,rgba(236,72,153,0.3)_0%,rgba(168,85,247,0.18)_60%,rgba(18,11,32,0.72)_100%)] shadow-[0_6px_22px_rgba(217,70,239,0.24)]'
                  : 'bg-[linear-gradient(180deg,rgba(18,14,30,0.48)_0%,rgba(10,8,18,0.42)_100%)] hover:bg-[radial-gradient(100%_130%_at_20%_0%,rgba(168,85,247,0.2)_0%,rgba(14,10,24,0.58)_100%)]'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-xs font-semibold text-[#FFF5FC] uai-text-shadow truncate">
                  {mode.shortLabel}
                </span>
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{ backgroundColor: mode.primaryHex }}
                />
              </div>
              <div className="mt-1 text-[10px] text-[#D4CBE6] uai-text-shadow leading-snug line-clamp-2">
                {mode.tagline}
              </div>
            </button>
          );
        })}
      </div>

      {/* Dynamic Cosmic Events Manual Trigger Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5">
        <div className="flex items-center gap-1.5 font-mono text-[10px] tracking-[0.14em] uppercase text-[#D8D2EC] uai-text-shadow">
          <Orbit className="w-3.5 h-3.5 text-[#E879F9]" />
          <span>Cosmic FX</span>
          {lastCosmicEvent && (
            <span className="text-[#F0ABFC] uai-text-shadow-active">· {lastCosmicEvent}</span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {EVENT_TRIGGERS.map((ev) => (
            <button
              key={ev.id}
              type="button"
              onClick={() => onTriggerCosmicEvent(ev.id)}
              className="px-2.5 py-1 rounded-lg uai-watercolor-chip text-[11px] font-medium text-[#F5F3FF] uai-text-shadow transition-all whitespace-nowrap"
            >
              {ev.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => onTriggerCosmicEvent()}
            className="px-2.5 py-1 rounded-lg uai-btn-primary uai-text-shadow text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap"
          >
            <Sparkles className="w-3 h-3" />
            Random
          </button>
        </div>
      </div>
    </div>
  );
};
