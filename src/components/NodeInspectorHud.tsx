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
      className="pointer-events-auto w-[min(90vw,330px)] rounded-2xl eon-smoked-surface p-4 text-[#F4F4F6]"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 font-mono text-[10px] tracking-[0.18em] uppercase text-[#C084FC]">
            <span
              className="h-2 w-2 rounded-full shrink-0 bg-[#A855F7]"
            />
            <span>{node.cluster}</span>
          </div>
          <h3 className="mt-1 font-display text-base font-semibold tracking-tight text-[#F4F4F6]">
            {node.label}
          </h3>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close feature guide"
          title="Close"
          className="rounded-lg bg-white/[0.04] border border-white/[0.08] p-1.5 text-[#A1A1AA] transition hover:border-white/[0.16] hover:text-[#F4F4F6]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <p className="mt-2.5 text-xs leading-relaxed text-[#A1A1AA]">
        {node.summary}
      </p>

      {node.statusNote && (
        <div className="mt-2.5 rounded-xl bg-[#A855F7]/[0.1] border border-[#A855F7]/25 px-3 py-2 text-[11px] leading-snug text-[#E4E4E7]">
          {node.statusNote}
        </div>
      )}

      <div className="mt-3 grid grid-cols-2 gap-2.5 rounded-xl bg-[#08080A]/75 border border-white/[0.06] px-3 py-2.5">
        {node.metrics.map((metric) => (
          <div key={metric.label}>
            <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#71717A]">
              {metric.label}
            </div>
            <div className="mt-0.5 text-xs font-semibold text-[#F4F4F6]">
              {metric.value}
            </div>
          </div>
        ))}
      </div>

      {node.actionTarget && onOpenFeature && (
        <button
          type="button"
          onClick={() => onOpenFeature(node.actionTarget!)}
          className="mt-3 w-full inline-flex items-center justify-center gap-1.5 rounded-xl uai-btn-primary px-3 py-2 text-xs font-semibold"
        >
          <span>{node.actionLabel || `Open ${node.label}`}</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      )}

      {connectedNodes.length > 0 && (
        <div className="mt-3">
          <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#71717A]">
            Linked Nodes
          </div>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {connectedNodes.map((conn) => (
              <button
                key={conn.id}
                type="button"
                onClick={() => onSelectConnected(conn)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.04] border border-white/[0.08] px-2.5 py-1 text-[11px] text-[#E4E4E7] transition hover:border-[#A855F7]/45 hover:text-white"
              >
                <span className="h-1.5 w-1.5 rounded-full shrink-0 bg-[#A855F7]" />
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
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-white/[0.04] border border-white/[0.08] px-3 py-1.5 text-xs font-medium text-[#E4E4E7] transition hover:border-white/[0.16] hover:text-white"
        >
          <Crosshair className="h-3.5 w-3.5" />
          Focus Node
        </button>
        <button
          type="button"
          onClick={onReturnOverview}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white/[0.04] border border-white/[0.08] px-3 py-1.5 text-xs font-medium text-[#E4E4E7] transition hover:border-white/[0.16] hover:text-white"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset
        </button>
      </div>
    </aside>
  );
};
