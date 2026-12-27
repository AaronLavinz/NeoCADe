import { memo, useEffect, useMemo, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { getFusiblePoleIndices } from '../model/componentSpecs';
import type { TranslationKey } from '../i18n';
import type {
  ComponentInstance,
  ComponentSpec,
  SheetFormat,
  StrokeWeight,
} from '../model/types';
import type { ComponentSnapshot, SimulationStepResult } from '../engine';
import { getCatalogEntry } from '../catalog/registry';
import {
  TAG_TRACK_PALETTE,
  normalizeTrackTag,
  useSimulationStore,
  type TagTrackColor,
} from '../store/simulationStore';
import {
  computeCrossReferences,
  type CrossReferenceEntry,
} from './crossReferences';
import { getComponentBounds, getDefaultLabelOffset } from './geometry';
import { getStrokeWeightConfig, scaleSvgStrokeWidth } from './strokeWeight';

export const FUSE_HOVER_HINT_DELAY_MS = 500;

export interface FuseHoverHintPayload {
  readonly element: Element;
  readonly tag: string;
  readonly labelKey: TranslationKey;
  readonly fusiblePoleCount: number;
}

function isInteractiveInSimulation(spec: ComponentSpec): boolean {
  const kind = spec.role.kind;
  return (
    kind === 'manual_switch' ||
    kind === 'protection' ||
    kind === 'thermal_relay' ||
    (kind === 'electronic_relay' && spec.role.relayKind === 'photo_barrier_3w') ||
    (kind === 'coil' && spec.role.coilKind === 'pulse_counter')
  );
}

function isTagActiveInSimulation(
  spec: ComponentSpec,
  sim: ComponentSnapshot | undefined
): boolean {
  if (!sim) {
    return false;
  }
  switch (spec.role.kind) {
    case 'coil':
      return (
        sim.energized === true ||
        sim.closed === true ||
        sim.timer?.timedActive === true ||
        sim.timer?.armed === true
      );
    case 'power_drive':
      return sim.drive !== undefined && sim.drive.direction !== 'STOP';
    case 'phase_relay':
      return sim.phaseStatus === 'OK';
    case 'indicator':
      return sim.energized === true;
    case 'thermal_relay':
      return sim.thermal?.tripped === true;
    case 'protection':
      return sim.tripped === true || (sim.blownPoles?.length ?? 0) > 0;
    case 'manual_switch':
      return sim.actuated === true;
    case 'motor':
      return sim.energized === true || (sim.motor !== undefined && sim.motor.state !== 'STOPPED');
    case 'slave_contact':
      return sim.energized === true;
    default:
      return false;
  }
}

interface ComponentItemProps {
  readonly component: ComponentInstance;
  readonly selected: boolean;
  readonly simActive: boolean;
  readonly sim?: ComponentSnapshot;
  readonly simTimeMs: number;
  readonly trackColor?: TagTrackColor;
  readonly hoverPreview: boolean;
  readonly crossRefs?: readonly CrossReferenceEntry[];
  readonly strokeWeight: StrokeWeight;
  readonly onHoverHintShow?: (payload: FuseHoverHintPayload) => void;
  readonly onHoverHintHide?: () => void;
}

function resolveClickedFusePole(
  spec: ComponentSpec,
  e: ReactPointerEvent<SVGGElement>,
  symbolGroup: SVGGElement | null
): number {
  const fusiblePoles = getFusiblePoleIndices(spec);
  if (fusiblePoles.length <= 1 || spec.role.kind !== 'protection') {
    return fusiblePoles[0] ?? 0;
  }

  const ctm = symbolGroup?.getScreenCTM();
  if (!ctm) {
    return fusiblePoles[0] ?? 0;
  }

  const inv = ctm.inverse();
  const localX = inv.a * e.clientX + inv.c * e.clientY + inv.e;

  let bestPole = fusiblePoles[0] ?? 0;
  let bestDist = Number.POSITIVE_INFINITY;
  for (const poleIdx of fusiblePoles) {
    const polePins = spec.role.poles[poleIdx];
    const topPinId = polePins?.[0];
    const pin =
      topPinId !== undefined
        ? spec.pins.find((p) => p.id === topPinId)
        : undefined;
    if (!pin) {
      continue;
    }
    const dist = Math.abs(localX - pin.dx);
    if (dist < bestDist) {
      bestDist = dist;
      bestPole = poleIdx;
    }
  }
  return bestPole;
}

const ComponentItem = memo(function ComponentItem({
  component,
  selected,
  simActive,
  sim,
  simTimeMs,
  trackColor,
  hoverPreview,
  crossRefs,
  strokeWeight,
  onHoverHintShow,
  onHoverHintHide,
}: ComponentItemProps) {
  const symbolGroupRef = useRef<SVGGElement | null>(null);
  const hoverTimerRef = useRef<number | null>(null);
  const hintVisibleRef = useRef(false);
  const entry = getCatalogEntry(component.type);

  const clearHoverHint = () => {
    if (hoverTimerRef.current !== null) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    if (hintVisibleRef.current) {
      hintVisibleRef.current = false;
      onHoverHintHide?.();
    }
  };

  useEffect(() => {
    return () => {
      if (hoverTimerRef.current !== null) {
        window.clearTimeout(hoverTimerRef.current);
        hoverTimerRef.current = null;
      }
      if (hintVisibleRef.current) {
        hintVisibleRef.current = false;
        onHoverHintHide?.();
      }
    };
  }, [onHoverHintHide]);

  useEffect(() => {
    if (!simActive) {
      if (hoverTimerRef.current !== null) {
        window.clearTimeout(hoverTimerRef.current);
        hoverTimerRef.current = null;
      }
      if (hintVisibleRef.current) {
        hintVisibleRef.current = false;
        onHoverHintHide?.();
      }
    }
  }, [simActive, onHoverHintHide]);

  if (!entry) {
    return null;
  }

  const { strokeScale, pinRadius } = getStrokeWeightConfig(strokeWeight);

  const transformParts = [
    `translate(${component.position.x} ${component.position.y})`,
    component.rotation !== 0 ? `rotate(${component.rotation})` : '',
    component.mirrorX ? 'scale(-1 1)' : '',
  ].filter(Boolean);

  const defaultLabel = getDefaultLabelOffset(entry.spec);
  const labelDx = component.labelOffset?.dx ?? defaultLabel.dx;
  const labelDy = component.labelOffset?.dy ?? defaultLabel.dy;
  const bounds = getComponentBounds(component);
  const interactive = simActive && isInteractiveInSimulation(entry.spec);
  const isManualFuse =
    entry.spec.role.kind === 'protection' && !entry.spec.role.manualSwitch;
  const fusiblePoleCount = isManualFuse
    ? getFusiblePoleIndices(entry.spec).length
    : 0;
  const showFuseHoverHint =
    simActive && isManualFuse && onHoverHintShow !== undefined;

  const handleSimPointerEnter = (e: ReactPointerEvent<SVGGElement>) => {
    if (!showFuseHoverHint) {
      return;
    }
    if (hoverTimerRef.current !== null) {
      window.clearTimeout(hoverTimerRef.current);
    }
    const target = e.currentTarget;
    hoverTimerRef.current = window.setTimeout(() => {
      hoverTimerRef.current = null;
      hintVisibleRef.current = true;
      onHoverHintShow({
        element: target,
        tag: component.tag || entry.spec.defaultTag,
        labelKey: entry.labelKey,
        fusiblePoleCount,
      });
    }, FUSE_HOVER_HINT_DELAY_MS);
  };

  const handleSimPointerLeave = () => {
    if (!isManualFuse) {
      return;
    }
    clearHoverHint();
  };

  const handleSimPointerDown = (e: ReactPointerEvent<SVGGElement>) => {
    clearHoverHint();
    if (!interactive || e.button !== 0) {
      return;
    }
    e.stopPropagation();

    const simStore = useSimulationStore.getState();
    const role = entry.spec.role;

    if (role.kind === 'manual_switch') {
      if (role.momentary) {
        e.currentTarget.setPointerCapture(e.pointerId);
        simStore.pressComponent(component.id);
      } else if (role.threePosition) {
        if (role.threePositionMode === 'all_active') {
          const currentPos = sim?.position3 ?? -1;
          const nextPos: -1 | 0 | 1 =
            currentPos === -1 ? 0 : currentPos === 0 ? 1 : -1;
          simStore.dispatchAction({
            type: 'SET_SWITCH_STATE',
            componentId: component.id,
            position3: nextPos,
          });
        } else {
          const currentPos = sim?.position3 ?? 0;
          const nextPos: -1 | 0 | 1 =
            currentPos === 0 ? 1 : currentPos === 1 ? -1 : 0;
          simStore.dispatchAction({
            type: 'SET_SWITCH_STATE',
            componentId: component.id,
            position3: nextPos,
          });
        }
      } else {
        simStore.dispatchAction({
          type: 'TOGGLE_SWITCH',
          componentId: component.id,
        });
      }
      return;
    }

    if (role.kind === 'electronic_relay' && role.relayKind === 'photo_barrier_3w') {
      simStore.dispatchAction({
        type: 'TOGGLE_SWITCH',
        componentId: component.id,
      });
      return;
    }

    if (role.kind === 'coil' && role.coilKind === 'pulse_counter') {
      simStore.dispatchAction({
        type: 'RESET_COUNTER',
        componentId: component.id,
      });
      return;
    }

    if (role.kind === 'protection') {
      if (role.manualSwitch) {
        simStore.dispatchAction({
          type: 'TOGGLE_BREAKER',
          componentId: component.id,
        });
      } else if (e.shiftKey) {
        // Shift+click toggles all fusible poles at once
        simStore.dispatchAction({
          type: 'TOGGLE_FUSE_ALL',
          componentId: component.id,
        });
      } else {
        // Normal click toggles the specific clicked pole
        const poleIndex = resolveClickedFusePole(
          entry.spec,
          e,
          symbolGroupRef.current
        );
        simStore.dispatchAction({
          type: 'TOGGLE_FUSE_POLE',
          componentId: component.id,
          poleIndex,
        });
      }
      return;
    }

    if (role.kind === 'thermal_relay') {
      const isTripped = sim?.thermal?.tripped ?? false;
      simStore.dispatchAction({
        type: isTripped ? 'RESET_THERMAL' : 'TRIP_THERMAL',
        componentId: component.id,
      });
    }
  };

  const handleSimPointerUp = (e: ReactPointerEvent<SVGGElement>) => {
    if (!interactive) {
      return;
    }
    if (entry.spec.role.kind === 'manual_switch' && entry.spec.role.momentary) {
      e.stopPropagation();
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      useSimulationStore.getState().releaseComponent(component.id);
    }
  };

  return (
    <g
      data-component-id={component.id}
      onPointerDown={interactive ? handleSimPointerDown : undefined}
      onPointerUp={interactive ? handleSimPointerUp : undefined}
      onPointerCancel={interactive ? handleSimPointerUp : undefined}
      onPointerEnter={showFuseHoverHint ? handleSimPointerEnter : undefined}
      onPointerLeave={showFuseHoverHint ? handleSimPointerLeave : undefined}
      style={interactive ? { cursor: 'pointer' } : undefined}
    >
      {selected && !simActive && (
        <rect
          x={bounds.minX}
          y={bounds.minY}
          width={bounds.maxX - bounds.minX}
          height={bounds.maxY - bounds.minY}
          rx={3}
          fill="#3B82F6"
          fillOpacity={0.09}
          stroke="#2563EB"
          strokeWidth={1}
          strokeDasharray="3 2"
        />
      )}

      {/* Interactive hit-area highlight in live simulation */}
      {interactive && (
        <rect
          x={bounds.minX - 2}
          y={bounds.minY - 2}
          width={bounds.maxX - bounds.minX + 4}
          height={bounds.maxY - bounds.minY + 4}
          rx={4}
          fill="#10B981"
          fillOpacity={0.05}
          stroke="#10B981"
          strokeOpacity={0.35}
          strokeWidth={0.8}
          strokeDasharray="2 2"
        />
      )}

      <g ref={symbolGroupRef} transform={transformParts.join(' ')}>
        {scaleSvgStrokeWidth(
          entry.render({
            props: component.props,
            ...(sim !== undefined ? { sim } : {}),
            simTimeMs,
            ...(trackColor !== undefined ? { trackColor } : {}),
          }),
          strokeScale
        )}

        {/* Pin terminals */}
        {entry.spec.pins.map((p) => (
          <g key={p.id}>
            <circle cx={p.dx} cy={p.dy} r={pinRadius} fill="#1E293B" />
            {entry.spec.role.kind !== 'source' && (
              <text
                x={p.dx + 2.5}
                y={p.dy < 0 ? p.dy + 6 : p.dy - 2.5}
                fontSize={5.5}
                fill="#475569"
                fontFamily="monospace"
              >
                {p.label}
              </text>
            )}
          </g>
        ))}

        {/* IEC 81346 Reference Designator */}
        {entry.spec.role.kind !== 'source' && component.tag && (() => {
          const tagActive = simActive && isTagActiveInSimulation(entry.spec, sim);
          const showBadge = trackColor !== undefined || hoverPreview;
          const badgeWidth = Math.max(14, component.tag.length * 4.9 + 5);
          const badgeHeight = 11;
          const badgeX = labelDx + 2.5 - badgeWidth;
          const badgeY = labelDy - 8.2;
          const isFilled = trackColor !== undefined && tagActive;

          const handleTagPointerDown = (e: ReactPointerEvent<SVGGElement>) => {
            if (e.button !== 0) {
              return;
            }
            e.stopPropagation();
            useSimulationStore.getState().toggleTagTrack(component.tag);
          };

          const handleTagPointerUp = (e: ReactPointerEvent<SVGGElement>) => {
            e.stopPropagation();
          };

          const handleTagEnter = () => {
            useSimulationStore.getState().setHoveredTag(component.tag);
          };

          const handleTagLeave = () => {
            useSimulationStore.getState().setHoveredTag(null);
          };

          return (
            <g
              data-component-tag={component.tag}
              onPointerDown={handleTagPointerDown}
              onPointerUp={handleTagPointerUp}
              onPointerEnter={handleTagEnter}
              onPointerLeave={handleTagLeave}
              style={{ cursor: 'pointer' }}
            >
              {showBadge && (
                <rect
                  x={badgeX}
                  y={badgeY}
                  width={badgeWidth}
                  height={badgeHeight}
                  rx={2.5}
                  fill={
                    trackColor !== undefined
                      ? isFilled
                        ? trackColor.stroke
                        : trackColor.softBg
                      : '#F1F5F9'
                  }
                  stroke={trackColor !== undefined ? trackColor.stroke : '#64748B'}
                  strokeWidth={trackColor !== undefined ? 1.1 : 0.8}
                  strokeDasharray={trackColor !== undefined ? undefined : '2 1.5'}
                />
              )}
              <text
                x={labelDx}
                y={labelDy}
                textAnchor="end"
                fontSize={8}
                fontWeight={700}
                fill={isFilled ? '#FFFFFF' : '#0F172A'}
                stroke={showBadge ? 'none' : '#FFFFFF'}
                strokeWidth={showBadge ? 0 : 2.5}
                strokeLinejoin="round"
                paintOrder="stroke"
                fontFamily="monospace"
              >
                {component.tag}
              </text>
            </g>
          );
        })()}
      </g>

      {/* Automatic IEC 61082 cross-reference table below master coils */}
      {crossRefs && crossRefs.length > 0 && (
        <g
          className="neocade-cross-ref"
          transform={`translate(${component.position.x} ${component.position.y + (entry.spec.role.kind === 'phase_relay' ? 37 : 27)})`}
          pointerEvents="none"
        >
          {crossRefs.slice(0, 6).map((ref, idx) => {
            const rowY = idx * 7.5;
            const kindLabel =
              ref.contactKind === 'POWER'
                ? '3P'
                : ref.contactKind === 'NC'
                  ? 'NC'
                  : 'NA';
            const kindColor =
              ref.contactKind === 'NC'
                ? '#B91C1C'
                : ref.contactKind === 'POWER'
                  ? '#1D4ED8'
                  : '#15803D';
            return (
              <g key={`${ref.componentId}-${ref.pinsLabel}-${idx}`} transform={`translate(0 ${rowY})`}>
                <text
                  x={0}
                  y={0}
                  textAnchor="middle"
                  fontSize={5.4}
                  fontWeight={600}
                  fontFamily="monospace"
                  fill="#334155"
                  stroke="#FFFFFF"
                  strokeWidth={2}
                  paintOrder="stroke"
                >
                  <tspan fill={kindColor}>{kindLabel}</tspan>
                  <tspan>{` ${ref.pinsLabel}/${ref.zone}`}</tspan>
                </text>
              </g>
            );
          })}
          {crossRefs.length > 6 && (
            <text
              x={0}
              y={6 * 7.5}
              textAnchor="middle"
              fontSize={5}
              fontFamily="monospace"
              fill="#64748B"
            >
              {`+${crossRefs.length - 6}`}
            </text>
          )}
        </g>
      )}
    </g>
  );
});

interface ComponentLayerProps {
  readonly components: readonly ComponentInstance[];
  readonly selectedIds: readonly string[];
  readonly simActive?: boolean;
  readonly simSnapshot?: SimulationStepResult | null;
  readonly sheetFormat?: SheetFormat;
  readonly showCrossReferences?: boolean;
  readonly strokeWeight?: StrokeWeight;
  readonly onHoverHintShow?: (payload: FuseHoverHintPayload) => void;
  readonly onHoverHintHide?: () => void;
}

export const ComponentLayer = memo(function ComponentLayer({
  components,
  selectedIds,
  simActive = false,
  simSnapshot = null,
  sheetFormat = 'A4_LANDSCAPE',
  showCrossReferences = false,
  strokeWeight = 'thin',
  onHoverHintShow,
  onHoverHintHide,
}: ComponentLayerProps) {
  const selectedSet = new Set(selectedIds);
  const simTimeMs = simSnapshot?.timeMs ?? 0;
  const trackedTags = useSimulationStore((s) => s.trackedTags);
  const hoveredTag = useSimulationStore((s) => s.hoveredTag);

  const crossRefsByMaster = useMemo(() => {
    if (!showCrossReferences) {
      return null;
    }
    return computeCrossReferences(components, sheetFormat);
  }, [components, sheetFormat, showCrossReferences]);

  return (
    <g className="neocade-component-layer">
      {components.map((component) => {
        const compSim = simActive ? simSnapshot?.components.get(component.id) : undefined;
        const normTag = component.tag ? normalizeTrackTag(component.tag) : '';
        const colorIdx = normTag ? trackedTags[normTag] : undefined;
        const trackColor =
          colorIdx !== undefined ? TAG_TRACK_PALETTE[colorIdx % TAG_TRACK_PALETTE.length] : undefined;
        const hoverPreview = normTag !== '' && hoveredTag === normTag;
        const crossRefs = crossRefsByMaster?.get(component.id);
        return (
          <ComponentItem
            key={component.id}
            component={component}
            selected={selectedSet.has(component.id)}
            simActive={simActive}
            {...(compSim !== undefined ? { sim: compSim } : {})}
            simTimeMs={simTimeMs}
            {...(trackColor !== undefined ? { trackColor } : {})}
            hoverPreview={hoverPreview}
            {...(crossRefs !== undefined ? { crossRefs } : {})}
            strokeWeight={strokeWeight}
            {...(onHoverHintShow !== undefined ? { onHoverHintShow } : {})}
            {...(onHoverHintHide !== undefined ? { onHoverHintHide } : {})}
          />
        );
      })}
    </g>
  );
});
