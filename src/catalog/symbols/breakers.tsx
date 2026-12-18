import type { ReactNode } from 'react';
import type { SymbolRenderer } from './power';

const STROKE = '#111827';
const CLOSED_STROKE = '#15803D';
const TRIP_STROKE = '#DC2626';

function breakerPole(
  x: number,
  stroke: string,
  isNeutral: boolean = false,
  closed?: boolean,
  tripped?: boolean
): ReactNode {
  const bladeColor = tripped ? TRIP_STROKE : closed ? CLOSED_STROKE : stroke;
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
      {closed ? (
        <line x1={x} y1={9} x2={x} y2={-9} stroke={bladeColor} strokeWidth={2} />
      ) : (
        <line x1={x} y1={9} x2={x - 6} y2={-8} stroke={bladeColor} strokeWidth={tripped ? 1.8 : 1.5} />
      )}
    </g>
  );
}

function tripBadge(cx: number, y: number): ReactNode {
  return (
    <g>
      <rect x={cx - 14} y={y - 6} width={28} height={11} rx={2} fill="#DC2626" />
      <text
        x={cx}
        y={y + 2}
        textAnchor="middle"
        fontSize={6.5}
        fontWeight={700}
        fill="#FFFFFF"
        fontFamily="monospace"
      >
        ⚡TRIP
      </text>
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
  mcb_1p: ({ stroke = STROKE, sim }) => (
    <g>
      {breakerPole(0, stroke, false, sim?.contactClosed?.[0], sim?.tripped)}
      {sim?.tripped && tripBadge(0, 0)}
    </g>
  ),
  mcb_1p_n: ({ stroke = STROKE, sim }) => (
    <g>
      {breakerPole(0, stroke, false, sim?.contactClosed?.[0], sim?.tripped)}
      {breakerPole(20, stroke, true, sim?.contactClosed?.[1], sim?.tripped)}
      {gangedDashed([0, 20], 0, stroke)}
      {sim?.tripped && tripBadge(10, 0)}
    </g>
  ),
  mcb_2p: ({ stroke = STROKE, sim }) => (
    <g>
      {breakerPole(0, stroke, false, sim?.contactClosed?.[0], sim?.tripped)}
      {breakerPole(20, stroke, false, sim?.contactClosed?.[1], sim?.tripped)}
      {gangedDashed([0, 20], 0, stroke)}
      {sim?.tripped && tripBadge(10, 0)}
    </g>
  ),
  mcb_3p: ({ stroke = STROKE, sim }) => (
    <g>
      {[-20, 0, 20].map((x, idx) =>
        breakerPole(x, stroke, false, sim?.contactClosed?.[idx], sim?.tripped)
      )}
      {gangedDashed([-20, 0, 20], 0, stroke)}
      {sim?.tripped && tripBadge(0, 0)}
    </g>
  ),
  mcb_4p: ({ stroke = STROKE, sim }) => (
    <g>
      {[-20, 0, 20, 40].map((x, idx) =>
        breakerPole(x, stroke, false, sim?.contactClosed?.[idx], sim?.tripped)
      )}
      {gangedDashed([-20, 0, 20, 40], 0, stroke)}
      {sim?.tripped && tripBadge(10, 0)}
    </g>
  ),
  rcd_2p: ({ stroke = STROKE, sim }) => (
    <g>
      {breakerPole(0, stroke, false, sim?.contactClosed?.[0], sim?.tripped)}
      {breakerPole(20, stroke, false, sim?.contactClosed?.[1], sim?.tripped)}
      {gangedDashed([0, 20], 0, stroke)}
      {/* Differential toroid */}
      <ellipse cx={10} cy={13} rx={14} ry={3.5} fill="none" stroke={stroke} strokeWidth={1.2} />
      {sim?.tripped && tripBadge(10, 0)}
    </g>
  ),
  rcd_4p: ({ stroke = STROKE, sim }) => (
    <g>
      {[-20, 0, 20, 40].map((x, idx) =>
        breakerPole(x, stroke, false, sim?.contactClosed?.[idx], sim?.tripped)
      )}
      {gangedDashed([-20, 0, 20, 40], 0, stroke)}
      <ellipse cx={10} cy={13} rx={34} ry={3.5} fill="none" stroke={stroke} strokeWidth={1.2} />
      {sim?.tripped && tripBadge(10, 0)}
    </g>
  ),
  motor_breaker_3p: ({ stroke = STROKE, sim }) => (
    <g>
      {[-20, 0, 20].map((x, idx) =>
        breakerPole(x, stroke, false, sim?.contactClosed?.[idx], sim?.tripped)
      )}
      {gangedDashed([-20, 0, 20], 0, stroke)}
      {/* Thermal + magnetic trip indicator on left */}
      <polyline
        points="-29,-5 -29,-2 -32,-2 -32,3 -29,3 -29,6"
        fill="none"
        stroke={sim?.tripped ? TRIP_STROKE : stroke}
        strokeWidth={1.2}
      />
      <text x={-30} y={13} fontSize={6} textAnchor="middle" fill={stroke} fontFamily="monospace">
        I&gt;
      </text>
      {sim?.tripped && tripBadge(0, 0)}
    </g>
  ),
  thermal_relay_3p: ({ stroke = STROKE, sim }) => {
    const tripped = sim?.thermal?.tripped ?? false;
    const overloadMs = sim?.thermal?.overloadMs ?? 0;
    const tripMs = sim?.thermal?.tripThresholdMs ?? 4000;
    const overloadRatio = Math.min(1, overloadMs / Math.max(1, tripMs));
    const boxStroke = tripped ? TRIP_STROKE : overloadMs > 0 ? '#D97706' : stroke;

    return (
      <g>
        {[-20, 0, 20].map((x) => thermalElement(x, tripped ? TRIP_STROKE : stroke))}
        <rect
          x={-28}
          y={-11}
          width={56}
          height={22}
          rx={2}
          fill={tripped ? '#FEE2E2' : overloadMs > 0 ? '#FEF3C7' : 'none'}
          fillOpacity={tripped || overloadMs > 0 ? 0.55 : 0}
          stroke={boxStroke}
          strokeWidth={tripped ? 1.5 : 1}
          strokeDasharray="3 2"
        />
        {overloadMs > 0 && !tripped && (
          <rect
            x={-26}
            y={8}
            width={52 * overloadRatio}
            height={2.5}
            rx={1}
            fill="#D97706"
          />
        )}
        {tripped && tripBadge(0, 0)}
      </g>
    );
  },
};
