import { memo } from 'react';
import type {
  JunctionNode,
  Potential,
  StrokeWeight,
  WireSegment,
  WireStyle,
} from '../model/types';
import type { SimulationStepResult } from '../engine';
import type { LooseWireEndpoint } from './wiring';
import { getStrokeWeightConfig, scaleStroke } from './strokeWeight';

interface WireLayerProps {
  readonly wires: readonly WireSegment[];
  readonly junctions: readonly JunctionNode[];
  readonly selectedIds: readonly string[];
  readonly looseEndpoints?: readonly LooseWireEndpoint[];
  readonly onExtendEndpoint?: (endpoint: LooseWireEndpoint) => void;
  readonly simActive?: boolean;
  readonly simSnapshot?: SimulationStepResult | null;
  readonly strokeWeight?: StrokeWeight;
}

interface WireStrokeSpec {
  readonly color: string;
  readonly width: number;
  readonly dash?: string;
  readonly secondaryColor?: string;
  readonly fault?: boolean;
}

function getEditWireStroke(wire: WireSegment): WireStrokeSpec {
  if (wire.style === 'CUSTOM' && wire.customColor) {
    return { color: wire.customColor, width: 1.6 };
  }
  const byStyle: Readonly<
    Record<Exclude<WireStyle, 'CUSTOM'>, WireStrokeSpec>
  > = {
    PHASE: { color: '#A0522D', width: 1.7 },
    NEUTRAL: { color: '#2563EB', width: 1.6 },
    PE: { color: '#16A34A', secondaryColor: '#EAB308', width: 1.6, dash: '4.5 1.5' },
    DC_POS: { color: '#DC2626', width: 1.7 },
    DC_NEG: { color: '#1E3A8A', width: 1.6 },
  };
  if (wire.style === 'CUSTOM') {
    return { color: '#111827', width: 1.6 };
  }
  return byStyle[wire.style];
}

function getSimWireStroke(
  potentials: readonly Potential[] | undefined,
  isFaulted: boolean
): WireStrokeSpec {
  if (isFaulted) {
    return { color: '#EF4444', width: 3.5, fault: true };
  }
  if (!potentials || potentials.length === 0) {
    return { color: '#6B7280', width: 1.4 };
  }

  // Priority order for active potentials (SPEC.md §6.7)
  if (potentials.includes('L1')) {
    return { color: '#DC2626', width: 2.2 };
  }
  if (potentials.includes('L2')) {
    return { color: '#D97706', width: 2.2 };
  }
  if (potentials.includes('L3')) {
    return { color: '#7C3AED', width: 2.2 };
  }
  if (potentials.includes('DC_POS')) {
    return { color: '#E11D48', width: 2.2 };
  }
  if (potentials.includes('N')) {
    return { color: '#2563EB', width: 2.0 };
  }
  if (potentials.includes('DC_NEG')) {
    return { color: '#1E3A8A', width: 2.0 };
  }
  if (potentials.includes('PE')) {
    return { color: '#16A34A', secondaryColor: '#EAB308', width: 2.0, dash: '4.5 1.5' };
  }

  return { color: '#6B7280', width: 1.4 };
}

export const WireLayer = memo(function WireLayer({
  wires,
  junctions,
  selectedIds,
  looseEndpoints = [],
  onExtendEndpoint,
  simActive = false,
  simSnapshot = null,
  strokeWeight = 'thin',
}: WireLayerProps) {
  const selectedSet = new Set(selectedIds);
  const { strokeScale, junctionRadius } = getStrokeWeightConfig(strokeWeight);

  return (
    <g className="neocade-wire-layer">
      {wires.map((wire) => {
        const isFaulted = simActive && Boolean(simSnapshot?.wireFaulted.has(wire.id));
        const potentials = simActive ? simSnapshot?.wirePotentials.get(wire.id) : undefined;
        const style = simActive
          ? getSimWireStroke(potentials, isFaulted)
          : getEditWireStroke(wire);
        const scaledWidth = scaleStroke(style.width, strokeScale);
        const isSelected = !simActive && selectedSet.has(wire.id);

        return (
          <g key={wire.id} data-wire-id={wire.id}>
            {style.fault && (
              <line
                x1={wire.x1}
                y1={wire.y1}
                x2={wire.x2}
                y2={wire.y2}
                stroke="#EF4444"
                strokeWidth={scaleStroke(8, strokeScale)}
                strokeLinecap="round"
                className="neocade-fault-halo"
              />
            )}
            {isSelected && (
              <line
                x1={wire.x1}
                y1={wire.y1}
                x2={wire.x2}
                y2={wire.y2}
                stroke="#3B82F6"
                strokeOpacity={0.35}
                strokeWidth={scaledWidth + 5}
                strokeLinecap="round"
              />
            )}
            {style.secondaryColor && (
              <line
                x1={wire.x1}
                y1={wire.y1}
                x2={wire.x2}
                y2={wire.y2}
                stroke={style.secondaryColor}
                strokeWidth={scaledWidth}
                strokeLinecap="butt"
              />
            )}
            <line
              x1={wire.x1}
              y1={wire.y1}
              x2={wire.x2}
              y2={wire.y2}
              stroke={style.color}
              strokeWidth={scaledWidth}
              strokeDasharray={style.dash}
              strokeLinecap={style.secondaryColor ? 'butt' : 'square'}
            />
          </g>
        );
      })}

      {junctions.map((j) => {
        const isSelected = !simActive && selectedSet.has(j.id);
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
              r={junctionRadius}
              fill="#111827"
              stroke="#FFFFFF"
              strokeWidth={scaleStroke(0.5, strokeScale)}
            />
          </g>
        );
      })}

      {!simActive &&
        onExtendEndpoint &&
        looseEndpoints.map((ep) => {
          const handleColor =
            ep.style === 'CUSTOM' && ep.customColor
              ? ep.customColor
              : getEditWireStroke({
                  id: ep.wireId,
                  x1: 0,
                  y1: 0,
                  x2: 10,
                  y2: 0,
                  style: ep.style,
                }).color;
          return (
            <g
              key={`loose-${ep.wireId}-${ep.x}-${ep.y}`}
              data-loose-endpoint={`${ep.wireId}:${ep.x},${ep.y}`}
              className="group cursor-crosshair"
              onPointerDown={(e) => {
                if (e.button !== 0) {
                  return;
                }
                e.stopPropagation();
                e.preventDefault();
                onExtendEndpoint(ep);
              }}
            >
              {/* Larger invisible hit target for easy clicking */}
              <circle cx={ep.x} cy={ep.y} r={7.5} fill="transparent" />
              <circle
                cx={ep.x}
                cy={ep.y}
                r={5.2}
                fill="#3B82F6"
                fillOpacity={0.18}
                className="transition-all group-hover:fill-opacity-35"
              />
              <circle
                cx={ep.x}
                cy={ep.y}
                r={3.2}
                fill="#FFFFFF"
                stroke={handleColor}
                strokeWidth={1.6}
                className="transition-transform group-hover:scale-110"
                style={{ transformOrigin: `${ep.x}px ${ep.y}px` }}
              />
            </g>
          );
        })}
    </g>
  );
});
