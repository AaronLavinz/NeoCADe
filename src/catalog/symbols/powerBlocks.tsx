import type { ReactNode } from 'react';
import type { PowerDriveRuntimeState } from '../../engine';
import type { SymbolRenderer, SymbolTrackColor } from './power';
import { renderChassisArc, renderPeLine } from './peHelpers';

const STROKE = '#111827';

function renderPowerStageBox(
  topXs: readonly number[],
  botXs: readonly number[],
  badge: string,
  subBadge: string,
  stroke: string,
  drive: PowerDriveRuntimeState | undefined,
  trackColor: SymbolTrackColor | undefined,
  peTopX?: number,
  peBotX?: number
): ReactNode {
  const running = drive !== undefined && drive.direction !== 'STOP';
  const isRev = drive?.direction === 'REV';
  const c = running ? (trackColor?.stroke ?? (isRev ? '#D97706' : '#15803D')) : stroke;
  const fill = running ? (trackColor?.softBg ?? (isRev ? '#FEF3C7' : '#DCFCE7')) : '#ffffff';
  const minX = Math.min(...topXs, ...botXs) - 8;
  const maxX = Math.max(...topXs, ...botXs) + 8;
  const width = Math.max(36, maxX - minX);
  const left = (minX + maxX) / 2 - width / 2;

  return (
    <g stroke={c} strokeWidth={1.4} fill="none">
      {topXs.map((x) =>
        x === peTopX ? (
          <g key={`t-${x}`}>
            {renderChassisArc(`M ${x - 4} -20.1 A 10 10 0 0 1 ${x + 4} -20.1`, c, 1.4)}
            {renderPeLine(x, -30, x, -21.7, 1.4)}
          </g>
        ) : (
          <line key={`t-${x}`} x1={x} y1={-30} x2={x} y2={-18} />
        )
      )}
      {botXs.map((x) =>
        x === peBotX ? (
          <g key={`b-${x}`}>
            {renderChassisArc(`M ${x - 4} 20.1 A 10 10 0 0 0 ${x + 4} 20.1`, c, 1.4)}
            {renderPeLine(x, 21.7, x, 30, 1.4)}
          </g>
        ) : (
          <line key={`b-${x}`} x1={x} y1={18} x2={x} y2={30} />
        )
      )}
      <rect x={left} y={-18} width={width} height={36} rx={2} fill={fill} />
      <text
        x={(minX + maxX) / 2}
        y={-2}
        textAnchor="middle"
        fontSize={7.5}
        fontWeight={700}
        fill={c}
        stroke="none"
        fontFamily="monospace"
      >
        {badge}
      </text>
      <text
        x={(minX + maxX) / 2}
        y={10}
        textAnchor="middle"
        fontSize={6.8}
        fontWeight={700}
        fill={running ? c : '#475569'}
        stroke="none"
        fontFamily="monospace"
      >
        {running ? (isRev ? 'REV' : 'FWD') : subBadge}
      </text>
    </g>
  );
}

