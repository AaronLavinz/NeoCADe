import { memo } from 'react';
import type { JunctionNode, WireSegment, WireStyle } from '../model/types';

interface WireLayerProps {
  readonly wires: readonly WireSegment[];
  readonly junctions: readonly JunctionNode[];
  readonly selectedIds: readonly string[];
}

function getWireStroke(wire: WireSegment): {
  color: string;
  width: number;
  dash?: string;
} {
  if (wire.style === 'CUSTOM' && wire.customColor) {
    return { color: wire.customColor, width: 1.6 };
  }
  const byStyle: Readonly<
    Record<Exclude<WireStyle, 'CUSTOM'>, { color: string; width: number; dash?: string }>
  > = {
    PHASE: { color: '#7C2D12', width: 1.7 },
    NEUTRAL: { color: '#2563EB', width: 1.6 },
    PE: { color: '#16A34A', width: 1.6, dash: '4 2' },
    DC_POS: { color: '#DC2626', width: 1.7 },
    DC_NEG: { color: '#1E3A8A', width: 1.6 },
  };
  if (wire.style === 'CUSTOM') {
    return { color: '#111827', width: 1.6 };
  }
  return byStyle[wire.style];
}

export const WireLayer = memo(function WireLayer({
  wires,
  junctions,
  selectedIds,
}: WireLayerProps) {
  const selectedSet = new Set(selectedIds);

  return (
    <g className="neocade-wire-layer">
      {wires.map((wire) => {
        const style = getWireStroke(wire);
        const isSelected = selectedSet.has(wire.id);
        return (
          <g key={wire.id} data-wire-id={wire.id}>
            {isSelected && (
              <line
                x1={wire.x1}
                y1={wire.y1}
                x2={wire.x2}
                y2={wire.y2}
                stroke="#3B82F6"
                strokeOpacity={0.35}
                strokeWidth={style.width + 5}
                strokeLinecap="round"
              />
            )}
            <line
              x1={wire.x1}
              y1={wire.y1}
              x2={wire.x2}
              y2={wire.y2}
              stroke={style.color}
              strokeWidth={style.width}
              strokeDasharray={style.dash}
              strokeLinecap="square"
            />
          </g>
        );
      })}

      {junctions.map((j) => {
        const isSelected = selectedSet.has(j.id);
        return (
          <g key={j.id} data-junction-id={j.id}>
            {isSelected && (
              <circle
                cx={j.x}
                cy={j.y}
                r={5.5}
                fill="#3B82F6"
                fillOpacity={0.25}
                stroke="#2563EB"
                strokeWidth={1}
              />
            )}
            <circle
              cx={j.x}
              cy={j.y}
              r={2.6}
              fill="#111827"
              stroke="#FFFFFF"
              strokeWidth={0.5}
            />
          </g>
        );
      })}
    </g>
  );
});
