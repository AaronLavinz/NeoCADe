import { memo } from 'react';
import type { GraphicAnnotation, StrokeWeight } from '../model/types';
import { getAnnotationBounds } from './geometry';
import { getStrokeWeightConfig, scaleStroke } from './strokeWeight';

interface AnnotationLayerProps {
  readonly annotations: readonly GraphicAnnotation[];
  readonly selectedIds?: readonly string[];
  readonly simActive?: boolean;
  readonly strokeWeight?: StrokeWeight;
}

export const AnnotationLayer = memo(function AnnotationLayer({
  annotations,
  selectedIds = [],
  simActive = false,
  strokeWeight = 'normal',
}: AnnotationLayerProps) {
  const selectedSet = new Set(selectedIds);
  const { strokeScale } = getStrokeWeightConfig(strokeWeight);

  return (
    <g className="neocade-annotation-layer">
      {annotations.map((ann) => {
        const selected = !simActive && selectedSet.has(ann.id);
        const bounds = selected ? getAnnotationBounds(ann) : null;

        if (ann.kind === 'text') {
          const lines = ann.text.split('\n');
          return (
            <g key={ann.id} data-annotation-id={ann.id}>
              {bounds && (
                <rect
                  data-neocade-selection="true"
                  className="neocade-no-print"
                  x={bounds.minX - 2}
                  y={bounds.minY - 1}
                  width={bounds.maxX - bounds.minX + 4}
                  height={bounds.maxY - bounds.minY + 2}
                  rx={2}
                  fill="#3B82F6"
                  fillOpacity={0.07}
                  stroke="#2563EB"
                  strokeWidth={0.9}
                  strokeDasharray="3 2"
                />
              )}
              <text
                x={ann.x}
                y={ann.y}
                fontSize={ann.fontSize}
                fill={ann.color}
                fontFamily="sans-serif"
              >
                {lines.map((line, idx) => (
                  <tspan
                    key={idx}
                    x={ann.x}
                    dy={idx === 0 ? 0 : ann.fontSize * 1.25}
                  >
                    {line || ' '}
                  </tspan>
                ))}
              </text>
            </g>
          );
        }

        const dash = ann.dashed ? '4 2' : undefined;
        const scaledWidth = scaleStroke(ann.strokeWidth, strokeScale);
        const x = Math.min(ann.x1, ann.x2);
        const y = Math.min(ann.y1, ann.y2);
        const width = Math.abs(ann.x2 - ann.x1);
        const height = Math.abs(ann.y2 - ann.y1);

        return (
          <g key={ann.id} data-annotation-id={ann.id}>
            {bounds && (
              <rect
                data-neocade-selection="true"
                className="neocade-no-print"
                x={bounds.minX - 3}
                y={bounds.minY - 3}
                width={Math.max(6, bounds.maxX - bounds.minX + 6)}
                height={Math.max(6, bounds.maxY - bounds.minY + 6)}
                rx={2}
                fill="none"
                stroke="#2563EB"
                strokeWidth={0.9}
                strokeDasharray="3 2"
              />
            )}
            {ann.shape === 'line' && (
              <line
                x1={ann.x1}
                y1={ann.y1}
                x2={ann.x2}
                y2={ann.y2}
                stroke={ann.strokeColor}
                strokeWidth={scaledWidth}
                strokeDasharray={dash}
                strokeLinecap="round"
              />
            )}
            {ann.shape === 'rect' && (
              <rect
                x={x}
                y={y}
                width={width}
                height={height}
                stroke={ann.strokeColor}
                fill={ann.fillColor ?? 'none'}
                fillOpacity={ann.fillColor ? 0.25 : undefined}
                strokeWidth={scaledWidth}
                strokeDasharray={dash}
              />
            )}
            {ann.shape === 'ellipse' && (
              <ellipse
                cx={x + width / 2}
                cy={y + height / 2}
                rx={width / 2}
                ry={height / 2}
                stroke={ann.strokeColor}
                fill={ann.fillColor ?? 'none'}
                fillOpacity={ann.fillColor ? 0.25 : undefined}
                strokeWidth={scaledWidth}
                strokeDasharray={dash}
              />
            )}
          </g>
        );
      })}
    </g>
  );
});
