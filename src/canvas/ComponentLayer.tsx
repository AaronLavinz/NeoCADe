import { memo, type PointerEvent as ReactPointerEvent } from 'react';
import type { ComponentInstance, ComponentSpec } from '../model/types';
import type { ComponentSnapshot, SimulationStepResult } from '../engine';
import { getCatalogEntry } from '../catalog/registry';
import { useSimulationStore } from '../store/simulationStore';
import { getComponentBounds, getDefaultLabelOffset } from './geometry';

function isInteractiveInSimulation(spec: ComponentSpec): boolean {
  const kind = spec.role.kind;
  return kind === 'manual_switch' || kind === 'protection' || kind === 'thermal_relay';
}

interface ComponentItemProps {
  readonly component: ComponentInstance;
  readonly selected: boolean;
  readonly simActive: boolean;
  readonly sim?: ComponentSnapshot;
  readonly simTimeMs: number;
}

const ComponentItem = memo(function ComponentItem({
  component,
  selected,
  simActive,
  sim,
  simTimeMs,
}: ComponentItemProps) {
  const entry = getCatalogEntry(component.type);
  if (!entry) {
    return null;
  }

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

  const handleSimPointerDown = (e: ReactPointerEvent<SVGGElement>) => {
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
        const currentPos = sim?.position3 ?? 0;
        const nextPos: -1 | 0 | 1 =
          currentPos === 0 ? 1 : currentPos === 1 ? -1 : 0;
        simStore.dispatchAction({
          type: 'SET_SWITCH_STATE',
          componentId: component.id,
          position3: nextPos,
        });
      } else {
        simStore.dispatchAction({
          type: 'TOGGLE_SWITCH',
          componentId: component.id,
        });
      }
      return;
    }

    if (role.kind === 'protection') {
      if (role.manualSwitch) {
        simStore.dispatchAction({
          type: 'TOGGLE_BREAKER',
          componentId: component.id,
        });
      } else {
        // Non-manual fuse: click resets if blown/tripped; Shift+click blows pole 0 for phase-loss testing
        const hasBlown = (sim?.blownPoles?.length ?? 0) > 0 || sim?.tripped;
        if (hasBlown) {
          simStore.dispatchAction({
            type: 'RESET_TRIP',
            componentId: component.id,
          });
        } else if (e.shiftKey) {
          simStore.dispatchAction({
            type: 'BLOW_FUSE_POLE',
            componentId: component.id,
            poleIndex: 0,
          });
        }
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

      <g transform={transformParts.join(' ')}>
        {entry.render({
          props: component.props,
          ...(sim !== undefined ? { sim } : {}),
          simTimeMs,
        })}

        {/* Pin terminals */}
        {entry.spec.pins.map((p) => (
          <g key={p.id}>
            <circle cx={p.dx} cy={p.dy} r={1.4} fill="#1E293B" />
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
        {entry.spec.role.kind !== 'source' && component.tag && (
          <text
            x={labelDx}
            y={labelDy}
            textAnchor="end"
            fontSize={8}
            fontWeight={700}
            fill="#0F172A"
            stroke="#FFFFFF"
            strokeWidth={2.5}
            strokeLinejoin="round"
            paintOrder="stroke"
            fontFamily="monospace"
          >
            {component.tag}
          </text>
        )}
      </g>
    </g>
  );
});

interface ComponentLayerProps {
  readonly components: readonly ComponentInstance[];
  readonly selectedIds: readonly string[];
  readonly simActive?: boolean;
  readonly simSnapshot?: SimulationStepResult | null;
}

export const ComponentLayer = memo(function ComponentLayer({
  components,
  selectedIds,
  simActive = false,
  simSnapshot = null,
}: ComponentLayerProps) {
  const selectedSet = new Set(selectedIds);
  const simTimeMs = simSnapshot?.timeMs ?? 0;

  return (
    <g className="neocade-component-layer">
      {components.map((component) => {
        const compSim = simActive ? simSnapshot?.components.get(component.id) : undefined;
        return (
          <ComponentItem
            key={component.id}
            component={component}
            selected={selectedSet.has(component.id)}
            simActive={simActive}
            {...(compSim !== undefined ? { sim: compSim } : {})}
            simTimeMs={simTimeMs}
          />
        );
      })}
    </g>
  );
});
