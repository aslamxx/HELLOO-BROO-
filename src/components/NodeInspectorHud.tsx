import React from 'react';
import { Crosshair, RotateCcw, X, ArrowUpRight, Sparkles } from 'lucide-react';
import type { SpatialNode } from '../types/eon';
import { SPATIAL_NODES } from '../engine/cosmos/formations';

interface NodeInspectorHudProps {
  node: SpatialNode;
  onFocusCloser: (nodeId: string) => void;
  onSelectConnected: (node: SpatialNode) => void;
  onReturnOverview: () => void;
  onClose: () => void;
}

export const NodeInspectorHud: React.FC<NodeInspectorHudProps> = ({
  node,
  onFocusCloser,
  onSelectConnected,
  onReturnOverview,
  onClose,
}) => {
  const connectedNodes = node.connections
    .map((id) => SPATIAL_NODES.find((n) => n.id === id))
    .filter((n): n is SpatialNode => Boolean(n));

  return (
    <aside
      aria-label="Spatial Node Inspector"
      className="pointer-events-auto w-[min(90vw,330px)] rounded-xl border border-[#22D3EE]/35 bg-[#0C0E18]/94 p-4 text-[#F2F5FA] shadow-[0_18px_50px_rgba(0,0,0,0.68)]"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.16em] text-[#8E9BB2]">
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: node.colorHex }}
            />
            <span>{node.cluster}</span>
            <span>·</span>
            <span className={node.dataType === 'factual' ? 'text-[#22D3EE]' : 'text-[#A78BFA]'}>
              {node.dataType === 'factual' ? 'Factual System' : 'Illustrative Field'}
            </span>
          </div>
          <h3 className="mt-1 text-sm font-semibold tracking-wide text-[#F2F5FA]">
            {node.label}
          </h3>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close inspector"
          className="rounded-lg border border-white/10 p-1 text-[#8E9BB2] transition hover:border-[#22D3EE]/40 hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <p className="mt-2.5 text-xs leading-relaxed text-[#C2CCE0]">{node.summary}</p>

      <div className="mt-3 grid grid-cols-2 gap-2 border-y border-white/10 py-2.5">
        {node.metrics.map((metric) => (
          <div key={metric.label}>
            <div className="text-[10px] font-mono uppercase tracking-wider text-[#8E9BB2]">
              {metric.label}
            </div>
            <div className="mt-0.5 text-xs font-medium text-[#22D3EE] tabular-nums">
              {metric.value}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-3 flex items-center justify-between text-[10px] font-mono text-[#8E9BB2] tabular-nums">
        <span>
          XYZ [{node.position[0].toFixed(1)}, {node.position[1].toFixed(1)},{' '}
          {node.position[2].toFixed(1)}]
        </span>
        <span className="inline-flex items-center gap-1 text-[#A78BFA]">
          <Sparkles className="h-3 w-3" />
          {connectedNodes.length} links
        </span>
      </div>

      {connectedNodes.length > 0 && (
        <div className="mt-3">
          <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#8E9BB2]">
            Connected Pathways
          </div>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {connectedNodes.map((conn) => (
              <button
                key={conn.id}
                type="button"
                onClick={() => onSelectConnected(conn)}
                className="inline-flex items-center gap-1 rounded-md border border-white/12 bg-[#141827] px-2 py-1 text-[11px] text-[#D8E1F0] transition hover:border-[#22D3EE]/50 hover:text-[#22D3EE]"
              >
                <span>{conn.label}</span>
                <ArrowUpRight className="h-3 w-3 opacity-70" />
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="mt-3.5 flex items-center gap-2">
        <button
          type="button"
          onClick={() => onFocusCloser(node.id)}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#22D3EE]/45 bg-[#22D3EE]/12 px-3 py-1.5 text-xs font-medium text-[#22D3EE] transition hover:bg-[#22D3EE]/22"
        >
          <Crosshair className="h-3.5 w-3.5" />
          Inspect Mesh
        </button>
        <button
          type="button"
          onClick={onReturnOverview}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-[#141827] px-3 py-1.5 text-xs font-medium text-[#D8E1F0] transition hover:border-white/30 hover:text-white"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Overview
        </button>
      </div>
    </aside>
  );
};
