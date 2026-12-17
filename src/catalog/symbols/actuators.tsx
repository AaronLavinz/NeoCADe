import type { ReactNode } from 'react';
import type { SymbolRenderer } from './power';

const STROKE = '#111827';

function pushActuator(x: number, stroke: string): ReactNode {
  return (
    <g stroke={stroke} strokeWidth={1.3} fill="none">
      <line x1={x - 14} y1={0} x2={x - 4} y2={0} strokeDasharray="2 2" />
      <polyline points={`${x - 11},-5 ${x - 14},-5 ${x - 14},5 ${x - 11},5`} />
    </g>
  );
}

function mushroomActuator(x: number, stroke: string): ReactNode {
  return (
    <g stroke={stroke} strokeWidth={1.4} fill="none">
      <line x1={x - 13} y1={0} x2={x - 2} y2={0} strokeDasharray="2 2" />
      {/* Mushroom head */}
      <path d={`M ${x - 13} -6 A 6 6 0 0 0 ${x - 13} 6 Z`} fill="#FEE2E2" stroke="#DC2626" />
      {/* Latch notch */}
      <polyline points={`${x - 9},0 ${x - 7},-3 ${x - 5},0`} stroke={stroke} strokeWidth={1.1} />
    </g>
  );
}

function rotaryActuator(x: number, stroke: string): ReactNode {
  return (
    <g stroke={stroke} strokeWidth={1.3} fill="none">
      <line x1={x - 13} y1={0} x2={x - 4} y2={0} strokeDasharray="2 2" />
      <line x1={x - 16} y1={-5} x2={x - 10} y2={5} strokeWidth={1.6} />
      <polyline points={`${x - 9},0 ${x - 7},-3 ${x - 5},0`} strokeWidth={1.1} />
    </g>
  );
}

function limitRollerActuator(x: number, stroke: string): ReactNode {
  return (
    <g stroke={stroke} strokeWidth={1.3} fill="none">
      <line x1={x - 12} y1={0} x2={x - 3} y2={0} strokeDasharray="2 2" />
      <circle cx={x - 14} cy={0} r={3} fill="#ffffff" />
    </g>
  );
}

function baseNo(x: number, stroke: string): ReactNode {
  return (
    <g stroke={stroke} strokeWidth={1.5} fill="none">
      <line x1={x} y1={-20} x2={x} y2={-9} />
      <line x1={x} y1={9} x2={x} y2={20} />
      <line x1={x} y1={9} x2={x - 7} y2={-8} />
    </g>
  );
}

function baseNc(x: number, stroke: string): ReactNode {
  return (
    <g stroke={stroke} strokeWidth={1.5} fill="none">
      <line x1={x} y1={-20} x2={x} y2={-9} />
      <line x1={x} y1={-9} x2={x + 5} y2={-9} />
      <line x1={x} y1={9} x2={x} y2={20} />
      <line x1={x} y1={9} x2={x + 4} y2={-11} />
    </g>
  );
}

export const ACTUATOR_SYMBOLS: Readonly<Record<string, SymbolRenderer>> = {
  pushbutton_no: ({ stroke = STROKE }) => (
    <g>
      {baseNo(0, stroke)}
      {pushActuator(0, stroke)}
    </g>
  ),
  pushbutton_nc: ({ stroke = STROKE }) => (
    <g>
      {baseNc(0, stroke)}
      {pushActuator(2, stroke)}
    </g>
  ),
  pushbutton_no_nc: ({ stroke = STROKE }) => (
    <g>
      {baseNc(-10, stroke)}
      {baseNo(10, stroke)}
      <line x1={-8} y1={0} x2={7} y2={0} stroke={stroke} strokeWidth={1} strokeDasharray="3 2" />
      {pushActuator(-8, stroke)}
    </g>
  ),
  emergency_stop_nc: ({ stroke = STROKE }) => (
    <g>
      {baseNc(0, stroke)}
      {mushroomActuator(2, stroke)}
    </g>
  ),
  selector_no: ({ stroke = STROKE }) => (
    <g>
      {baseNo(0, stroke)}
      {rotaryActuator(0, stroke)}
    </g>
  ),
  selector_changeover: ({ stroke = STROKE }) => (
    <g stroke={stroke} strokeWidth={1.5} fill="none">
      <line x1={0} y1={-20} x2={0} y2={-8} />
      <line x1={-10} y1={20} x2={-10} y2={8} />
      <line x1={-10} y1={8} x2={-5} y2={8} />
      <line x1={10} y1={20} x2={10} y2={8} />
      <line x1={0} y1={-8} x2={-6} y2={10} />
      {rotaryActuator(-2, stroke)}
    </g>
  ),
  selector_3pos: ({ stroke = STROKE }) => (
    <g stroke={stroke} strokeWidth={1.5} fill="none">
      {/* Common (0,-20), Left (-20,20), Right (20,20) */}
      <line x1={0} y1={-20} x2={0} y2={-8} />
      <line x1={-20} y1={20} x2={-20} y2={8} />
      <line x1={20} y1={20} x2={20} y2={8} />
      <circle cx={-20} cy={8} r={2} fill="#ffffff" />
      <circle cx={20} cy={8} r={2} fill="#ffffff" />
      {/* Center-off blade */}
      <line x1={0} y1={-8} x2={0} y2={9} />
      <text x={0} y={18} textAnchor="middle" fontSize={7} fill={stroke} stroke="none" fontFamily="monospace">
        1-0-2
      </text>
    </g>
  ),
  limit_switch_no: ({ stroke = STROKE }) => (
    <g>
      {baseNo(0, stroke)}
      {limitRollerActuator(0, stroke)}
    </g>
  ),
  limit_switch_nc: ({ stroke = STROKE }) => (
    <g>
      {baseNc(0, stroke)}
      {limitRollerActuator(2, stroke)}
    </g>
  ),
};
