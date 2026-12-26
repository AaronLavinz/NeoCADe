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
  const activePreset =
    timer.kind === 'ton_tof' && !timer.energized && timer.armed
      ? Math.max(1, timer.offPresetMs ?? timer.presetMs)
      : Math.max(1, timer.presetMs);
  const ratio = Math.max(0, Math.min(1, timer.elapsedMs / activePreset));
  const remainingSec = Math.max(0, (activePreset - timer.elapsedMs) / 1000);
  const showBar =
    (timer.kind === 'ton' && (timer.energized || timer.timedActive)) ||
    (timer.kind === 'tof' && (timer.armed || timer.energized)) ||
    (timer.kind === 'ton_tof' && (timer.energized || timer.armed || timer.timedActive)) ||
    (timer.kind === 'pulse_gen' && timer.energized);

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
      <rect x={-15} y={10.5} width={30} height={3.5} rx={1.5} fill="#E2E8F0" />
      <rect
        x={-15}
        y={10.5}
        width={30 * ratio}
        height={3.5}
        rx={1.5}
        fill={barFill}
      />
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
        {(timer.kind === 'ton' || timer.kind === 'ton_tof') &&
        timer.energized &&
        timer.timedActive
          ? 'ON'
          : `${remainingSec.toFixed(1)}s`}
      </text>
    </g>
  );
}

