import { memo } from 'react';
import type {
  GridPoint,
  Rotation,
  StrokeWeight,
  WireStyle,
  WorldPin,
} from '../model/types';
import { getCatalogEntry } from '../catalog/registry';
import { useUiStore } from '../store/uiStore';
import {
  routeBus3F,
  routeOrthogonalL,
  type WireBendMode,
  type WireTrimPlan,
} from './wiring';
import { normalizeRect, type MarqueeMode, type WireSnapTarget } from './geometry';
import {
  getStrokeWeightConfig,
  scaleStroke,
  scaleSvgStrokeWidth,
} from './strokeWeight';

export interface MarqueePreview {
  readonly start: GridPoint;
  readonly current: GridPoint;
  readonly mode: MarqueeMode;
}

interface WirePreviewRouterProps {
  readonly activeToolKind: 'pan' | 'select' | 'place_component' | 'wire' | 'junction' | 'draw';
  readonly componentType?: string;
  readonly placementRotation: Rotation;
  readonly wireStyle?: WireStyle;
  readonly wireBus3f?: boolean;
  readonly wireStart: GridPoint | null;
  readonly wireBendMode: WireBendMode;
  readonly trimPlan?: WireTrimPlan | null;
  readonly cursorPoint: GridPoint;
  readonly snappedPin: WorldPin | null;
  readonly snappedWire?: WireSnapTarget | null;
  readonly marquee: MarqueePreview | null;
  readonly strokeWeight?: StrokeWeight;
}

const PREVIEW_COLORS: Readonly<Record<WireStyle, string>> = {
  PHASE: '#A0522D',
  NEUTRAL: '#2563EB',
  PE: '#16A34A',
  DC_POS: '#DC2626',
  DC_NEG: '#1E3A8A',
  CUSTOM: '#111827',
};

const BUS_3F_COLORS = ['#B91C1C', '#B45309', '#6D28D9'] as const;

export const WirePreviewRouter = memo(function WirePreviewRouter({
  activeToolKind,
  componentType,
  placementRotation,
  wireStyle = 'PHASE',
  wireBus3f = false,
  wireStart,
  wireBendMode,
  trimPlan = null,
  cursorPoint,
  snappedPin,
  snappedWire = null,
  marquee,
  strokeWeight = 'thin',
}: WirePreviewRouterProps) {
  const activeColor = useUiStore((s) => s.activeColor);
  const { strokeScale, junctionRadius } = getStrokeWeightConfig(strokeWeight);
  const ghostEntry =
    activeToolKind === 'place_component' && componentType
      ? getCatalogEntry(componentType)
      : undefined;

  const previewLines =
    activeToolKind === 'wire' && wireStart
      ? wireBus3f
        ? routeBus3F(wireStart, cursorPoint, wireBendMode)
        : routeOrthogonalL(wireStart, cursorPoint, wireBendMode)
      : [];

  const snapPoint = snappedPin ?? (!trimPlan ? snappedWire : null);

  return (
    <g className="neocade-preview-layer" pointerEvents="none">
      {/* Pin / wire magnet snap halo (green circle) */}
      {snapPoint && (activeToolKind === 'wire' || activeToolKind === 'junction') && (
        <g>
          <circle
            cx={snapPoint.x}
            cy={snapPoint.y}
            r={5.5}
            fill="#22C55E"
            fillOpacity={0.2}
            stroke="#16A34A"
            strokeWidth={1.4}
          />
          <circle cx={snapPoint.x} cy={snapPoint.y} r={1.8} fill="#15803D" />
        </g>
      )}

      {/* Orthogonal L or 3-Phase Bus live wire preview (or backtrack trim preview) */}
      {activeToolKind === 'wire' && wireStart && (
        <g>
          <circle
            cx={wireStart.x}
            cy={wireStart.y}
            r={2.8}
            fill={trimPlan ? '#DC2626' : '#15803D'}
            stroke="#FFFFFF"
            strokeWidth={0.8}
          />
          {trimPlan ? (
            <g>
              <line
                x1={trimPlan.start.x}
                y1={trimPlan.start.y}
                x2={trimPlan.newEnd.x}
                y2={trimPlan.newEnd.y}
                stroke="#EF4444"
                strokeWidth={3.2}
                strokeDasharray="3 2"
                strokeOpacity={0.9}
                strokeLinecap="round"
              />
              <circle
                cx={trimPlan.newEnd.x}
                cy={trimPlan.newEnd.y}
                r={3.2}
                fill="#FFFFFF"
                stroke="#DC2626"
                strokeWidth={1.6}
              />
            </g>
          ) : (
            previewLines.map((line, idx) => {
              const strokeColor = wireBus3f
                ? (BUS_3F_COLORS[Math.floor(idx / (previewLines.length / 3 || 1)) % 3] ?? '#A0522D')
                : wireStyle === 'CUSTOM'
                  ? activeColor
                  : PREVIEW_COLORS[wireStyle];
              const isPe = !wireBus3f && wireStyle === 'PE';
              const previewWidth = scaleStroke(1.8, strokeScale);
              return (
                <g key={`${line.x1},${line.y1}-${line.x2},${line.y2}-${idx}`}>
                  {isPe && (
                    <line
                      x1={line.x1}
                      y1={line.y1}
                      x2={line.x2}
                      y2={line.y2}
                      stroke="#EAB308"
                      strokeWidth={previewWidth}
                      strokeOpacity={0.85}
                      strokeLinecap="butt"
                    />
                  )}
                  <line
                    x1={line.x1}
                    y1={line.y1}
                    x2={line.x2}
                    y2={line.y2}
                    stroke={strokeColor}
                    strokeWidth={previewWidth}
                    strokeDasharray={isPe ? '4.5 1.5' : '5 3'}
                    strokeOpacity={0.85}
                    strokeLinecap={isPe ? 'butt' : 'square'}
                  />
                </g>
              );
            })
          )}
        </g>
      )}

      {/* Junction tool cursor preview */}
      {activeToolKind === 'junction' && (
        <circle
          cx={cursorPoint.x}
          cy={cursorPoint.y}
          r={junctionRadius + 0.5}
          fill="#111827"
          fillOpacity={0.65}
          stroke="#16A34A"
          strokeWidth={1}
        />
      )}

      {/* Ghost component placement preview */}
      {ghostEntry && (
        <g
          transform={`translate(${cursorPoint.x} ${cursorPoint.y})${
            placementRotation !== 0 ? ` rotate(${placementRotation})` : ''
          }`}
          opacity={0.62}
        >
          {scaleSvgStrokeWidth(ghostEntry.render({}), strokeScale)}
          {ghostEntry.spec.pins.map((p) => (
            <circle
              key={p.id}
              cx={p.dx}
              cy={p.dy}
              r={1.8}
              fill="#16A34A"
            />
          ))}
        </g>
      )}

      {/* Marquee selection box (L->R blue solid = contain, R->L green dashed = intersect) */}
      {marquee && (() => {
        const rect = normalizeRect(
          marquee.start.x,
          marquee.start.y,
          marquee.current.x,
          marquee.current.y
        );
        const isContain = marquee.mode === 'contain';
        return (
          <rect
            x={rect.minX}
            y={rect.minY}
            width={Math.max(0.5, rect.maxX - rect.minX)}
            height={Math.max(0.5, rect.maxY - rect.minY)}
            fill={isContain ? '#3B82F6' : '#22C55E'}
            fillOpacity={0.12}
            stroke={isContain ? '#2563EB' : '#16A34A'}
            strokeWidth={1.1}
            strokeDasharray={isContain ? undefined : '4 2'}
          />
        );
      })()}
    </g>
  );
});
