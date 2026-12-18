import type { ReactNode } from 'react';
import type { SymbolRenderer } from './power';

const STROKE = '#111827';
const ACTIVE_STROKE = '#15803D';

function contactorPole(x: number, stroke: string, closed?: boolean): ReactNode {
  return (
    <g key={x} stroke={stroke} strokeWidth={1.5} fill="none">
      <line x1={x} y1={-20} x2={x} y2={-9} />
      <line x1={x} y1={9} x2={x} y2={20} />
      {/* Contactor arc semicircle at top */}
      <path d={`M ${x - 2.5} -9 A 2.5 2.5 0 0 1 ${x + 2.5} -9`} strokeWidth={1.2} />
      {closed ? (
        <line x1={x} y1={9} x2={x} y2={-9} stroke={ACTIVE_STROKE} strokeWidth={2} />
      ) : (
        <line x1={x} y1={9} x2={x - 6} y2={-8} />
      )}
    </g>
  );
}

function rotaryPole(x: number, stroke: string, closed?: boolean): ReactNode {
  return (
    <g key={x} stroke={stroke} strokeWidth={1.5} fill="none">
      <line x1={x} y1={-20} x2={x} y2={-9} />
      <line x1={x - 3} y1={-9} x2={x + 3} y2={-9} />
      <line x1={x} y1={9} x2={x} y2={20} />
      <circle cx={x} cy={9} r={1.8} fill="#ffffff" />
      {closed ? (
        <line x1={x} y1={9} x2={x} y2={-9} stroke={ACTIVE_STROKE} strokeWidth={2} />
      ) : (
        <line x1={x} y1={9} x2={x - 6} y2={-8} />
      )}
    </g>
  );
}

function gangedDashed(xs: readonly number[], stroke: string): ReactNode {
  if (xs.length < 2) {
    return null;
  }
  const first = xs[0];
  const last = xs[xs.length - 1];
  if (first === undefined || last === undefined) {
    return null;
  }
  return (
    <line
      x1={first - 4}
      y1={0}
      x2={last - 3}
      y2={0}
      stroke={stroke}
      strokeWidth={1}
      strokeDasharray="3 2"
    />
  );
}

export const CONTACTOR_SYMBOLS: Readonly<Record<string, SymbolRenderer>> = {
  contactor_1p: ({ stroke = STROKE, sim }) => (
    <g>{contactorPole(0, stroke, sim?.contactClosed?.[0])}</g>
  ),
  contactor_3p: ({ stroke = STROKE, sim }) => (
    <g>
      {[-20, 0, 20].map((x, idx) => contactorPole(x, stroke, sim?.contactClosed?.[idx]))}
      {gangedDashed([-20, 0, 20], stroke)}
    </g>
  ),
  contactor_4p: ({ stroke = STROKE, sim }) => (
    <g>
      {[-20, 0, 20, 40].map((x, idx) => contactorPole(x, stroke, sim?.contactClosed?.[idx]))}
      {gangedDashed([-20, 0, 20, 40], stroke)}
    </g>
  ),
  switch_rotary_3p: ({ stroke = STROKE, sim }) => (
    <g>
      {[-20, 0, 20].map((x, idx) => rotaryPole(x, stroke, sim?.contactClosed?.[idx]))}
      {gangedDashed([-20, 0, 20], stroke)}
      {/* Manual rotary handle */}
      <line x1={-28} y1={0} x2={-24} y2={0} stroke={stroke} strokeWidth={1.3} />
      <line
        x1={-28}
        y1={-5}
        x2={-28}
        y2={5}
        stroke={sim?.actuated ? ACTIVE_STROKE : stroke}
        strokeWidth={1.8}
      />
    </g>
  ),
};