function renderControlBlock(
  pinXs: readonly number[],
  title: string,
  redLabel: string,
  stroke: string,
  drive: PowerDriveRuntimeState | undefined,
  trackColor: SymbolTrackColor | undefined,
  botXs?: readonly number[]
): ReactNode {
  const running = drive !== undefined && drive.direction !== 'STOP';
  const isRev = drive?.direction === 'REV';
  const c = running ? (trackColor?.stroke ?? (isRev ? '#D97706' : '#15803D')) : stroke;
  const fill = running ? (trackColor?.softBg ?? (isRev ? '#FEF3C7' : '#DCFCE7')) : '#ffffff';
  const allXs = botXs ? [...pinXs, ...botXs] : [...pinXs];
  const minX = Math.min(...allXs) - 8;
  const maxX = Math.max(...allXs) + 8;
  const width = Math.max(botXs ? 72 : 52, maxX - minX);
  const centerX = (minX + maxX) / 2;
  const left = centerX - width / 2;

  return (
    <g stroke={c} strokeWidth={1.4} fill="none">
      {pinXs.map((x) => (
        <line key={`t-${x}`} x1={x} y1={-20} x2={x} y2={-11} />
      ))}
      {botXs?.map((x) => (
        <line key={`b-${x}`} x1={x} y1={11} x2={x} y2={20} />
      ))}
      <rect x={left} y={-11} width={width} height={22} rx={2} fill={fill} />
      <text
        x={centerX}
        y={-1}
        textAnchor="middle"
        fontSize={7}
        fontWeight={700}
        fill={c}
        stroke="none"
        fontFamily="monospace"
      >
        {title}
      </text>
      <text
        x={centerX}
        y={8}
        textAnchor="middle"
        fontSize={7}
        fontWeight={700}
        fill="#DC2626"
        stroke="none"
        fontFamily="monospace"
      >
        {running ? (isRev ? '◄ REV' : 'FWD ►') : redLabel}
      </text>
    </g>
  );
}

