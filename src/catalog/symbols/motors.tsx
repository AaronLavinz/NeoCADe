import type { SymbolRenderer } from './power';

const STROKE = '#111827';
const PE_COLOR = '#15803D';

export const MOTOR_SYMBOLS: Readonly<Record<string, SymbolRenderer>> = {
  motor_3ph_3t: ({ stroke = STROKE }) => (
    <g stroke={stroke} strokeWidth={1.5} fill="none">
      {/* Top phase leads U1(-20,-30), V1(0,-30), W1(20,-30) */}
      <line x1={-20} y1={-30} x2={-12} y2={-14} />
      <line x1={0} y1={-30} x2={0} y2={-18} />
      <line x1={20} y1={-30} x2={12} y2={-14} />
      {/* PE lead (40,-30) */}
      <polyline points="40,-30 40,-4 18,-4" stroke={PE_COLOR} strokeDasharray="3 2" />
      <circle cx={0} cy={0} r={18} fill="#ffffff" stroke={stroke} strokeWidth={1.6} />
      <text
        x={0}
        y={-1}
        textAnchor="middle"
        fontSize={12}
        fontWeight={700}
        fill={stroke}
        stroke="none"
        fontFamily="sans-serif"
      >
        M
      </text>
      <text
        x={0}
        y={10}
        textAnchor="middle"
        fontSize={7.5}
        fill={stroke}
        stroke="none"
        fontFamily="monospace"
      >
        3~
      </text>
    </g>
  ),

  motor_3ph_6t: ({ stroke = STROKE }) => (
    <g stroke={stroke} strokeWidth={1.5} fill="none">
      {/* Top leads U1(-20,-30), V1(0,-30), W1(20,-30) */}
      <line x1={-20} y1={-30} x2={-12} y2={-14} />
      <line x1={0} y1={-30} x2={0} y2={-18} />
      <line x1={20} y1={-30} x2={12} y2={-14} />
      {/* Bottom leads W2(-20,30), U2(0,30), V2(20,30) */}
      <line x1={-20} y1={30} x2={-12} y2={14} />
      <line x1={0} y1={30} x2={0} y2={18} />
      <line x1={20} y1={30} x2={12} y2={14} />
      {/* PE lead (40,-30) */}
      <polyline points="40,-30 40,-4 18,-4" stroke={PE_COLOR} strokeDasharray="3 2" />
      <circle cx={0} cy={0} r={18} fill="#ffffff" stroke={stroke} strokeWidth={1.6} />
      <text
        x={0}
        y={-1}
        textAnchor="middle"
        fontSize={12}
        fontWeight={700}
        fill={stroke}
        stroke="none"
        fontFamily="sans-serif"
      >
        M
      </text>
      <text
        x={0}
        y={10}
        textAnchor="middle"
        fontSize={7}
        fill={stroke}
        stroke="none"
        fontFamily="monospace"
      >
        3~ Y/Δ
      </text>
    </g>
  ),

  motor_1ph: ({ stroke = STROKE }) => (
    <g stroke={stroke} strokeWidth={1.5} fill="none">
      {/* Top leads U1(-10,-30), U2(10,-30), PE(30,-30) */}
      <line x1={-10} y1={-30} x2={-8} y2={-16} />
      <line x1={10} y1={-30} x2={8} y2={-16} />
      <polyline points="30,-30 30,-4 18,-4" stroke={PE_COLOR} strokeDasharray="3 2" />
      <circle cx={0} cy={0} r={18} fill="#ffffff" stroke={stroke} strokeWidth={1.6} />
      <text
        x={0}
        y={-1}
        textAnchor="middle"
        fontSize={12}
        fontWeight={700}
        fill={stroke}
        stroke="none"
        fontFamily="sans-serif"
      >
        M
      </text>
      <text
        x={0}
        y={10}
        textAnchor="middle"
        fontSize={7.5}
        fill={stroke}
        stroke="none"
        fontFamily="monospace"
      >
        1~
      </text>
    </g>
  ),
};
