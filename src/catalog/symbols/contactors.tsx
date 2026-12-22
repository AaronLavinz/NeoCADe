import type { ReactNode } from 'react';
import type { SymbolRenderer } from './power';

const STROKE = '#111827';

function contactorPole(
  x: number,
  stroke: string,
  closed?: boolean,
  triangleArc: boolean = false
): ReactNode {
  return (
    <g key={x} stroke={stroke} strokeWidth={1.5} fill="none">
      <line x1={x} y1={-20} x2={x} y2={-9} />
      <line x1={x} y1={9} x2={x} y2={20} />
      {triangleArc ? (
        <polygon points={`${x},-12 ${x + 4},-15 ${x + 4},-9`} fill={stroke} stroke="none" />
      ) : (
        <path d={`M ${x - 2.5} -9 A 2.5 2.5 0 0 1 ${x + 2.5} -9`} strokeWidth={1.2} />
      )}
      {closed ? (
        <line x1={x} y1={9} x2={x} y2={-9} stroke={stroke} strokeWidth={2} />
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
        <line x1={x} y1={9} x2={x} y2={-9} stroke={stroke} strokeWidth={2} />
      ) : (
        <line x1={x} y1={9} x2={x - 6} y2={-8} />
      )}
    </g>
  );
}

function rotaryHandle(leftX: number, stroke: string, actuated?: boolean): ReactNode {
  return (
    <g>
      <line x1={leftX - 8} y1={0} x2={leftX - 4} y2={0} stroke={stroke} strokeWidth={1.3} />
      <line
        x1={leftX - 8}
        y1={-5}
        x2={leftX - 8}
        y2={5}
        stroke={stroke}
        strokeWidth={actuated ? 2 : 1.8}
      />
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
  contactor_2p: ({ stroke = STROKE, sim }) => (
    <g>
      {[0, 20].map((x, idx) => contactorPole(x, stroke, sim?.contactClosed?.[idx]))}
      {gangedDashed([0, 20], stroke)}
    </g>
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
  contactor_3p_arc: ({ stroke = STROKE, sim }) => (
    <g>
      {[-20, 0, 20].map((x, idx) => contactorPole(x, stroke, sim?.contactClosed?.[idx], true))}
      {gangedDashed([-20, 0, 20], stroke)}
    </g>
  ),
  switch_rotary_1p: ({ stroke = STROKE, sim }) => (
    <g>
      {rotaryPole(0, stroke, sim?.contactClosed?.[0])}
      {rotaryHandle(0, stroke, sim?.actuated)}
    </g>
  ),
  switch_rotary_2p: ({ stroke = STROKE, sim }) => (
    <g>
      {[0, 20].map((x, idx) => rotaryPole(x, stroke, sim?.contactClosed?.[idx]))}
      {gangedDashed([0, 20], stroke)}
      {rotaryHandle(0, stroke, sim?.actuated)}
    </g>
  ),
  switch_rotary_3p: ({ stroke = STROKE, sim }) => (
    <g>
      {[-20, 0, 20].map((x, idx) => rotaryPole(x, stroke, sim?.contactClosed?.[idx]))}
      {gangedDashed([-20, 0, 20], stroke)}
      {rotaryHandle(-20, stroke, sim?.actuated)}
    </g>
  ),
  switch_rotary_4p: ({ stroke = STROKE, sim }) => (
    <g>
      {[-20, 0, 20, 40].map((x, idx) => rotaryPole(x, stroke, sim?.contactClosed?.[idx]))}
      {gangedDashed([-20, 0, 20, 40], stroke)}
      {rotaryHandle(-20, stroke, sim?.actuated)}
    </g>
  ),
  mechanical_interlock: ({ stroke = STROKE, sim }) => {
    const active = sim?.energized === true;
    const c = active ? '#D97706' : stroke;
    return (
      <g stroke={c} strokeWidth={1.4} fill="none">
        <line x1={-15} y1={0} x2={-5} y2={0} strokeDasharray="3 2" />
        <line x1={5} y1={0} x2={15} y2={0} strokeDasharray="3 2" />
        <polygon
          points="-6,-5 6,-5 0,6"
          fill={active ? '#FEF3C7' : '#ffffff'}
        />
      </g>
    );
  },
};
