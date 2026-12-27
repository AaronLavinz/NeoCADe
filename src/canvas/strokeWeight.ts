import { cloneElement, isValidElement, type ReactNode } from 'react';
import type { StrokeWeight } from '../model/types';

export const STROKE_WEIGHTS: readonly StrokeWeight[] = [
  'extra_thin',
  'thin',
  'normal',
  'thick',
];

export interface StrokeWeightConfig {
  /** Multiplier applied to wires, IEC symbols, sheet frame lines, and graphic shapes. */
  readonly strokeScale: number;
  /** Junction node dot radius in logical SVG units. */
  readonly junctionRadius: number;
  /** Component pin terminal dot radius in logical SVG units. */
  readonly pinRadius: number;
  /** Grid dot radius in logical SVG units. */
  readonly gridDotRadius: number;
  /** Grid cross arm half-length in logical SVG units. */
  readonly gridCrossArm: number;
}

export const STROKE_WEIGHT_CONFIG: Readonly<Record<StrokeWeight, StrokeWeightConfig>> = {
  extra_thin: {
    strokeScale: 0.4,
    junctionRadius: 1.5,
    pinRadius: 0.8,
    gridDotRadius: 0.35,
    gridCrossArm: 1.4,
  },
  thin: {
    strokeScale: 0.62,
    junctionRadius: 1.9,
    pinRadius: 1.0,
    gridDotRadius: 0.5,
    gridCrossArm: 1.7,
  },
  normal: {
    strokeScale: 1.0,
    junctionRadius: 2.6,
    pinRadius: 1.4,
    gridDotRadius: 0.75,
    gridCrossArm: 2.0,
  },
  thick: {
    strokeScale: 1.38,
    junctionRadius: 3.3,
    pinRadius: 1.75,
    gridDotRadius: 1.0,
    gridCrossArm: 2.3,
  },
};

export function getStrokeWeightConfig(weight: StrokeWeight): StrokeWeightConfig {
  return STROKE_WEIGHT_CONFIG[weight];
}

export function scaleStroke(width: number, scale: number): number {
  if (scale === 1) {
    return width;
  }
  return Math.round(width * scale * 1000) / 1000;
}

/**
 * Recursively scale numeric `strokeWidth` props on rendered SVG elements
 * while leaving `<text>` / `<tspan>` halos untouched so labels stay legible.
 */
export function scaleSvgStrokeWidth(node: ReactNode, scale: number): ReactNode {
  if (scale === 1 || node === null || node === undefined || typeof node === 'boolean') {
    return node;
  }

  if (Array.isArray(node)) {
    let arrayChanged = false;
    const mapped = node.map((child) => {
      const scaled = scaleSvgStrokeWidth(child, scale);
      if (scaled !== child) {
        arrayChanged = true;
      }
      return scaled;
    });
    return arrayChanged ? mapped : node;
  }

  if (!isValidElement(node)) {
    return node;
  }

  if (node.type === 'text' || node.type === 'tspan') {
    return node;
  }

  const props = node.props as {
    readonly strokeWidth?: number | string;
    readonly children?: ReactNode;
  };
  const nextProps: Record<string, unknown> = {};
  let changed = false;

  if (typeof props.strokeWidth === 'number') {
    nextProps.strokeWidth = scaleStroke(props.strokeWidth, scale);
    changed = true;
  }

  if (props.children !== undefined) {
    const scaledChildren = scaleSvgStrokeWidth(props.children, scale);
    if (scaledChildren !== props.children) {
      nextProps.children = scaledChildren;
      changed = true;
    }
  }

  return changed ? cloneElement(node, nextProps) : node;
}
