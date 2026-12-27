import type { ReactNode } from 'react';

export const PE_GREEN = '#16A34A';
export const PE_YELLOW = '#EAB308';
export const PE_SYMBOL_DASH = '3.5 1.2';

/**
 * Render a green-and-yellow protective earth (PE) straight lead as raw SVG
 * elements so `scaleSvgStrokeWidth` scales both layers consistently.
 */
export function renderPeLine(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  strokeWidth: number = 1.5,
  dash: string = PE_SYMBOL_DASH
): ReactNode {
  return (
    <g fill="none">
      <line
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        stroke={PE_YELLOW}
        strokeWidth={strokeWidth}
        strokeLinecap="butt"
      />
      <line
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        stroke={PE_GREEN}
        strokeWidth={strokeWidth}
        strokeDasharray={dash}
        strokeLinecap="butt"
      />
    </g>
  );
}

/**
 * Render a green-and-yellow protective earth (PE) orthogonal polyline as raw
 * SVG elements so `scaleSvgStrokeWidth` scales both layers consistently.
 */
export function renderPePolyline(
  points: string,
  strokeWidth: number = 1.5,
  dash: string = PE_SYMBOL_DASH
): ReactNode {
  return (
    <g fill="none">
      <polyline
        points={points}
        stroke={PE_YELLOW}
        strokeWidth={strokeWidth}
        strokeLinecap="butt"
        strokeLinejoin="miter"
      />
      <polyline
        points={points}
        stroke={PE_GREEN}
        strokeWidth={strokeWidth}
        strokeDasharray={dash}
        strokeLinecap="butt"
        strokeLinejoin="miter"
      />
    </g>
  );
}

/**
 * Render the small chassis / frame arc ("arquito" de carcasa, CADe_SIMU style)
 * separated slightly from the equipment body where the PE conductor attaches.
 */
export function renderChassisArc(
  d: string,
  stroke: string,
  strokeWidth: number = 1.5
): ReactNode {
  return (
    <path
      d={d}
      fill="none"
      stroke={stroke}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
    />
  );
}

