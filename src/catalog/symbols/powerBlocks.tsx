import type { SymbolRenderer } from './power';

const STROKE = '#111827';

export const POWER_BLOCK_SYMBOLS: Readonly<Record<string, SymbolRenderer>> = {
  resistor_3p: ({ stroke = STROKE }) => (
    <g stroke={stroke} strokeWidth={1.5} fill="none">
      {[-20, 0, 20].map((x) => (
        <g key={x}>
          <line x1={x} y1={-20} x2={x} y2={-10} />
          <line x1={x} y1={10} x2={x} y2={20} />
          <rect x={x - 5} y={-10} width={10} height={20} fill="#ffffff" />
        </g>
      ))}
    </g>
  ),

  soft_starter_3p: ({ stroke = STROKE, sim, trackColor }) => {
    const drive = sim?.drive;
    const running = drive !== undefined && drive.direction !== 'STOP';
    const activeStroke = running ? (trackColor?.stroke ?? '#15803D') : stroke;
    const rampPct = drive ? Math.round(drive.rampRatio * 100) : 0;

    return (
      <g stroke={activeStroke} strokeWidth={1.4} fill="none">
        {/* Power poles */}
        {[-20, 0, 20].map((x) => (
          <g key={x}>
            <line x1={x} y1={-30} x2={x} y2={-22} />
            <line x1={x} y1={22} x2={x} y2={30} />
          </g>
        ))}
        {/* Control pins A1/A2 */}
        <line x1={-40} y1={-10} x2={-28} y2={-10} />
        <line x1={-40} y1={10} x2={-28} y2={10} />
        {/* Main body */}
        <rect
          x={-28}
          y={-22}
          width={56}
          height={44}
          rx={2}
          fill={running ? (trackColor?.softBg ?? '#DCFCE7') : '#ffffff'}
        />
        {/* Ramp diagonal & thyristor icon */}
        <line x1={-28} y1={22} x2={28} y2={-22} strokeOpacity={0.28} strokeWidth={1} />
        <path d="M -18 8 L -6 8 L 8 -8 L 18 -8" strokeWidth={1.6} />
        <text
          x={0}
          y={17}
          textAnchor="middle"
          fontSize={6.5}
          fontWeight={700}
          fill={running ? '#15803D' : '#334155'}
          stroke="none"
          fontFamily="monospace"
        >
          {running ? `${rampPct}%` : 'S-START'}
        </text>
        {/* Ramp progress bar */}
        {sim && (
          <g stroke="none">
            <rect x={-22} y={-19} width={44} height={3} rx={1} fill="#E2E8F0" />
            <rect
              x={-22}
              y={-19}
              width={44 * (drive?.rampRatio ?? 0)}
              height={3}
              rx={1}
              fill={running ? '#16A34A' : '#94A3B8'}
            />
          </g>
        )}
      </g>
    );
  },

  vfd_3p: ({ stroke = STROKE, sim, trackColor }) => {
    const drive = sim?.drive;
    const running = drive !== undefined && drive.direction !== 'STOP';
    const isRev = drive?.direction === 'REV';
    const activeStroke = running
      ? (trackColor?.stroke ?? (isRev ? '#D97706' : '#15803D'))
      : stroke;
    const freqText = running ? `${drive.outputFreqHz.toFixed(1)}Hz` : 'VFD';

    return (
      <g stroke={activeStroke} strokeWidth={1.4} fill="none">
        {/* Power poles */}
        {[-20, 0, 20].map((x) => (
          <g key={x}>
            <line x1={x} y1={-30} x2={x} y2={-22} />
            <line x1={x} y1={22} x2={x} y2={30} />
          </g>
        ))}
        {/* Control pins FWD / REV / COM */}
        <line x1={-40} y1={-20} x2={-28} y2={-20} />
        <line x1={-40} y1={0} x2={-28} y2={0} />
        <line x1={-40} y1={20} x2={-28} y2={20} />
        {/* Main body */}
        <rect
          x={-28}
          y={-22}
          width={56}
          height={44}
          rx={2}
          fill={running ? (trackColor?.softBg ?? (isRev ? '#FEF3C7' : '#DCFCE7')) : '#ffffff'}
        />
        <line x1={-28} y1={22} x2={28} y2={-22} strokeOpacity={0.25} strokeWidth={1} />
        <text
          x={-11}
          y={-7}
          textAnchor="middle"
          fontSize={6.5}
          fill="#475569"
          stroke="none"
          fontFamily="monospace"
        >
          U/f
        </text>
        <text
          x={11}
          y={-7}
          textAnchor="middle"
          fontSize={6.5}
          fill={running ? activeStroke : '#475569'}
          stroke="none"
          fontFamily="monospace"
        >
          {running ? (isRev ? 'REV' : 'FWD') : '3~'}
        </text>
        {/* Display readout */}
        <rect x={-22} y={1} width={44} height={15} rx={2} fill="#0F172A" stroke="none" />
        <text
          x={0}
          y={11.5}
          textAnchor="middle"
          fontSize={7.5}
          fontWeight={700}
          fill={running ? (isRev ? '#FBBF24' : '#4ADE80') : '#94A3B8'}
          stroke="none"
          fontFamily="monospace"
        >
          {freqText}
        </text>
      </g>
    );
  },
};
