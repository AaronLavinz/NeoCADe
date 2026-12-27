import type { ReactNode } from 'react';
import type { ComponentSnapshot } from '../../engine';
import { renderChassisArc, renderPeLine, renderPePolyline } from './peHelpers';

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
      {isPe ? (
        renderPeLine(x, -9.5, x, 0, 1.5)
      ) : (
        <line x1={x} y1={-12} x2={x} y2={0} stroke={color} strokeWidth={1.5} />
      )}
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
  supply_1ph_n_pe: () => (
    <g>
      {singleSupplyNode(-20, 'L', '#B91C1C')}
      {singleSupplyNode(0, 'N', '#1D4ED8')}
      {singleSupplyNode(20, 'PE', '#15803D', true)}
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
  supply_3ph_n: () => (
    <g>
      {singleSupplyNode(-20, 'L1', '#B91C1C')}
      {singleSupplyNode(0, 'L2', '#B45309')}
      {singleSupplyNode(20, 'L3', '#6D28D9')}
      {singleSupplyNode(40, 'N', '#1D4ED8')}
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

  supply_pe_ground: () => (
    <g stroke="#15803D" strokeWidth={1.5} fill="none">
      <line x1={0} y1={0} x2={0} y2={8} />
      <line x1={-8} y1={8} x2={8} y2={8} />
      <line x1={-5} y1={12} x2={5} y2={12} />
      <line x1={-2.5} y1={16} x2={2.5} y2={16} />
    </g>
  ),

  transformer_1ph: ({ stroke = STROKE, sim }) => {
    const active = sim?.energized === true;
    const c = active ? '#15803D' : stroke;
    return (
      <g stroke={c} strokeWidth={1.5} fill="none">
        <line x1={-10} y1={-20} x2={-10} y2={-9} />
        <line x1={10} y1={-20} x2={10} y2={-9} />
        <line x1={-10} y1={9} x2={-10} y2={20} />
        <line x1={10} y1={9} x2={10} y2={20} />
        {/* Primary winding arcs */}
        <path d="M -10 -9 A 5 4 0 0 0 0 -9 A 5 4 0 0 0 10 -9" />
        {/* Core bars */}
        <line x1={-13} y1={-2} x2={13} y2={-2} strokeWidth={1.6} />
        <line x1={-13} y1={2} x2={13} y2={2} strokeWidth={1.6} />
        {/* Secondary winding arcs */}
        <path d="M -10 9 A 5 4 0 0 1 0 9 A 5 4 0 0 1 10 9" />
      </g>
    );
  },

  transformer_3ph: ({ stroke = STROKE, sim }) => {
    const active = sim?.energized === true;
    const c = active ? '#15803D' : stroke;
    return (
      <g stroke={c} strokeWidth={1.4} fill="none">
        {[-20, 0, 20].map((x) => (
          <g key={x}>
            <line x1={x} y1={-20} x2={x} y2={-10} />
            <circle cx={x} cy={-5} r={5.5} fill={active ? '#DCFCE7' : '#ffffff'} fillOpacity={0.6} />
            <circle cx={x} cy={5} r={5.5} fill={active ? '#DCFCE7' : '#ffffff'} fillOpacity={0.6} />
            <line x1={x} y1={10} x2={x} y2={20} />
          </g>
        ))}
        <line x1={-27} y1={0} x2={27} y2={0} strokeWidth={1.1} strokeDasharray="3 2" />
      </g>
    );
  },

  diode: ({ stroke = STROKE, sim }) => {
    const active = sim?.energized === true;
    const c = active ? '#15803D' : stroke;
    return (
      <g stroke={c} strokeWidth={1.5} fill="none">
        <line x1={0} y1={-20} x2={0} y2={20} />
        <polygon
          points="-7,-6 7,-6 0,6"
          fill={active ? '#BBF7D0' : '#ffffff'}
        />
        <line x1={-7} y1={6} x2={7} y2={6} strokeWidth={1.8} />
      </g>
    );
  },

  rectifier_bridge: ({ stroke = STROKE, sim }) => {
    const active = sim?.energized === true;
    const c = active ? '#15803D' : stroke;
    return (
      <g stroke={c} strokeWidth={1.4} fill="none">
        <line x1={-10} y1={-20} x2={-10} y2={-7} />
        <line x1={10} y1={-20} x2={10} y2={-7} />
        <line x1={-10} y1={7} x2={-10} y2={20} />
        <line x1={10} y1={7} x2={10} y2={20} />
        <polygon
          points="0,-16 17,0 0,16 -17,0"
          fill={active ? '#DCFCE7' : '#ffffff'}
        />
        {/* Inner diode icon */}
        <polygon points="-4,-4 3,0 -4,4" fill={c} />
        <line x1={4} y1={-4.5} x2={4} y2={4.5} strokeWidth={1.5} />
      </g>
    );
  },

  psu_ac_dc_1ph: ({ stroke = STROKE, sim }) => {
    const active = sim?.energized === true;
    const c = active ? '#15803D' : stroke;
    return (
      <g stroke={c} strokeWidth={1.4} fill="none">
        <line x1={-10} y1={-20} x2={-10} y2={-13} />
        <line x1={10} y1={-20} x2={10} y2={-13} />
        {renderChassisArc('M 18.4 -4.5 A 14 14 0 0 1 18.4 4.5', c, 1.4)}
        {renderPePolyline('30,-20 30,0 19.9,0', 1.4)}
        <line x1={-10} y1={13} x2={-10} y2={20} />
        <line x1={10} y1={13} x2={10} y2={20} />
        <rect
          x={-16}
          y={-13}
          width={32}
          height={26}
          rx={2}
          fill={active ? '#DCFCE7' : '#ffffff'}
        />
        <line x1={-16} y1={13} x2={16} y2={-13} strokeWidth={1.1} />
        <text x={-8} y={-3} fontSize={8} fontWeight={700} fill={c} stroke="none" fontFamily="monospace">
          ~
        </text>
        <text x={6} y={9} fontSize={8} fontWeight={700} fill={c} stroke="none" fontFamily="monospace">
          =
        </text>
      </g>
    );
  },

  psu_ac_dc_3ph: ({ stroke = STROKE, sim }) => {
    const active = sim?.energized === true;
    const c = active ? '#15803D' : stroke;
    return (
      <g stroke={c} strokeWidth={1.4} fill="none">
        <line x1={-20} y1={-20} x2={-20} y2={-13} />
        <line x1={0} y1={-20} x2={0} y2={-13} />
        <line x1={20} y1={-20} x2={20} y2={-13} />
        {renderChassisArc('M 28.4 -4.5 A 14 14 0 0 1 28.4 4.5', c, 1.4)}
        {renderPePolyline('40,-20 40,0 29.9,0', 1.4)}
        <line x1={-10} y1={13} x2={-10} y2={20} />
        <line x1={10} y1={13} x2={10} y2={20} />
        <rect
          x={-26}
          y={-13}
          width={52}
          height={26}
          rx={2}
          fill={active ? '#DCFCE7' : '#ffffff'}
        />
        <line x1={-26} y1={13} x2={26} y2={-13} strokeWidth={1.1} />
        <text x={-14} y={-3} fontSize={7.5} fontWeight={700} fill={c} stroke="none" fontFamily="monospace">
          3~
        </text>
        <text x={10} y={9} fontSize={8} fontWeight={700} fill={c} stroke="none" fontFamily="monospace">
          =
        </text>
      </g>
    );
  },

  battery_dc: () => (
    <g fill="none">
      <line x1={0} y1={-20} x2={0} y2={-3} stroke="#BE123C" strokeWidth={1.5} />
      <line x1={-10} y1={-3} x2={10} y2={-3} stroke="#BE123C" strokeWidth={1.6} />
      <line x1={-5} y1={3} x2={5} y2={3} stroke="#1E3A8A" strokeWidth={2.6} />
      <line x1={0} y1={3} x2={0} y2={20} stroke="#1E3A8A" strokeWidth={1.5} />
      <text x={8} y={-6} fontSize={7} fontWeight={700} fill="#BE123C" fontFamily="monospace">
        +
      </text>
      <text x={8} y={11} fontSize={7} fontWeight={700} fill="#1E3A8A" fontFamily="monospace">
        -
      </text>
    </g>
  ),

  socket_outlet_1ph: ({ stroke = STROKE, sim }) => {
    const active = sim?.energized === true;
    const c = active ? '#15803D' : stroke;
    return (
      <g stroke={c} strokeWidth={1.4} fill="none">
        <line x1={-20} y1={-20} x2={-7} y2={-3} />
        <line x1={0} y1={-20} x2={7} y2={-3} />
        {renderChassisArc('M 14.7 -2.8 A 15.5 15.5 0 0 1 14.7 6.8', c, 1.4)}
        {renderPePolyline('20,-20 20,2 16.2,2', 1.4)}
        <circle cx={0} cy={2} r={13} fill={active ? '#DCFCE7' : '#ffffff'} />
        <circle cx={-5} cy={2} r={2} fill={c} />
        <circle cx={5} cy={2} r={2} fill={c} />
        <line x1={0} y1={-11} x2={0} y2={-7} stroke="#15803D" strokeWidth={1.8} />
        <line x1={0} y1={11} x2={0} y2={15} stroke="#15803D" strokeWidth={1.8} />
      </g>
    );
  },
};

export { STROKE as DEFAULT_SYMBOL_STROKE };
