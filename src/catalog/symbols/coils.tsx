import type { ReactNode } from 'react';
import type { TimerRuntimeState } from '../../engine';
import type { SymbolRenderer, SymbolTrackColor } from './power';

const STROKE = '#111827';

const LAMP_COLORS: Readonly<Record<string, string>> = {
  green: '#22C55E',
  red: '#EF4444',
  amber: '#F59E0B',
  yellow: '#EAB308',
  blue: '#3B82F6',
  white: '#F8FAFC',
};

function renderTimerOverlay(
  timer: TimerRuntimeState,
  trackColor?: SymbolTrackColor
): ReactNode {
  const preset = Math.max(1, timer.presetMs);
  const ratio = Math.max(0, Math.min(1, timer.elapsedMs / preset));
  const remainingSec = Math.max(0, (preset - timer.elapsedMs) / 1000);
  const showBar =
    (timer.kind === 'ton' && (timer.energized || timer.timedActive)) ||
    (timer.kind === 'tof' && (timer.armed || timer.energized));

  if (!showBar) {
    return null;
  }

  const barFill = timer.timedActive
    ? (trackColor?.stroke ?? '#16A34A')
    : (trackColor?.stroke ?? '#2563EB');
  const textFill = timer.timedActive
    ? (trackColor?.stroke ?? '#15803D')
    : (trackColor?.stroke ?? '#1D4ED8');

  return (
    <g stroke="none">
      {/* Progress bar right below the coil box */}
      <rect x={-15} y={10.5} width={30} height={3.5} rx={1.5} fill="#E2E8F0" />
      <rect
        x={-15}
        y={10.5}
        width={30 * ratio}
        height={3.5}
        rx={1.5}
        fill={barFill}
      />
      {/* Countdown readout to the right */}
      <text
        x={18}
        y={3}
        fontSize={7}
        fontWeight={700}
        fill={textFill}
        stroke="#FFFFFF"
        strokeWidth={2}
        paintOrder="stroke"
        fontFamily="monospace"
      >
        {timer.kind === 'ton' && timer.timedActive
          ? 'ON'
          : `${remainingSec.toFixed(1)}s`}
      </text>
    </g>
  );
}

export const COIL_SYMBOLS: Readonly<Record<string, SymbolRenderer>> = {
  coil_contactor: ({ stroke = STROKE, sim, trackColor }) => {
    const active = sim?.energized === true;
    const activeStroke = trackColor?.stroke ?? '#15803D';
    const activeFill = trackColor?.softBg ?? '#BBF7D0';
    return (
      <g stroke={active ? activeStroke : stroke} strokeWidth={1.5} fill="none">
        <line x1={0} y1={-20} x2={0} y2={-9} />
        <line x1={0} y1={9} x2={0} y2={20} />
        <rect
          x={-13}
          y={-9}
          width={26}
          height={18}
          fill={active ? activeFill : '#ffffff'}
        />
      </g>
    );
  },

  coil_ton: ({ stroke = STROKE, sim, trackColor }) => {
    const active = sim?.energized === true;
    const timed = sim?.timer?.timedActive === true;
    const activeStroke = timed
      ? (trackColor?.stroke ?? '#15803D')
      : active
        ? (trackColor?.stroke ?? '#2563EB')
        : stroke;
    const activeFill = timed
      ? (trackColor?.softBg ?? '#BBF7D0')
      : active
        ? (trackColor?.softBg ?? '#DBEAFE')
        : '#ffffff';
    return (
      <g stroke={activeStroke} strokeWidth={1.5} fill="none">
        <line x1={0} y1={-20} x2={0} y2={-9} />
        <line x1={0} y1={9} x2={0} y2={20} />
        <rect
          x={-15}
          y={-9}
          width={30}
          height={18}
          fill={activeFill}
        />
        {/* Left compartment with X (IEC on-delay) */}
        <line x1={-7} y1={-9} x2={-7} y2={9} />
        <line x1={-15} y1={-9} x2={-7} y2={9} strokeWidth={1.1} />
        <line x1={-7} y1={-9} x2={-15} y2={9} strokeWidth={1.1} />
        {sim?.timer && renderTimerOverlay(sim.timer, trackColor)}
      </g>
    );
  },

  coil_tof: ({ stroke = STROKE, sim, trackColor }) => {
    const active = sim?.energized === true;
    const timed = sim?.timer?.timedActive === true;
    const activeStroke = timed || active ? (trackColor?.stroke ?? (timed ? '#15803D' : stroke)) : stroke;
    const activeFill = active
      ? (trackColor?.softBg ?? '#BBF7D0')
      : timed
        ? (trackColor?.softBg ?? '#FEF3C7')
        : '#ffffff';
    return (
      <g stroke={activeStroke} strokeWidth={1.5} fill="none">
        <line x1={0} y1={-20} x2={0} y2={-9} />
        <line x1={0} y1={9} x2={0} y2={20} />
        <rect
          x={-15}
          y={-9}
          width={30}
          height={18}
          fill={activeFill}
        />
        {/* Left compartment solid black (IEC off-delay) */}
        <rect x={-15} y={-9} width={8} height={18} fill={stroke} />
        {sim?.timer && renderTimerOverlay(sim.timer, trackColor)}
      </g>
    );
  },

  pilot_lamp: ({ stroke = STROKE, props, sim }) => {
    const colorKey = typeof props?.['color'] === 'string' ? props['color'].toLowerCase() : 'green';
    const tint = LAMP_COLORS[colorKey] ?? '#22C55E';
    const lit = sim?.energized === true;
    return (
      <g stroke={stroke} strokeWidth={1.5} fill="none">
        <line x1={0} y1={-20} x2={0} y2={-10} />
        <line x1={0} y1={10} x2={0} y2={20} />
        {lit && (
          <circle cx={0} cy={0} r={14} fill={tint} fillOpacity={0.32} stroke="none" />
        )}
        <circle cx={0} cy={0} r={10} fill="#ffffff" />
        <circle
          cx={0}
          cy={0}
          r={8.8}
          fill={tint}
          fillOpacity={lit ? 0.92 : 0.18}
          stroke="none"
        />
        <line x1={-7} y1={-7} x2={7} y2={7} strokeWidth={1.3} />
        <line x1={7} y1={-7} x2={-7} y2={7} strokeWidth={1.3} />
      </g>
    );
  },

  buzzer: ({ stroke = STROKE, sim }) => {
    const active = sim?.energized === true;
    return (
      <g stroke={active ? '#D97706' : stroke} strokeWidth={1.5} fill="none">
        <line x1={0} y1={-20} x2={0} y2={-8} />
        <line x1={0} y1={8} x2={0} y2={20} />
        <path
          d="M -9 -8 A 9 9 0 0 1 9 -8 Z"
          fill={active ? '#FEF08A' : '#ffffff'}
        />
        <line x1={-9} y1={-8} x2={9} y2={-8} />
        <rect
          x={-6}
          y={-8}
          width={12}
          height={16}
          fill={active ? '#FEF08A' : '#ffffff'}
        />
        <path d="M 10 -4 Q 14 0 10 4" strokeWidth={active ? 1.8 : 1.2} />
        <path d="M 13 -7 Q 18 0 13 7" strokeWidth={active ? 1.8 : 1.1} />
        {active && <path d="M 16 -10 Q 22 0 16 10" stroke="#DC2626" strokeWidth={1.4} />}
      </g>
    );
  },
};
