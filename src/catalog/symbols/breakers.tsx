import type { ReactNode } from 'react';
import type { SymbolRenderer } from './power';
import { renderPeLine } from './peHelpers';

const STROKE = '#111827';
const TRIP_STROKE = '#DC2626';

function breakerPole(
  x: number,
  stroke: string,
  isNeutral: boolean = false,
  closed?: boolean,
  tripped?: boolean
): ReactNode {
  const bladeColor = tripped ? TRIP_STROKE : stroke;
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

function piaDecor(leftX: number, stroke: string, tripped?: boolean): ReactNode {
  const c = tripped ? TRIP_STROKE : stroke;
  return (
    <g>
      <polyline
        points={`${leftX - 9},-5 ${leftX - 9},-2 ${leftX - 12},-2 ${leftX - 12},3 ${leftX - 9},3 ${leftX - 9},6`}
        fill="none"
        stroke={c}
        strokeWidth={1.2}
      />
      <text x={leftX - 10} y={13} fontSize={6} textAnchor="middle" fill={stroke} fontFamily="monospace">
        I&gt;
      </text>
    </g>
  );
}

function largeBreakerPole(
  x: number,
  stroke: string,
  isNeutral: boolean = false,
  closed?: boolean,
  tripped?: boolean
): ReactNode {
  const bladeColor = tripped ? TRIP_STROKE : stroke;
  return (
    <g key={x} stroke={stroke} strokeWidth={1.5} fill="none">
      {/* Top terminal lead */}
      <line x1={x} y1={-30} x2={x} y2={-22} />
      {/* IEC circuit breaker cross mark or neutral circle */}
      {isNeutral ? (
        <circle cx={x} cy={-22} r={2} fill="#ffffff" />
      ) : (
        <g strokeWidth={1.3}>
          <line x1={x - 2.5} y1={-24.5} x2={x + 2.5} y2={-19.5} />
          <line x1={x + 2.5} y1={-24.5} x2={x - 2.5} y2={-19.5} />
        </g>
      )}
      {/* Movable blade */}
      {closed ? (
        <line x1={x} y1={-8} x2={x} y2={-22} stroke={bladeColor} strokeWidth={2} />
      ) : (
        <line x1={x} y1={-8} x2={x - 6} y2={-21} stroke={bladeColor} strokeWidth={tripped ? 1.8 : 1.5} />
      )}
      {isNeutral ? (
        <line x1={x} y1={-8} x2={x} y2={30} />
      ) : (
        <>
          <line x1={x} y1={-8} x2={x} y2={-4} />
          {/* Thermal overload release box */}
          <rect
            x={x - 6}
            y={-4}
            width={12}
            height={12}
            fill="#ffffff"
            stroke={bladeColor}
            strokeWidth={1.2}
          />
          <polyline
            points={`${x},-4 ${x},-1 ${x - 3},-1 ${x - 3},5 ${x},5 ${x},8`}
            fill="none"
            stroke={bladeColor}
            strokeWidth={1.2}
          />
          <line x1={x} y1={8} x2={x} y2={11} />
          {/* Magnetic short-circuit release box */}
          <rect
            x={x - 6}
            y={11}
            width={12}
            height={12}
            fill="#ffffff"
            stroke={bladeColor}
            strokeWidth={1.2}
          />
          <text
            x={x}
            y={19.5}
            textAnchor="middle"
            fontSize={7}
            fontWeight={600}
            fill={bladeColor}
            stroke="none"
            fontFamily="monospace"
          >
            I&gt;
          </text>
          {/* Bottom terminal lead */}
          <line x1={x} y1={23} x2={x} y2={30} />
        </>
      )}
    </g>
  );
}

function largeBreakerLinkage(xs: readonly number[], stroke: string, tripped?: boolean): ReactNode {
  const first = xs[0];
  const last = xs[xs.length - 1];
  if (first === undefined || last === undefined) {
    return null;
  }
  const c = tripped ? TRIP_STROKE : stroke;
  const linkX = first - 10;
  return (
    <g>
      {/* Horizontal dashed mechanical linkage across blades */}
      <line
        x1={first - 13}
        y1={-15}
        x2={last - 2}
        y2={-15}
        stroke={c}
        strokeWidth={1}
        strokeDasharray="3 2"
      />
      {/* Manual operating actuator handle */}
      <polyline
        points={`${first - 13},-19 ${first - 16},-19 ${first - 16},-11 ${first - 13},-11`}
        fill="none"
        stroke={stroke}
        strokeWidth={1.3}
      />
      {/* Vertical dashed trip bar down to thermal & magnetic boxes */}
      <line
        x1={linkX}
        y1={-15}
        x2={linkX}
        y2={17}
        stroke={c}
        strokeWidth={1}
        strokeDasharray="3 2"
      />
      <line
        x1={linkX}
        y1={2}
        x2={first - 6}
        y2={2}
        stroke={c}
        strokeWidth={1}
        strokeDasharray="2 1.5"
      />
      <line
        x1={linkX}
        y1={17}
        x2={first - 6}
        y2={17}
        stroke={c}
        strokeWidth={1}
        strokeDasharray="2 1.5"
      />
    </g>
  );
}

function renderSpdSymbol(
  xs: readonly number[],
  peX: number,
  stroke: string,
  active: boolean
): ReactNode {
  const minX = (xs[0] ?? 0) - 8;
  const maxX = (xs[xs.length - 1] ?? 0) + 8;
  const c = active ? '#15803D' : stroke;
  return (
    <g stroke={c} strokeWidth={1.3} fill="none">
      {xs.map((x) => (
        <g key={x}>
          <line x1={x} y1={-20} x2={x} y2={-6} />
          {/* Arrestor arrow / varistor inside */}
          <polygon points={`${x - 3},-6 ${x + 3},-6 ${x},0`} fill={c} />
          <polygon points={`${x - 3},6 ${x + 3},6 ${x},0`} fill={c} />
          <line x1={x} y1={6} x2={x} y2={11} />
        </g>
      ))}
      <line x1={xs[0] ?? 0} y1={11} x2={xs[xs.length - 1] ?? 0} y2={11} />
      {renderPeLine(peX, 11, peX, 20, 1.5)}
      <rect
        x={minX}
        y={-12}
        width={maxX - minX}
        height={26}
        rx={2}
        fill={active ? '#DCFCE7' : 'none'}
        fillOpacity={active ? 0.35 : 0}
        strokeDasharray="3 2"
      />
    </g>
  );
}

export const BREAKER_SYMBOLS: Readonly<Record<string, SymbolRenderer>> = {
  mcb_1p: ({ stroke = STROKE, sim }) => (
    <g>
      {breakerPole(0, stroke, false, sim?.contactClosed?.[0], sim?.tripped)}
      {piaDecor(0, stroke, sim?.tripped)}
      {sim?.tripped && tripBadge(0, 0)}
    </g>
  ),
  mcb_1p_n: ({ stroke = STROKE, sim }) => (
    <g>
      {breakerPole(0, stroke, false, sim?.contactClosed?.[0], sim?.tripped)}
      {breakerPole(20, stroke, true, sim?.contactClosed?.[1], sim?.tripped)}
      {gangedDashed([0, 20], 0, stroke)}
      {piaDecor(0, stroke, sim?.tripped)}
      {sim?.tripped && tripBadge(10, 0)}
    </g>
  ),
  mcb_2p: ({ stroke = STROKE, sim }) => (
    <g>
      {breakerPole(0, stroke, false, sim?.contactClosed?.[0], sim?.tripped)}
      {breakerPole(20, stroke, false, sim?.contactClosed?.[1], sim?.tripped)}
      {gangedDashed([0, 20], 0, stroke)}
      {piaDecor(0, stroke, sim?.tripped)}
      {sim?.tripped && tripBadge(10, 0)}
    </g>
  ),
  mcb_3p: ({ stroke = STROKE, sim }) => (
    <g>
      {[-20, 0, 20].map((x, idx) =>
        breakerPole(x, stroke, false, sim?.contactClosed?.[idx], sim?.tripped)
      )}
      {gangedDashed([-20, 0, 20], 0, stroke)}
      {piaDecor(-20, stroke, sim?.tripped)}
      {sim?.tripped && tripBadge(0, 0)}
    </g>
  ),
  mcb_4p: ({ stroke = STROKE, sim }) => (
    <g>
      {[-20, 0, 20, 40].map((x, idx) =>
        breakerPole(x, stroke, false, sim?.contactClosed?.[idx], sim?.tripped)
      )}
      {gangedDashed([-20, 0, 20, 40], 0, stroke)}
      {piaDecor(-20, stroke, sim?.tripped)}
      {sim?.tripped && tripBadge(10, 0)}
    </g>
  ),
  rcd_2p: ({ stroke = STROKE, sim }) => (
    <g>
      {breakerPole(0, stroke, false, sim?.contactClosed?.[0], sim?.tripped)}
      {breakerPole(20, stroke, false, sim?.contactClosed?.[1], sim?.tripped)}
      {gangedDashed([0, 20], 0, stroke)}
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

  motor_breaker_1p: ({ stroke = STROKE, sim }) => (
    <g>
      {largeBreakerPole(0, stroke, false, sim?.contactClosed?.[0], sim?.tripped)}
      {largeBreakerLinkage([0], stroke, sim?.tripped)}
      {sim?.tripped && tripBadge(0, -15)}
    </g>
  ),
  motor_breaker_1p_n: ({ stroke = STROKE, sim }) => (
    <g>
      {largeBreakerPole(0, stroke, false, sim?.contactClosed?.[0], sim?.tripped)}
      {largeBreakerPole(20, stroke, true, sim?.contactClosed?.[1], sim?.tripped)}
      {largeBreakerLinkage([0, 20], stroke, sim?.tripped)}
      {sim?.tripped && tripBadge(10, -15)}
    </g>
  ),
  motor_breaker_2p: ({ stroke = STROKE, sim }) => (
    <g>
      {largeBreakerPole(0, stroke, false, sim?.contactClosed?.[0], sim?.tripped)}
      {largeBreakerPole(20, stroke, false, sim?.contactClosed?.[1], sim?.tripped)}
      {largeBreakerLinkage([0, 20], stroke, sim?.tripped)}
      {sim?.tripped && tripBadge(10, -15)}
    </g>
  ),
  motor_breaker_3p: ({ stroke = STROKE, sim }) => (
    <g>
      {[-20, 0, 20].map((x, idx) =>
        largeBreakerPole(x, stroke, false, sim?.contactClosed?.[idx], sim?.tripped)
      )}
      {largeBreakerLinkage([-20, 0, 20], stroke, sim?.tripped)}
      {sim?.tripped && tripBadge(0, -15)}
    </g>
  ),
  motor_breaker_4p: ({ stroke = STROKE, sim }) => (
    <g>
      {[-20, 0, 20, 40].map((x, idx) =>
        largeBreakerPole(x, stroke, false, sim?.contactClosed?.[idx], sim?.tripped)
      )}
      {largeBreakerLinkage([-20, 0, 20, 40], stroke, sim?.tripped)}
      {sim?.tripped && tripBadge(10, -15)}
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

  spd_1p_n: ({ stroke = STROKE, sim }) =>
    renderSpdSymbol([0, 20], 10, stroke, sim?.energized === true),

  spd_3p_n: ({ stroke = STROKE, sim }) =>
    renderSpdSymbol([-20, 0, 20, 40], 10, stroke, sim?.energized === true),
};
