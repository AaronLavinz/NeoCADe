import type { ReactNode } from 'react';
import type { SymbolRenderer } from './power';

const STROKE = '#111827';
const BLOWN_STROKE = '#DC2626';

function fusePole(
  x: number,
  withDisconnector: boolean,
  stroke: string,
  closed?: boolean,
  blown?: boolean,
  isNeutralLink: boolean = false
): ReactNode {
  if (isNeutralLink) {
    if (!withDisconnector) {
      return (
        <g key={`n-${x}`} stroke={stroke} strokeWidth={1.5} fill="none">
          <line x1={x} y1={-20} x2={x} y2={20} />
          <line x1={x - 3.5} y1={-6} x2={x + 3.5} y2={-6} strokeWidth={1.4} />
          <line x1={x - 3.5} y1={6} x2={x + 3.5} y2={6} strokeWidth={1.4} />
        </g>
      );
    }
    return (
      <g key={`nd-${x}`} stroke={stroke} strokeWidth={1.5} fill="none">
        <line x1={x} y1={-20} x2={x} y2={-10} />
        <line x1={x - 3} y1={-10} x2={x + 3} y2={-10} />
        <line x1={x} y1={10} x2={x} y2={20} />
        {closed ? (
          <line x1={x} y1={10} x2={x} y2={-10} strokeWidth={2} />
        ) : (
          <line x1={x} y1={10} x2={x - 7} y2={-9} />
        )}
      </g>
    );
  }

  if (!withDisconnector) {
    return (
      <g key={x} stroke={blown ? BLOWN_STROKE : stroke} strokeWidth={1.5} fill="none">
        <line x1={x} y1={-20} x2={x} y2={-9} />
        <line x1={x} y1={9} x2={x} y2={20} />
        <rect
          x={x - 4}
          y={-9}
          width={8}
          height={18}
          fill={blown ? '#FEE2E2' : '#ffffff'}
        />
        {blown ? (
          <g stroke={BLOWN_STROKE} strokeWidth={1.4}>
            <line x1={x - 3} y1={-3} x2={x + 3} y2={3} />
            <line x1={x + 3} y1={-3} x2={x - 3} y2={3} />
          </g>
        ) : (
          <line x1={x} y1={-9} x2={x} y2={9} strokeWidth={1.1} />
        )}
      </g>
    );
  }

  const bladeColor = blown ? BLOWN_STROKE : stroke;
  return (
    <g key={x} stroke={stroke} strokeWidth={1.5} fill="none">
      <line x1={x} y1={-20} x2={x} y2={-10} />
      <line x1={x - 3} y1={-10} x2={x + 3} y2={-10} />
      <line x1={x} y1={10} x2={x} y2={20} />
      {closed && !blown ? (
        <g stroke={bladeColor}>
          <line x1={x} y1={10} x2={x} y2={-10} strokeWidth={2} />
          <rect x={x - 3} y={-6} width={6} height={12} fill="#ffffff" />
        </g>
      ) : (
        <g stroke={bladeColor}>
          <line x1={x} y1={10} x2={x - 7} y2={-9} />
          <rect
            x={x - 6.5}
            y={-6}
            width={5.5}
            height={12}
            fill={blown ? '#FEE2E2' : '#ffffff'}
            transform={`rotate(-20 ${x - 3.5} 0)`}
          />
        </g>
      )}
    </g>
  );
}

function gangedLink(xs: readonly number[], stroke: string): ReactNode {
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
      x2={last - 2}
      y2={0}
      stroke={stroke}
      strokeWidth={1}
      strokeDasharray="3 2"
    />
  );
}

export const FUSE_SYMBOLS: Readonly<Record<string, SymbolRenderer>> = {
  fuse_1p: ({ stroke = STROKE, sim }) => (
    <g>{fusePole(0, false, stroke, sim?.contactClosed?.[0], sim?.blownPoles?.includes(0))}</g>
  ),
  fuse_1p_n: ({ stroke = STROKE, sim }) => (
    <g>
      {fusePole(0, false, stroke, sim?.contactClosed?.[0], sim?.blownPoles?.includes(0))}
      {fusePole(20, false, stroke, sim?.contactClosed?.[1], false, true)}
      {gangedLink([0, 20], stroke)}
    </g>
  ),
  fuse_2p: ({ stroke = STROKE, sim }) => (
    <g>
      {[0, 20].map((x, idx) =>
        fusePole(x, false, stroke, sim?.contactClosed?.[idx], sim?.blownPoles?.includes(idx))
      )}
      {gangedLink([0, 20], stroke)}
    </g>
  ),
  fuse_3p: ({ stroke = STROKE, sim }) => (
    <g>
      {[-20, 0, 20].map((x, idx) =>
        fusePole(x, false, stroke, sim?.contactClosed?.[idx], sim?.blownPoles?.includes(idx))
      )}
      {gangedLink([-20, 0, 20], stroke)}
    </g>
  ),
  fuse_3p_n: ({ stroke = STROKE, sim }) => (
    <g>
      {[-20, 0, 20].map((x, idx) =>
        fusePole(x, false, stroke, sim?.contactClosed?.[idx], sim?.blownPoles?.includes(idx))
      )}
      {fusePole(40, false, stroke, sim?.contactClosed?.[3], false, true)}
      {gangedLink([-20, 0, 20, 40], stroke)}
    </g>
  ),

  fuse_disconnector_1p: ({ stroke = STROKE, sim }) => (
    <g>{fusePole(0, true, stroke, sim?.contactClosed?.[0], sim?.blownPoles?.includes(0))}</g>
  ),
  fuse_disconnector_1p_n: ({ stroke = STROKE, sim }) => (
    <g>
      {fusePole(0, true, stroke, sim?.contactClosed?.[0], sim?.blownPoles?.includes(0))}
      {fusePole(20, true, stroke, sim?.contactClosed?.[1], false, true)}
      {gangedLink([0, 20], stroke)}
    </g>
  ),
  fuse_disconnector_2p: ({ stroke = STROKE, sim }) => (
    <g>
      {[0, 20].map((x, idx) =>
        fusePole(x, true, stroke, sim?.contactClosed?.[idx], sim?.blownPoles?.includes(idx))
      )}
      {gangedLink([0, 20], stroke)}
    </g>
  ),
  fuse_disconnector_3p: ({ stroke = STROKE, sim }) => (
    <g>
      {[-20, 0, 20].map((x, idx) =>
        fusePole(x, true, stroke, sim?.contactClosed?.[idx], sim?.blownPoles?.includes(idx))
      )}
      {gangedLink([-20, 0, 20], stroke)}
    </g>
  ),
  fuse_disconnector_3p_n: ({ stroke = STROKE, sim }) => (
    <g>
      {[-20, 0, 20].map((x, idx) =>
        fusePole(x, true, stroke, sim?.contactClosed?.[idx], sim?.blownPoles?.includes(idx))
      )}
      {fusePole(40, true, stroke, sim?.contactClosed?.[3], false, true)}
      {gangedLink([-20, 0, 20, 40], stroke)}
    </g>
  ),
};
