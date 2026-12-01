import React from 'react';
import { ArrowRight, Crosshair, RotateCcw, X, ArrowUpRight } from 'lucide-react';
import type { SpatialNode } from '../types/eon';
import { SPATIAL_NODES } from '../engine/cosmos/formations';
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
        SPATIAL_NODES.find((n) => n.id === id) ?? SYNAPTIC_NEBULA_NODES.find((n) => n.id === id)
    )
    .filter((n): n is SpatialNode => Boolean(n));

  return (
    <aside
      aria-label="Orb Feature Guide"
      className="pointer-events-auto w-[min(90vw,330px)] rounded-xl border bg-[#0C0E18]/96 p-4 text-[#F2F5FA] shadow-[0_18px_50px_rgba(0,0,0,0.68)]"
      style={{ borderColor: `${node.colorHex}55` }}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-medium text-[#A8B4CA]">
            <span
              className="h-2.5 w-2.5 rounded-full shrink-0"
              style={{ backgroundColor: node.colorHex }}
            />
            <span>{node.cluster}</span>
          </div>
          <h3 className="mt-1 text-base font-semibold tracking-tight text-[#F2F5FA]">
            {node.label}
          </h3>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close feature guide"
          title="Close"
          className="rounded-lg border border-white/10 p-1 text-[#8E9BB2] transition hover:border-white/30 hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <p className="mt-2.5 text-xs leading-relaxed text-[#CBD5E7]">{node.summary}</p>

      <div className="mt-3 grid grid-cols-2 gap-2.5 border-y border-white/10 py-2.5">
        {node.metrics.map((metric) => (
          <div key={metric.label}>
            <div className="text-[10px] font-medium uppercase tracking-wider text-[#8E9BB2]">
              {metric.label}
            </div>
            <div
              className="mt-0.5 text-xs font-semibold"
              style={{ color: node.colorHex }}
            >
              {metric.value}
            </div>
          </div>
        ))}
      </div>

      {node.actionTarget && onOpenFeature && (
        <button
          type="button"
          onClick={() => onOpenFeature(node.actionTarget!)}
          className="mt-3 w-full inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-[#05060B] transition hover:brightness-110"
          style={{ backgroundColor: node.colorHex }}
        >
          <span>{node.actionLabel || `Open ${node.label}`}</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      )}

      {connectedNodes.length > 0 && (
        <div className="mt-3">
          <div className="text-[10px] font-medium uppercase tracking-wider text-[#8E9BB2]">
            Related Tools
          </div>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {connectedNodes.map((conn) => (
              <button
                key={conn.id}
                type="button"
                onClick={() => onSelectConnected(conn)}
                className="inline-flex items-center gap-1.5 rounded-md border border-white/12 bg-[#141827] px-2 py-1 text-[11px] text-[#D8E1F0] transition hover:border-white/35 hover:text-white"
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
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-[#141827] px-3 py-1.5 text-xs font-medium text-[#D8E1F0] transition hover:border-white/35 hover:text-white"
        >
          <Crosshair className="h-3.5 w-3.5" />
          Zoom to Orb
        </button>
        <button
          type="button"
          onClick={onReturnOverview}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-[#141827] px-3 py-1.5 text-xs font-medium text-[#D8E1F0] transition hover:border-white/35 hover:text-white"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset View
        </button>
      </div>
    </aside>
  );
};
