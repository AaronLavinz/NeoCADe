import type { SymbolRenderer } from './power';

const STROKE = '#111827';
const HOSE_COLOR = '#1D4ED8';
const WIRE_COLOR = '#991B1B';

export const WIRE_COMPONENT_SYMBOLS: Readonly<Record<string, SymbolRenderer>> = {
  cable_hose: () => (
    <g fill="none">
      <line x1={-20} y1={0} x2={20} y2={0} stroke={HOSE_COLOR} strokeWidth={3.2} />
    </g>
  ),

  cable_hose_left: () => (
    <g fill="none">
      <line x1={-10} y1={10} x2={0} y2={0} stroke={WIRE_COLOR} strokeWidth={1.5} />
      <line x1={-12} y1={0} x2={10} y2={0} stroke={HOSE_COLOR} strokeWidth={3.2} />
    </g>
  ),

  cable_hose_right: () => (
    <g fill="none">
      <line x1={10} y1={10} x2={0} y2={0} stroke={WIRE_COLOR} strokeWidth={1.5} />
      <line x1={-10} y1={0} x2={12} y2={0} stroke={HOSE_COLOR} strokeWidth={3.2} />
    </g>
  ),

  terminal_block_square: ({ stroke = STROKE }) => (
    <g stroke={stroke} strokeWidth={1.5} fill="none">
      <line x1={0} y1={-10} x2={0} y2={-4.5} />
      <line x1={0} y1={4.5} x2={0} y2={10} />
      <rect x={-4.5} y={-4.5} width={9} height={9} fill="#ffffff" />
    </g>
  ),

  terminal_block: ({ stroke = STROKE }) => (
    <g stroke={stroke} strokeWidth={1.5} fill="none">
      <line x1={0} y1={-10} x2={0} y2={-4} />
      <line x1={0} y1={4} x2={0} y2={10} />
      <circle cx={0} cy={0} r={4} fill="#ffffff" />
    </g>
  ),

  terminal_strip_2p: ({ stroke = STROKE }) => (
    <g stroke={stroke} strokeWidth={1.5} fill="none">
      {[0, 20].map((x) => (
        <g key={x}>
          <line x1={x} y1={-10} x2={x} y2={-4} />
          <line x1={x} y1={4} x2={x} y2={10} />
          <circle cx={x} cy={0} r={4} fill="#ffffff" />
        </g>
      ))}
      <line x1={4} y1={0} x2={16} y2={0} strokeWidth={1} strokeDasharray="2 2" />
    </g>
  ),

  terminal_strip_3p: ({ stroke = STROKE }) => (
    <g stroke={stroke} strokeWidth={1.5} fill="none">
      {[-20, 0, 20].map((x) => (
        <g key={x}>
          <line x1={x} y1={-10} x2={x} y2={-4} />
          <line x1={x} y1={4} x2={x} y2={10} />
          <circle cx={x} cy={0} r={4} fill="#ffffff" />
        </g>
      ))}
      <line x1={-16} y1={0} x2={-4} y2={0} strokeWidth={1} strokeDasharray="2 2" />
      <line x1={4} y1={0} x2={16} y2={0} strokeWidth={1} strokeDasharray="2 2" />
    </g>
  ),

  terminal_strip_4p: ({ stroke = STROKE }) => (
    <g stroke={stroke} strokeWidth={1.5} fill="none">
      {[-20, 0, 20, 40].map((x) => (
        <g key={x}>
          <line x1={x} y1={-10} x2={x} y2={-4} />
          <line x1={x} y1={4} x2={x} y2={10} />
          <circle cx={x} cy={0} r={4} fill="#ffffff" />
        </g>
      ))}
      <line x1={-16} y1={0} x2={-4} y2={0} strokeWidth={1} strokeDasharray="2 2" />
      <line x1={4} y1={0} x2={16} y2={0} strokeWidth={1} strokeDasharray="2 2" />
      <line x1={24} y1={0} x2={36} y2={0} strokeWidth={1} strokeDasharray="2 2" />
    </g>
  ),

  net_link_out: ({ stroke = STROKE, sim }) => {
    const active = sim?.energized === true;
    const c = active ? '#15803D' : stroke;
    return (
      <g stroke={c} strokeWidth={1.5} fill="none">
        <line x1={-10} y1={0} x2={-4} y2={0} />
        <polygon
          points="-4,-4.5 5,-4.5 10,0 5,4.5 -4,4.5"
          fill={active ? '#DCFCE7' : '#ffffff'}
        />
      </g>
    );
  },

  net_link_in: ({ stroke = STROKE, sim }) => {
    const active = sim?.energized === true;
    const c = active ? '#15803D' : stroke;
    return (
      <g stroke={c} strokeWidth={1.5} fill="none">
        <line x1={4} y1={0} x2={10} y2={0} />
        <polygon
          points="-10,-4.5 -1,-4.5 4,0 -1,4.5 -10,4.5"
          fill={active ? '#DCFCE7' : '#ffffff'}
        />
      </g>
    );
  },
};
