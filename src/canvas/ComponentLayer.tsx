import { memo } from 'react';
import type { ComponentInstance } from '../model/types';
import { getCatalogEntry } from '../catalog/registry';
import { getComponentBounds, getDefaultLabelOffset } from './geometry';

interface ComponentItemProps {
  readonly component: ComponentInstance;
  readonly selected: boolean;
}

const ComponentItem = memo(function ComponentItem({
  component,
  selected,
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
  const bounds = selected ? getComponentBounds(component) : null;

  return (
    <g data-component-id={component.id}>
      {bounds && (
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

      <g transform={transformParts.join(' ')}>
        {entry.render({ props: component.props })}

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
}

export const ComponentLayer = memo(function ComponentLayer({
  components,
  selectedIds,
}: ComponentLayerProps) {
  const selectedSet = new Set(selectedIds);
  return (
    <g className="neocade-component-layer">
      {components.map((component) => (
        <ComponentItem
          key={component.id}
          component={component}
          selected={selectedSet.has(component.id)}
        />
      ))}
    </g>
  );
});
