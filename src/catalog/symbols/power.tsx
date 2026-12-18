import type { ReactNode } from 'react';
import type { ComponentSnapshot } from '../../engine';

export interface SymbolTrackColor {
  readonly stroke: string;
  readonly softBg: string;
}

export interface SymbolRenderProps {
  readonly props?: Readonly<Record<string, string | number | boolean>>;
  readonly stroke?: string;
  readonly sim?: ComponentSnapshot;
  readonly simTimeMs?: number;
  readonly trackColor?: SymbolTrackColor;
}

export type SymbolRenderer = (args: SymbolRenderProps) => ReactNode;

const STROKE = '#111827';

function singleSupplyNode(
  x: number,
  label: string,
  color: string,
  isPe: boolean = false
): ReactNode {
  return (
    <g key={`${x}-${label}`}>
      <line x1={x} y1={-12} x2={x} y2={0} stroke={color} strokeWidth={1.5} />
      <circle cx={x} cy={-12} r={2.5} fill="#ffffff" stroke={color} strokeWidth={1.4} />
      {isPe ? (
        <g stroke={color} strokeWidth={1.3}>
          <line x1={x - 6} y1={-18} x2={x + 6} y2={-18} />
          <line x1={x - 4} y1={-21} x2={x + 4} y2={-21} />
          <line x1={x - 2} y1={-24} x2={x + 2} y2={-24} />
          <line x1={x} y1={-18} x2={x} y2={-14.5} />
        </g>
      ) : (
        <text
          x={x}
          y={-18}
          textAnchor="middle"
          fontSize={8}
          fontWeight={700}
          fill={color}
          fontFamily="monospace"
        >
          {label}
        </text>
      )}
    </g>
  );
}

export const POWER_SYMBOLS: Readonly<Record<string, SymbolRenderer>> = {
  supply_l1: () => singleSupplyNode(0, 'L1', '#B91C1C'),
  supply_l2: () => singleSupplyNode(0, 'L2', '#B45309'),
  supply_l3: () => singleSupplyNode(0, 'L3', '#6D28D9'),
  supply_n: () => singleSupplyNode(0, 'N', '#1D4ED8'),
  supply_pe: () => singleSupplyNode(0, 'PE', '#15803D', true),
  supply_1ph_n: () => (
    <g>
      {singleSupplyNode(0, 'L', '#B91C1C')}
      {singleSupplyNode(20, 'N', '#1D4ED8')}
    </g>
  ),
  supply_3ph: () => (
    <g>
      {singleSupplyNode(-20, 'L1', '#B91C1C')}
      {singleSupplyNode(0, 'L2', '#B45309')}
      {singleSupplyNode(20, 'L3', '#6D28D9')}
    </g>
  ),
  supply_3ph_pe: () => (
    <g>
      {singleSupplyNode(-20, 'L1', '#B91C1C')}
      {singleSupplyNode(0, 'L2', '#B45309')}
      {singleSupplyNode(20, 'L3', '#6D28D9')}
      {singleSupplyNode(40, 'PE', '#15803D', true)}
    </g>
  ),
  supply_3ph_n_pe: () => (
    <g>
      {singleSupplyNode(-20, 'L1', '#B91C1C')}
      {singleSupplyNode(0, 'L2', '#B45309')}
      {singleSupplyNode(20, 'L3', '#6D28D9')}
      {singleSupplyNode(40, 'N', '#1D4ED8')}
      {singleSupplyNode(60, 'PE', '#15803D', true)}
    </g>
  ),
  supply_dc_pos: () => singleSupplyNode(0, '+', '#BE123C'),
  supply_dc_neg: () => singleSupplyNode(0, '-', '#1E3A8A'),
  supply_dc_pair: () => (
    <g>
      {singleSupplyNode(0, '+', '#BE123C')}
      {singleSupplyNode(20, '-', '#1E3A8A')}
    </g>
  ),
};

export { STROKE as DEFAULT_SYMBOL_STROKE };
