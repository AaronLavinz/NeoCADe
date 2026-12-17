import type { ReactNode } from 'react';
import type { SymbolRenderer } from './power';

const STROKE = '#111827';

function fusePole(x: number, withDisconnector: boolean, stroke: string): ReactNode {
  if (!withDisconnector) {
    return (
      <g key={x} stroke={stroke} strokeWidth={1.5} fill="none">
        <line x1={x} y1={-20} x2={x} y2={20} />
        <rect x={x - 4} y={-9} width={8} height={18} fill="#ffffff" />
        <line x1={x} y1={-9} x2={x} y2={9} strokeWidth={1.1} />
      </g>
    );
  }
  return (
    <g key={x} stroke={stroke} strokeWidth={1.5} fill="none">
      <line x1={x} y1={-20} x2={x} y2={-10} />
      <line x1={x - 3} y1={-10} x2={x + 3} y2={-10} />
      <line x1={x} y1={10} x2={x} y2={20} />
      {/* Open disconnector blade with integrated fuse rectangle */}
      <line x1={x} y1={10} x2={x - 7} y2={-9} />
      <rect
        x={x - 6.5}
        y={-6}
        width={5.5}
        height={12}
        fill="#ffffff"
        transform={`rotate(-20 ${x - 3.5} 0)`}
      />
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
      x2={last - 4}
      y2={0}
      stroke={stroke}
      strokeWidth={1}
      strokeDasharray="3 2"
    />
  );
}

export const FUSE_SYMBOLS: Readonly<Record<string, SymbolRenderer>> = {
  fuse_1p: ({ stroke = STROKE }) => <g>{fusePole(0, false, stroke)}</g>,
  fuse_3p: ({ stroke = STROKE }) => (
    <g>
      {[-20, 0, 20].map((x) => fusePole(x, false, stroke))}
      {gangedLink([-20, 0, 20], stroke)}
    </g>
  ),
  fuse_disconnector_1p: ({ stroke = STROKE }) => (
    <g>{fusePole(0, true, stroke)}</g>
  ),
  fuse_disconnector_3p: ({ stroke = STROKE }) => (
    <g>
      {[-20, 0, 20].map((x) => fusePole(x, true, stroke))}
      {gangedLink([-20, 0, 20], stroke)}
    </g>
  ),
};
