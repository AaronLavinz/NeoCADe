import { memo } from 'react';
import type { GraphicAnnotation } from '../model/types';

interface AnnotationLayerProps {
  readonly annotations: readonly GraphicAnnotation[];
}

export const AnnotationLayer = memo(function AnnotationLayer({
  annotations,
}: AnnotationLayerProps) {
  return (
    <g className="neocade-annotation-layer">
      {annotations.map((ann) => {
        if (ann.kind === 'text') {
          return (
            <text
              key={ann.id}
              x={ann.x}
              y={ann.y}
              fontSize={ann.fontSize}
              fill={ann.color}
              fontFamily="sans-serif"
            >
              {ann.text}
            </text>
          );
        }

        const dash = ann.dashed ? '4 2' : undefined;
        if (ann.shape === 'line') {
          return (
            <line
              key={ann.id}
              x1={ann.x1}
              y1={ann.y1}
              x2={ann.x2}
              y2={ann.y2}
              stroke={ann.strokeColor}
              strokeWidth={ann.strokeWidth}
              strokeDasharray={dash}
            />
          );
        }

        const x = Math.min(ann.x1, ann.x2);
        const y = Math.min(ann.y1, ann.y2);
        const width = Math.abs(ann.x2 - ann.x1);
        const height = Math.abs(ann.y2 - ann.y1);

        if (ann.shape === 'rect') {
          return (
            <rect
              key={ann.id}
              x={x}
              y={y}
              width={width}
              height={height}
              stroke={ann.strokeColor}
              fill={ann.fillColor ?? 'none'}
              strokeWidth={ann.strokeWidth}
              strokeDasharray={dash}
            />
          );
        }

        return (
          <ellipse
            key={ann.id}
            cx={x + width / 2}
            cy={y + height / 2}
            rx={width / 2}
            ry={height / 2}
            stroke={ann.strokeColor}
            fill={ann.fillColor ?? 'none'}
            strokeWidth={ann.strokeWidth}
            strokeDasharray={dash}
          />
        );
      })}
    </g>
  );
});