export const POWER_BLOCK_SYMBOLS: Readonly<Record<string, SymbolRenderer>> = {
  resistor_1p: ({ stroke = STROKE }) => (
    <g stroke={stroke} strokeWidth={1.5} fill="none">
      <line x1={0} y1={-20} x2={0} y2={-10} />
      <line x1={0} y1={10} x2={0} y2={20} />
      <rect x={-5} y={-10} width={10} height={20} fill="#ffffff" />
    </g>
  ),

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

  capacitor_bank_3p: ({ stroke = STROKE, sim }) => {
    const active = sim?.energized === true;
    const c = active ? '#15803D' : stroke;
    return (
      <g stroke={c} strokeWidth={1.5} fill="none">
        {[-20, 0, 20].map((x) => (
          <g key={x}>
            <line x1={x} y1={-20} x2={x} y2={-3} />
            <line x1={x - 6} y1={-3} x2={x + 6} y2={-3} strokeWidth={2} />
            <line x1={x - 6} y1={2} x2={x + 6} y2={2} strokeWidth={2} />
            <line x1={x} y1={2} x2={x} y2={12} />
          </g>
        ))}
        <line x1={-20} y1={12} x2={20} y2={12} />
      </g>
    );
  },

  autotransformer_3p: ({ stroke = STROKE }) => (
    <g stroke={stroke} strokeWidth={1.5} fill="none">
      {[-20, 0, 20].map((x) => (
        <g key={x}>
          <line x1={x} y1={-20} x2={x} y2={-11} />
          <line x1={x} y1={11} x2={x} y2={20} />
          <circle cx={x} cy={-5} r={6} fill="#ffffff" />
          <circle cx={x} cy={5} r={6} fill="#ffffff" />
        </g>
      ))}
    </g>
  ),

  soft_starter_power_3p: ({ stroke = STROKE, sim, trackColor }) =>
    renderPowerStageBox([-20, 0, 20, 40], [-20, 0, 20], 'ARRANC', '3~', stroke, sim?.drive, trackColor, 40),

  soft_starter_ctrl_1d: ({ stroke = STROKE, sim, trackColor }) =>
    renderControlBlock([-30, -10, 10], 'CONT', '►', stroke, sim?.drive, trackColor),

  soft_starter_ctrl_2d: ({ stroke = STROKE, sim, trackColor }) =>
    renderControlBlock([-40, -20, 0, 20], 'CONT', '◄►', stroke, sim?.drive, trackColor),

  vfd_power_1ph: ({ stroke = STROKE, sim, trackColor }) =>
    renderPowerStageBox([-10, 10, 30], [-20, 0, 20, 40], 'VFD 1F', '1~→3~', stroke, sim?.drive, trackColor, 30, 40),

  vfd_power_3ph: ({ stroke = STROKE, sim, trackColor }) =>
    renderPowerStageBox([-20, 0, 20, 40], [-20, 0, 20, 40], 'VFD 3F', '3~→3~', stroke, sim?.drive, trackColor, 40, 40),

  vfd_ctrl_ac: ({ stroke = STROKE, sim, trackColor }) =>
    renderControlBlock([-60, -40, -20, 0, 20, 40, 60], 'CONT', '~ AC', stroke, sim?.drive, trackColor),

  dc_drive_1ph_2w: ({ stroke = STROKE, sim, trackColor }) =>
    renderPowerStageBox([-10, 10, 30], [-10, 10], 'VAR CC', '1~→=', stroke, sim?.drive, trackColor, 30),

  dc_drive_1ph_4w: ({ stroke = STROKE, sim, trackColor }) =>
    renderPowerStageBox([-10, 10, 30], [-30, -10, 10, 30], 'VAR CC', '1~→M+F', stroke, sim?.drive, trackColor, 30),

  dc_drive_3ph_2w: ({ stroke = STROKE, sim, trackColor }) =>
    renderPowerStageBox([-20, 0, 20, 40], [-10, 10], 'VAR CC', '3~→=', stroke, sim?.drive, trackColor, 40),

  dc_drive_3ph_4w: ({ stroke = STROKE, sim, trackColor }) =>
    renderPowerStageBox([-20, 0, 20, 40], [-30, -10, 10, 30], 'VAR CC', '3~→M+F', stroke, sim?.drive, trackColor, 40),

  dc_drive_ctrl: ({ stroke = STROKE, sim, trackColor }) =>
    renderControlBlock([-60, -40, -20, 0, 20, 40, 60], 'CONT', '= CC', stroke, sim?.drive, trackColor),

  stepper_driver_basic: ({ stroke = STROKE, sim, trackColor }) =>
    renderControlBlock([-20, 0, 20, 40], 'CONT PAP', '⎍⎍', stroke, sim?.drive, trackColor, [-30, -10, 10, 30]),

  stepper_driver_2clk: ({ stroke = STROKE, sim, trackColor }) =>
    renderControlBlock([-20, 0, 20, 40], 'PAP 2CLK', '⎍⎍', stroke, sim?.drive, trackColor, [-30, -10, 10, 30]),

  stepper_driver_clk_dir: ({ stroke = STROKE, sim, trackColor }) =>
    renderControlBlock([-20, 0, 20], 'CLK/DIR', '⎍⎍', stroke, sim?.drive, trackColor, [-30, -10, 10, 30]),

  soft_starter_3p: ({ stroke = STROKE, sim, trackColor }) => {
    const drive = sim?.drive;
    const running = drive !== undefined && drive.direction !== 'STOP';
    const activeStroke = running ? (trackColor?.stroke ?? '#15803D') : stroke;
    const rampPct = drive ? Math.round(drive.rampRatio * 100) : 0;

    return (
      <g stroke={activeStroke} strokeWidth={1.4} fill="none">
        {[-20, 0, 20].map((x) => (
          <g key={x}>
            <line x1={x} y1={-30} x2={x} y2={-22} />
            <line x1={x} y1={22} x2={x} y2={30} />
          </g>
        ))}
        <line x1={-40} y1={-10} x2={-28} y2={-10} />
        <line x1={-40} y1={10} x2={-28} y2={10} />
        <rect
          x={-28}
          y={-22}
          width={56}
          height={44}
          rx={2}
          fill={running ? (trackColor?.softBg ?? '#DCFCE7') : '#ffffff'}
        />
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
        {[-20, 0, 20].map((x) => (
          <g key={x}>
            <line x1={x} y1={-30} x2={x} y2={-22} />
            <line x1={x} y1={22} x2={x} y2={30} />
          </g>
        ))}
        <line x1={-40} y1={-20} x2={-28} y2={-20} />
        <line x1={-40} y1={0} x2={-28} y2={0} />
        <line x1={-40} y1={20} x2={-28} y2={20} />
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