function renderPilotBody(
  stroke: string,
  colorKey: string,
  lit: boolean,
  isFlasher: boolean
): ReactNode {
  const tint = LAMP_COLORS[colorKey] ?? '#22C55E';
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
      {isFlasher && (
        <path
          d="M 8 -13 L 10 -13 L 10 -17 L 14 -17 L 14 -13 L 16 -13"
          strokeWidth={1.1}
        />
      )}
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

  coil_latching: ({ stroke = STROKE, sim, trackColor }) => {
    const latched = sim?.closed === true;
    const active = sim?.energized === true;
    const c = latched
      ? (trackColor?.stroke ?? '#15803D')
      : active
        ? '#2563EB'
        : stroke;
    const fill = latched
      ? (trackColor?.softBg ?? '#BBF7D0')
      : active
        ? '#DBEAFE'
        : '#ffffff';
    return (
      <g stroke={c} strokeWidth={1.5} fill="none">
        <line x1={-10} y1={-20} x2={-10} y2={-9} />
        <line x1={10} y1={-20} x2={10} y2={-9} />
        <line x1={0} y1={9} x2={0} y2={20} />
        <rect x={-15} y={-9} width={30} height={18} fill={fill} />
        <line x1={0} y1={-9} x2={0} y2={9} strokeWidth={1.1} />
        <text x={-7.5} y={3} textAnchor="middle" fontSize={6.5} fontWeight={700} fill={c} stroke="none" fontFamily="monospace">
          S
        </text>
        <text x={7.5} y={3} textAnchor="middle" fontSize={6.5} fontWeight={700} fill={c} stroke="none" fontFamily="monospace">
          R
        </text>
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
        <path d="M -8 4 L -3 4 L -3 -4 L 3 -4 L 3 4 L 8 4" strokeWidth={1.3} />
        {latched && (
          <circle cx={10} cy={-5} r={2} fill="#16A34A" stroke="none" />
        )}
      </g>
    );
  },

  coil_solenoid: ({ stroke = STROKE, sim, trackColor }) => {
    const active = sim?.energized === true;
    const c = active ? (trackColor?.stroke ?? '#15803D') : stroke;
    const fill = active ? (trackColor?.softBg ?? '#BBF7D0') : '#ffffff';
    return (
      <g stroke={c} strokeWidth={1.5} fill="none">
        <line x1={0} y1={-20} x2={0} y2={-9} />
        <line x1={0} y1={9} x2={0} y2={20} />
        <rect x={-12} y={-9} width={24} height={18} fill={fill} />
        {/* Solenoid valve symbol on right */}
        <line x1={12} y1={0} x2={16} y2={0} strokeWidth={1.2} />
        <polygon points="16,-6 16,6 21,0" fill={fill} strokeWidth={1.2} />
        <polygon points="26,-6 26,6 21,0" fill={fill} strokeWidth={1.2} />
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
        <rect x={-15} y={-9} width={30} height={18} fill={activeFill} />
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
    const activeStroke =
      timed || active
        ? (trackColor?.stroke ?? (timed ? '#15803D' : stroke))
        : stroke;
    const activeFill = active
      ? (trackColor?.softBg ?? '#BBF7D0')
      : timed
        ? (trackColor?.softBg ?? '#FEF3C7')
        : '#ffffff';
    return (
      <g stroke={activeStroke} strokeWidth={1.5} fill="none">
        <line x1={0} y1={-20} x2={0} y2={-9} />
        <line x1={0} y1={9} x2={0} y2={20} />
        <rect x={-15} y={-9} width={30} height={18} fill={activeFill} />
        <rect x={-15} y={-9} width={8} height={18} fill={stroke} />
        {sim?.timer && renderTimerOverlay(sim.timer, trackColor)}
      </g>
    );
  },

  coil_ton_tof: ({ stroke = STROKE, sim, trackColor }) => {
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
        ? '#DBEAFE'
        : '#ffffff';
    return (
      <g stroke={activeStroke} strokeWidth={1.5} fill="none">
        <line x1={0} y1={-20} x2={0} y2={-9} />
        <line x1={0} y1={9} x2={0} y2={20} />
        <rect x={-15} y={-9} width={30} height={18} fill={activeFill} />
        <line x1={-7} y1={-9} x2={-7} y2={9} />
        {/* Upper half X (TON), lower half solid (TOF) */}
        <line x1={-15} y1={-9} x2={-7} y2={0} strokeWidth={1.1} />
        <line x1={-7} y1={-9} x2={-15} y2={0} strokeWidth={1.1} />
        <rect x={-15} y={0} width={8} height={9} fill={stroke} />
        {sim?.timer && renderTimerOverlay(sim.timer, trackColor)}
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
        <path
          d="M -3 3 L -3 -3 L 2 -3 L 2 3 L 7 3 L 7 -3 L 12 -3"
          strokeWidth={1.2}
        />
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

  coil_pulse_generator: ({ stroke = STROKE, sim, trackColor }) => {
    const active = sim?.energized === true;
    const outputOn = sim?.timer?.timedActive === true;
    const activeStroke = outputOn
      ? (trackColor?.stroke ?? '#15803D')
      : active
        ? '#2563EB'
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
        <path d="M -9 4 L -4 4 L -4 -4 L 4 -4 L 4 4 L 9 4" strokeWidth={1.3} />
        {sim?.timer && renderTimerOverlay(sim.timer, trackColor)}
      </g>
    );
  },

  coil_time_switch: ({ stroke = STROKE, sim, trackColor }) => {
    const outputOn = sim?.timer?.timedActive === true || sim?.closed === true;
    const active = sim?.energized === true;
    const c = outputOn
      ? (trackColor?.stroke ?? '#15803D')
      : active
        ? '#2563EB'
        : stroke;
    const fill = outputOn
      ? (trackColor?.softBg ?? '#BBF7D0')
      : active
        ? '#DBEAFE'
        : '#ffffff';
    return (
      <g stroke={c} strokeWidth={1.5} fill="none">
        <line x1={0} y1={-20} x2={0} y2={-9} />
        <line x1={0} y1={9} x2={0} y2={20} />
        <rect x={-15} y={-9} width={30} height={18} fill={fill} />
        <circle cx={0} cy={0} r={6} strokeWidth={1.2} />
        <polyline points="0,-4 0,0 3,2" strokeWidth={1.2} />
      </g>
    );
  },

  coil_pulse_counter: ({ stroke = STROKE, props, sim, trackColor }) => {
    const done = sim?.closed === true;
    const active = sim?.energized === true;
    const c = done
      ? (trackColor?.stroke ?? '#15803D')
      : active
        ? '#2563EB'
        : stroke;
    const fill = done
      ? (trackColor?.softBg ?? '#BBF7D0')
      : active
        ? '#DBEAFE'
        : '#ffffff';
    const count = sim?.counterValue ?? 0;
    const rawPreset = props?.['countPreset'];
    const preset =
      sim?.counterPreset ??
      (typeof rawPreset === 'number' && rawPreset >= 1 ? Math.round(rawPreset) : 3);
    return (
      <g stroke={c} strokeWidth={1.5} fill="none">
        <line x1={0} y1={-20} x2={0} y2={-9} />
        <line x1={20} y1={-20} x2={20} y2={-9} />
        <line x1={40} y1={-20} x2={40} y2={-9} />
        <line x1={60} y1={-20} x2={60} y2={-9} />
        <line x1={0} y1={9} x2={0} y2={20} />
        <rect x={-12} y={-9} width={80} height={18} fill={fill} />
        <line x1={8} y1={-9} x2={8} y2={9} strokeWidth={1.1} />
        <text x={-2} y={2.5} textAnchor="middle" fontSize={6.5} fontWeight={700} fill={c} stroke="none" fontFamily="monospace">
          #
        </text>
        <text x={38} y={2.5} textAnchor="middle" fontSize={6.5} fontWeight={700} fill={c} stroke="none" fontFamily="monospace">
          {sim ? `${count}/${preset}` : `0/${preset}`}
        </text>
      </g>
    );
  },

  pilot_lamp: ({ stroke = STROKE, props, sim }) => {
    const colorKey =
      typeof props?.['color'] === 'string' ? props['color'].toLowerCase() : 'green';
    return renderPilotBody(stroke, colorKey, sim?.energized === true, false);
  },

  pilot_lamp_flasher: ({ stroke = STROKE, props, sim, simTimeMs = 0 }) => {
    const colorKey =
      typeof props?.['color'] === 'string' ? props['color'].toLowerCase() : 'amber';
    const blinkOn = Math.floor(simTimeMs / 450) % 2 === 0;
    const lit = sim?.energized === true && blinkOn;
    return renderPilotBody(stroke, colorKey, lit, true);
  },

  bell: ({ stroke = STROKE, sim }) => {
    const active = sim?.energized === true;
    const c = active ? '#D97706' : stroke;
    return (
      <g stroke={c} strokeWidth={1.5} fill="none">
        <line x1={0} y1={-20} x2={0} y2={-8} />
        <line x1={0} y1={8} x2={0} y2={20} />
        <line x1={-4} y1={-8} x2={-4} y2={8} />
        <path
          d="M -4 -9 A 9 9 0 0 1 -4 9 Z"
          fill={active ? '#FEF08A' : '#ffffff'}
        />
        {active && <circle cx={8} cy={0} r={2} fill="#DC2626" stroke="none" />}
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

  siren: ({ stroke = STROKE, sim }) => {
    const active = sim?.energized === true;
    const c = active ? '#DC2626' : stroke;
    return (
      <g stroke={c} strokeWidth={1.5} fill="none">
        <line x1={0} y1={-20} x2={0} y2={-7} />
        <line x1={0} y1={7} x2={0} y2={20} />
        <polygon
          points="-4,-8 10,0 -4,8"
          fill={active ? '#FEE2E2' : '#ffffff'}
        />
        {active && <path d="M 13 -6 Q 18 0 13 6" stroke="#DC2626" strokeWidth={1.5} />}
      </g>
    );
  },

  horn: ({ stroke = STROKE, sim }) => {
    const active = sim?.energized === true;
    const c = active ? '#D97706' : stroke;
    return (
      <g stroke={c} strokeWidth={1.5} fill="none">
        <line x1={0} y1={-20} x2={0} y2={-6} />
        <line x1={0} y1={6} x2={0} y2={20} />
        <rect x={-5} y={-6} width={10} height={12} fill={active ? '#FEF08A' : '#ffffff'} />
        <polygon
          points="5,-3 14,-8 14,8 5,3"
          fill={active ? '#FEF08A' : '#ffffff'}
        />
        {active && <path d="M 17 -6 Q 21 0 17 6" stroke="#DC2626" strokeWidth={1.4} />}
      </g>
    );
  },
};
