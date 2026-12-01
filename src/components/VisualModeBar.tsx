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
    <div className="pointer-events-auto mb-2.5 w-full max-w-[760px] rounded-xl uai-panel-strong p-4 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <Layers className="w-4 h-4 text-[#E879F9]" />
          <div>
            <div className="font-mono text-[10px] tracking-[0.2em] uppercase text-[#E879F9]">
              [ SPATIAL MODES ]
            </div>
            <h3 className="font-display text-sm font-semibold text-[#F5F3FF]">
              Visual Modes &amp; Cosmic Events
            </h3>
            <p className="text-[11px] text-[#C7C3D8]">
              Active: <span className="text-[#E879F9] font-medium">{activeDef.label}</span>
              {' · '}
              <span className="font-mono text-[10px] text-[#B8B0CE]">{activeDef.dataBasis}</span>
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Visual Modes"
          className="h-8 w-8 rounded-md border border-[rgba(217,70,239,0.22)] bg-[#060609]/80 text-[#B8B0CE] hover:border-[#E879F9] hover:text-[#E879F9] flex items-center justify-center transition-colors"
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
                  ? 'border-[#E879F9] bg-[#241338]'
                  : 'border-white/10 bg-[#0B0B11] hover:border-[#E879F9]/50'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-xs font-semibold text-[#F5F3FF] truncate">
                  {mode.shortLabel}
                </span>
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{ backgroundColor: mode.primaryHex }}
                />
              </div>
              <div className="mt-1 text-[10px] text-[#C7C3D8] leading-snug line-clamp-2">
                {mode.tagline}
              </div>
            </button>
          );
        })}
      </div>

      {/* Dynamic Cosmic Events Manual Trigger Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[rgba(217,70,239,0.18)]">
        <div className="flex items-center gap-1.5 font-mono text-[10px] tracking-[0.14em] uppercase text-[#C7C3D8]">
          <Orbit className="w-3.5 h-3.5 text-[#E879F9]" />
          <span>Cosmic FX</span>
          {lastCosmicEvent && (
            <span className="text-[#E879F9]">· {lastCosmicEvent}</span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {EVENT_TRIGGERS.map((ev) => (
            <button
              key={ev.id}
              type="button"
              onClick={() => onTriggerCosmicEvent(ev.id)}
              className="px-2.5 py-1 rounded-md bg-[#060609]/80 hover:bg-[#1B1329] border border-[rgba(217,70,239,0.2)] hover:border-[#E879F9] text-[11px] font-medium text-[#F5F3FF] transition-colors whitespace-nowrap"
            >
              {ev.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => onTriggerCosmicEvent()}
            className="px-2.5 py-1 rounded-md uai-btn-primary text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap"
          >
            <Sparkles className="w-3 h-3" />
            Random
          </button>
        </div>
      </div>
    </div>
  );
};
