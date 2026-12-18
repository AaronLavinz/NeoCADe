import type { SymbolRenderer } from './power';

const STROKE = '#111827';

export const ELECTRONIC_RELAY_SYMBOLS: Readonly<Record<string, SymbolRenderer>> = {
  phase_sequence_relay: ({ stroke = STROKE, sim, trackColor }) => {
    const phaseStatus = sim?.phaseStatus;
    const ok = phaseStatus === 'OK';
    const fault = phaseStatus === 'SEQUENCE_FAULT' || phaseStatus === 'PHASE_LOSS';
    const activeStroke = ok
      ? (trackColor?.stroke ?? '#15803D')
      : fault
        ? '#DC2626'
        : stroke;

    return (
      <g stroke={activeStroke} strokeWidth={1.4} fill="none">
        {/* Sense terminals L1/L2/L3 */}
        <line x1={-20} y1={-30} x2={-20} y2={-18} />
        <line x1={0} y1={-30} x2={0} y2={-18} />
        <line x1={20} y1={-30} x2={20} y2={-18} />
        {/* Output contact terminals 11 / 12 / 14 */}
        <line x1={0} y1={18} x2={0} y2={30} />
        <line x1={-20} y1={18} x2={-20} y2={30} />
        <line x1={20} y1={18} x2={20} y2={30} />
        {/* Body */}
        <rect
          x={-28}
          y={-18}
          width={56}
          height={36}
          rx={2}
          fill={ok ? '#DCFCE7' : fault ? '#FEE2E2' : '#ffffff'}
        />
        <text
          x={0}
          y={-3}
          textAnchor="middle"
          fontSize={7.5}
          fontWeight={700}
          fill={ok ? '#15803D' : fault ? '#B91C1C' : '#0F172A'}
          stroke="none"
          fontFamily="monospace"
        >
          L1-L2-L3
        </text>
        <text
          x={0}
          y={8}
          textAnchor="middle"
          fontSize={6.5}
          fontWeight={600}
          fill={ok ? '#15803D' : fault ? '#B91C1C' : '#475569'}
          stroke="none"
          fontFamily="monospace"
        >
          {ok ? 'OK' : phaseStatus === 'SEQUENCE_FAULT' ? 'SEQ!' : fault ? 'LOSS!' : 'SEQ'}
        </text>
        {/* Status LED */}
        <circle
          cx={21}
          cy={-12}
          r={2.5}
          fill={ok ? '#22C55E' : fault ? '#EF4444' : '#CBD5E1'}
          stroke="#475569"
          strokeWidth={0.6}
        />
      </g>
    );
  },

  coil_flasher: ({ stroke = STROKE, sim, trackColor }) => {
    const active = sim?.energized === true;
    const outputOn = sim?.timer?.timedActive === true;
    const activeStroke = outputOn
      ? (trackColor?.stroke ?? '#15803D')
      : active
        ? (trackColor?.stroke ?? '#2563EB')
        : stroke;
    const activeFill = outputOn
      ? (trackColor?.softBg ?? '#BBF7D0')
      : active
        ? '#DBEAFE'
        : '#ffffff';

    return (
      <g stroke={activeStroke} strokeWidth={1.5} fill="none">
        <line x1={0} y1={-20} x2={0} y2={-9} />
        <line x1={0} y1={9} x2={0} y2={20} />
        <rect x={-15} y={-9} width={30} height={18} fill={activeFill} />
        <line x1={-7} y1={-9} x2={-7} y2={9} />
        {/* Square wave inside coil box */}
        <path
          d="M -3 3 L -3 -3 L 2 -3 L 2 3 L 7 3 L 7 -3 L 12 -3"
          strokeWidth={1.2}
        />
        {/* Flasher dot in left compartment */}
        <circle
          cx={-11}
          cy={0}
          r={2}
          fill={outputOn ? '#22C55E' : active ? '#93C5FD' : '#CBD5E1'}
          stroke="none"
        />
      </g>
    );
  },

  impulse_relay: ({ stroke = STROKE, sim, trackColor }) => {
    const latched = sim?.closed === true;
    const energized = sim?.energized === true;
    const activeStroke = latched
      ? (trackColor?.stroke ?? '#15803D')
      : energized
        ? '#2563EB'
        : stroke;
    const activeFill = latched
      ? (trackColor?.softBg ?? '#BBF7D0')
      : energized
        ? '#DBEAFE'
        : '#ffffff';

    return (
      <g stroke={activeStroke} strokeWidth={1.5} fill="none">
        <line x1={0} y1={-20} x2={0} y2={-9} />
        <line x1={0} y1={9} x2={0} y2={20} />
        <rect x={-14} y={-9} width={28} height={18} fill={activeFill} />
        {/* Bistable step icon */}
        <path d="M -8 4 L -3 4 L -3 -4 L 3 -4 L 3 4 L 8 4" strokeWidth={1.3} />
        {latched && (
          <circle cx={10} cy={-5} r={2} fill="#16A34A" stroke="none" />
        )}
      </g>
    );
  },
};
