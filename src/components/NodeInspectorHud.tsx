import React from 'react';
import { ArrowRight, Crosshair, RotateCcw, X, ArrowUpRight } from 'lucide-react';
import type { SpatialNode } from '../types/eon';
import { SPATIAL_NODES } from '../engine/cosmos/formations';
import { COSMOS_CANOPY_NODES } from '../engine/cosmos/neuralCosmosManager';
import { SYNAPTIC_NEBULA_NODES } from '../engine/cosmos/synapticNebulaNetwork';

interface NodeInspectorHudProps {
  node: SpatialNode;
  onFocusCloser: (nodeId: string) => void;
  onSelectConnected: (node: SpatialNode) => void;
  onOpenFeature?: (target: NonNullable<SpatialNode['actionTarget']>) => void;
  onReturnOverview: () => void;
  onClose: () => void;
}

export const NodeInspectorHud: React.FC<NodeInspectorHudProps> = ({
  node,
  onFocusCloser,
  onSelectConnected,
  onOpenFeature,
  onReturnOverview,
  onClose,
}) => {
  const connectedNodes = node.connections
    .map(
      (id) =>
        COSMOS_CANOPY_NODES.find((n) => n.id === id) ??
        SPATIAL_NODES.find((n) => n.id === id) ??
        SYNAPTIC_NEBULA_NODES.find((n) => n.id === id)
    )
    .filter((n): n is SpatialNode => Boolean(n));

  return (
    <aside
      aria-label="Orb Feature Guide"
      className="pointer-events-auto w-[min(90vw,330px)] rounded-2xl uai-panel-strong p-4 text-[#F5F3FF]"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 font-mono text-[10px] tracking-[0.18em] uppercase text-[#F0ABFC] uai-text-shadow-active">
            <span
              className="h-2 w-2 rounded-full shrink-0"
              style={{ backgroundColor: node.colorHex }}
            />
            <span>{node.cluster}</span>
          </div>
          <h3 className="mt-1 font-display text-base font-semibold tracking-tight text-[#FFF5FC] uai-text-shadow-display">
            {node.label}
          </h3>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close feature guide"
          title="Close"
          className="rounded-lg uai-watercolor-chip p-1.5 text-[#D4CBE6] transition hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <p className="mt-2.5 text-xs leading-relaxed text-[#D8D2EC] uai-text-shadow">
        {node.summary}
      </p>

      {node.statusNote && (
        <div className="mt-2.5 rounded-xl bg-[radial-gradient(90%_130%_at_20%_0%,rgba(217,70,239,0.16)_0%,rgba(12,10,22,0.42)_100%)] px-3 py-2 text-[11px] leading-snug text-[#EFEAFD] uai-text-shadow">
          {node.statusNote}
        </div>
      )}

      <div className="mt-3 grid grid-cols-2 gap-2.5 rounded-xl bg-[#080612]/42 px-3 py-2.5">
        {node.metrics.map((metric) => (
          <div key={metric.label}>
            <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#B5AEC9] uai-text-shadow">
              {metric.label}
            </div>
            <div className="mt-0.5 text-xs font-semibold text-[#FFF5FC] uai-text-shadow">
              {metric.value}
            </div>
          </div>
        ))}
      </div>

      {node.actionTarget && onOpenFeature && (
        <button
          type="button"
          onClick={() => onOpenFeature(node.actionTarget!)}
          className="mt-3 w-full inline-flex items-center justify-center gap-1.5 rounded-xl uai-btn-primary uai-text-shadow px-3 py-2 text-xs font-semibold"
        >
          <span>{node.actionLabel || `Open ${node.label}`}</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      )}

      {connectedNodes.length > 0 && (
        <div className="mt-3">
          <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#B5AEC9] uai-text-shadow">
            Linked Nodes
          </div>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {connectedNodes.map((conn) => (
              <button
                key={conn.id}
                type="button"
                onClick={() => onSelectConnected(conn)}
                className="inline-flex items-center gap-1.5 rounded-lg uai-watercolor-chip px-2.5 py-1 text-[11px] text-[#EFEAFD] uai-text-shadow transition hover:text-white"
              >
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{ backgroundColor: conn.colorHex }}
                />
                <span>{conn.label}</span>
                <ArrowUpRight className="h-3 w-3 opacity-70" />
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          onClick={() => onFocusCloser(node.id)}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl uai-watercolor-chip px-3 py-1.5 text-xs font-medium text-[#EFEAFD] uai-text-shadow transition hover:text-white"
        >
          <Crosshair className="h-3.5 w-3.5" />
          Focus Node
        </button>
        <button
          type="button"
          onClick={onReturnOverview}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl uai-watercolor-chip px-3 py-1.5 text-xs font-medium text-[#EFEAFD] uai-text-shadow transition hover:text-white"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset
        </button>
      </div>
    </aside>
  );
};
