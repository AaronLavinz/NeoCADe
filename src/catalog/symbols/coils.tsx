import type { SymbolRenderer } from './power';

const STROKE = '#111827';

const LAMP_COLORS: Readonly<Record<string, string>> = {
  green: '#22C55E',
  red: '#EF4444',
  amber: '#F59E0B',
  yellow: '#EAB308',
  blue: '#3B82F6',
  white: '#F8FAFC',
};

export const COIL_SYMBOLS: Readonly<Record<string, SymbolRenderer>> = {
  coil_contactor: ({ stroke = STROKE }) => (
    <g stroke={stroke} strokeWidth={1.5} fill="none">
      <line x1={0} y1={-20} x2={0} y2={-9} />
      <line x1={0} y1={9} x2={0} y2={20} />
      <rect x={-13} y={-9} width={26} height={18} fill="#ffffff" />
    </g>
  ),

  coil_ton: ({ stroke = STROKE }) => (
    <g stroke={stroke} strokeWidth={1.5} fill="none">
      <line x1={0} y1={-20} x2={0} y2={-9} />
      <line x1={0} y1={9} x2={0} y2={20} />
      <rect x={-15} y={-9} width={30} height={18} fill="#ffffff" />
      {/* Left compartment with X (IEC on-delay) */}
      <line x1={-7} y1={-9} x2={-7} y2={9} />
      <line x1={-15} y1={-9} x2={-7} y2={9} strokeWidth={1.1} />
      <line x1={-7} y1={-9} x2={-15} y2={9} strokeWidth={1.1} />
    </g>
  ),

  coil_tof: ({ stroke = STROKE }) => (
    <g stroke={stroke} strokeWidth={1.5} fill="none">
      <line x1={0} y1={-20} x2={0} y2={-9} />
      <line x1={0} y1={9} x2={0} y2={20} />
      <rect x={-15} y={-9} width={30} height={18} fill="#ffffff" />
      {/* Left compartment solid black (IEC off-delay) */}
      <rect x={-15} y={-9} width={8} height={18} fill={stroke} />
    </g>
  ),

  pilot_lamp: ({ stroke = STROKE, props }) => {
    const colorKey = typeof props?.['color'] === 'string' ? props['color'].toLowerCase() : 'green';
    const tint = LAMP_COLORS[colorKey] ?? '#22C55E';
    return (
      <g stroke={stroke} strokeWidth={1.5} fill="none">
        <line x1={0} y1={-20} x2={0} y2={-10} />
        <line x1={0} y1={10} x2={0} y2={20} />
        <circle cx={0} cy={0} r={10} fill="#ffffff" />
        <circle cx={0} cy={0} r={8.5} fill={tint} fillOpacity={0.22} stroke="none" />
        <line x1={-7} y1={-7} x2={7} y2={7} strokeWidth={1.3} />
        <line x1={7} y1={-7} x2={-7} y2={7} strokeWidth={1.3} />
      </g>
    );
  },

  buzzer: ({ stroke = STROKE }) => (
    <g stroke={stroke} strokeWidth={1.5} fill="none">
      <line x1={0} y1={-20} x2={0} y2={-8} />
      <line x1={0} y1={8} x2={0} y2={20} />
      <path d="M -9 -8 A 9 9 0 0 1 9 -8 Z" fill="#ffffff" />
      <line x1={-9} y1={-8} x2={9} y2={-8} />
      <rect x={-6} y={-8} width={12} height={16} fill="#ffffff" />
      <path d="M 10 -4 Q 14 0 10 4" strokeWidth={1.2} />
      <path d="M 13 -7 Q 18 0 13 7" strokeWidth={1.1} />
    </g>
  ),
};
