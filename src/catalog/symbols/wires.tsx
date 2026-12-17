import type { SymbolRenderer } from './power';

const STROKE = '#111827';

export const WIRE_COMPONENT_SYMBOLS: Readonly<Record<string, SymbolRenderer>> = {
  terminal_block: ({ stroke = STROKE }) => (
    <g stroke={stroke} strokeWidth={1.5} fill="none">
      <line x1={0} y1={-10} x2={0} y2={-4} />
      <line x1={0} y1={4} x2={0} y2={10} />
      <circle cx={0} cy={0} r={4} fill="#ffffff" />
    </g>
  ),
};
