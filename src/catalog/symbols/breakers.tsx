import type { ReactNode } from 'react';
import type { SymbolRenderer } from './power';

const STROKE = '#111827';

function breakerPole(x: number, stroke: string, isNeutral: boolean = false): ReactNode {
  return (
    <g key={x} stroke={stroke} strokeWidth={1.5} fill="none">
      <line x1={x} y1={-20} x2={x} y2={-9} />
      <line x1={x} y1={9} x2={x} y2={20} />
      {/* IEC circuit breaker cross mark at top contact */}
      {isNeutral ? (
        <circle cx={x} cy={-9} r={2} fill="#ffffff" />
      ) : (
        <g strokeWidth={1.3}>
          <line x1={x - 2.5} y1={-11.5} x2={x + 2.5} y2={-6.5} />
          <line x1={x + 2.5} y1={-11.5} x2={x - 2.5} y2={-6.5} />
        </g>
      )}
      <line x1={x} y1={9} x2={x - 6} y2={-8} />
    </g>
  );
}

function gangedDashed(xs: readonly number[], y: number, stroke: string): ReactNode {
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
      y1={y}
      x2={last - 2}
      y2={y}
      stroke={stroke}
      strokeWidth={1}
      strokeDasharray="3 2"
    />
  );
}

function thermalElement(x: number, stroke: string): ReactNode {
  return (
    <g key={x} stroke={stroke} strokeWidth={1.5} fill="none">
      <line x1={x} y1={-20} x2={x} y2={-8} />
      <polyline points={`${x},-8 ${x},-5 ${x - 5},-5 ${x - 5},5 ${x},5 ${x},8`} />
      <line x1={x} y1={8} x2={x} y2={20} />
    </g>
  );
}

export const BREAKER_SYMBOLS: Readonly<Record<string, SymbolRenderer>> = {
  mcb_1p: ({ stroke = STROKE }) => <g>{breakerPole(0, stroke)}</g>,
  mcb_1p_n: ({ stroke = STROKE }) => (
    <g>
      {breakerPole(0, stroke, false)}
      {breakerPole(20, stroke, true)}
      {gangedDashed([0, 20], 0, stroke)}
    </g>
  ),
  mcb_2p: ({ stroke = STROKE }) => (
    <g>
      {breakerPole(0, stroke)}
      {breakerPole(20, stroke)}
      {gangedDashed([0, 20], 0, stroke)}
    </g>
  ),
  mcb_3p: ({ stroke = STROKE }) => (
    <g>
      {[-20, 0, 20].map((x) => breakerPole(x, stroke))}
      {gangedDashed([-20, 0, 20], 0, stroke)}
    </g>
  ),
  mcb_4p: ({ stroke = STROKE }) => (
    <g>
      {[-20, 0, 20, 40].map((x) => breakerPole(x, stroke))}
      {gangedDashed([-20, 0, 20, 40], 0, stroke)}
    </g>
  ),
  rcd_2p: ({ stroke = STROKE }) => (
    <g>
      {breakerPole(0, stroke)}
      {breakerPole(20, stroke)}
      {gangedDashed([0, 20], 0, stroke)}
      {/* Differential toroid */}
      <ellipse cx={10} cy={13} rx={14} ry={3.5} fill="none" stroke={stroke} strokeWidth={1.2} />
    </g>
  ),
  rcd_4p: ({ stroke = STROKE }) => (
    <g>
      {[-20, 0, 20, 40].map((x) => breakerPole(x, stroke))}
      {gangedDashed([-20, 0, 20, 40], 0, stroke)}
      <ellipse cx={10} cy={13} rx={34} ry={3.5} fill="none" stroke={stroke} strokeWidth={1.2} />
    </g>
  ),
  motor_breaker_3p: ({ stroke = STROKE }) => (
    <g>
      {[-20, 0, 20].map((x) => breakerPole(x, stroke))}
      {gangedDashed([-20, 0, 20], 0, stroke)}
      {/* Thermal + magnetic trip indicator on left */}
      <polyline
        points="-29,-5 -29,-2 -32,-2 -32,3 -29,3 -29,6"
        fill="none"
        stroke={stroke}
        strokeWidth={1.2}
      />
      <text x={-30} y={13} fontSize={6} textAnchor="middle" fill={stroke} fontFamily="monospace">
        I&gt;
      </text>
    </g>
  ),
  thermal_relay_3p: ({ stroke = STROKE }) => (
    <g>
      {[-20, 0, 20].map((x) => thermalElement(x, stroke))}
      <rect
        x={-28}
        y={-11}
        width={56}
        height={22}
        rx={2}
        fill="none"
        stroke={stroke}
        strokeWidth={1}
        strokeDasharray="3 2"
      />
    </g>
  ),
};
