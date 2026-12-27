import type { ReactNode } from 'react';
import type { MotorEvaluation } from '../../engine';
import type { SymbolRenderer } from './power';
import { renderChassisArc, renderPeLine, renderPePolyline } from './peHelpers';

const STROKE = '#111827';

function renderAcMotorPe(peX: number, arcStroke: string): ReactNode {
  return (
    <>
      {renderChassisArc('M 20.2 -5.8 A 21 21 0 0 1 20.2 5.8', arcStroke, 1.5)}
      {renderPePolyline(`${peX},-30 ${peX},0 21.8,0`, 1.5)}
    </>
  );
}

function renderDcMotorPe(arcStroke: string): ReactNode {
  return (
    <>
      {renderChassisArc('M -4.9 15.2 A 16 16 0 0 0 4.9 15.2', arcStroke, 1.5)}
      {renderPeLine(0, 16.8, 0, 20, 1.5)}
    </>
  );
}

function motorVisualStyle(motor: MotorEvaluation | undefined, simTimeMs: number): {
  readonly fill: string;
  readonly ringStroke: string;
  readonly rotorAngle: number | null;
  readonly direction: 'CW' | 'CCW' | null;
  readonly modeTag: string | null;
  readonly badgeText: string | null;
  readonly badgeBg: string;
} {
  if (!motor || motor.state === 'STOPPED') {
    return {
      fill: '#ffffff',
      ringStroke: STROKE,
      rotorAngle: null,
      direction: null,
      modeTag: null,
      badgeText: null,
      badgeBg: '#64748B',
    };
  }

  if (motor.state === 'RUNNING_CW' || motor.state === 'RUNNING_CCW') {
    const dir = motor.state === 'RUNNING_CW' ? 1 : -1;
    const degPerMs =
      motor.mode === 'STAR'
        ? 0.1
        : motor.mode === 'DELTA'
          ? 0.48
          : motor.mode === 'SPEED_1'
            ? 0.18
            : motor.mode === 'SPEED_2'
              ? 0.44
              : 0.32;
    const angle = ((simTimeMs * degPerMs * dir) % 360 + 360) % 360;
    const modeTag =
      motor.mode === 'SPEED_1'
        ? 'V1'
        : motor.mode === 'SPEED_2'
          ? 'V2'
          : null;
    const isSlow = motor.mode === 'SPEED_1';
    return {
      fill: isSlow ? '#E0F2FE' : '#DCFCE7',
      ringStroke: isSlow ? '#0284C7' : '#15803D',
      rotorAngle: angle,
      direction: motor.state === 'RUNNING_CW' ? 'CW' : 'CCW',
      modeTag,
      badgeText: null,
      badgeBg: isSlow ? '#0284C7' : '#15803D',
    };
  }

  if (motor.state === 'PHASE_FAULT') {
    return {
      fill: '#FEF3C7',
      ringStroke: '#D97706',
      rotorAngle: null,
      direction: null,
      modeTag: null,
      badgeText: '⚠ FASE',
      badgeBg: '#D97706',
    };
  }

  return {
    fill: '#FEE2E2',
    ringStroke: '#DC2626',
    rotorAngle: null,
    direction: null,
    modeTag: null,
    badgeText: '⚠ ERR',
    badgeBg: '#DC2626',
  };
}

function renderRotorAndBadge(
  motor: MotorEvaluation | undefined,
  simTimeMs: number,
  badgeY: number
): ReactNode {
  const vis = motorVisualStyle(motor, simTimeMs);
  const isTop = badgeY < 0;
  const arrowTransform = [
    vis.direction === 'CCW' ? 'scale(-1, 1)' : '',
    isTop ? 'rotate(180)' : '',
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <>
      {vis.rotorAngle !== null && (
        <g transform={`rotate(${vis.rotorAngle})`} stroke={vis.ringStroke} strokeWidth={1.3} opacity={0.45}>
          <line x1={0} y1={-15} x2={0} y2={-9} />
          <line x1={0} y1={9} x2={0} y2={15} />
          <line x1={-15} y1={0} x2={-9} y2={0} />
          <line x1={9} y1={0} x2={15} y2={0} />
        </g>
      )}
      {vis.direction && (
        <g stroke="none">
          <g transform={arrowTransform || undefined}>
            <path
              d="M 17.6 14.8 A 23 23 0 0 1 -17.6 14.8"
              fill="none"
              stroke={vis.ringStroke}
              strokeWidth={2}
              strokeLinecap="round"
            />
            <polygon
              points="-19.9,12.1 -14.1,15.1 -17.9,18.3"
              fill={vis.ringStroke}
            />
          </g>
          {vis.modeTag && (
            <text
              x={24}
              y={isTop ? -19 : 23}
              textAnchor="middle"
              fontSize={8.5}
              fontWeight={700}
              fill={vis.ringStroke}
              fontFamily="monospace"
            >
              {vis.modeTag}
            </text>
          )}
        </g>
      )}
      {vis.badgeText && (
        <g stroke="none">
          <rect x={-18} y={badgeY} width={36} height={11} rx={3} fill={vis.badgeBg} />
          <text
            x={0}
            y={badgeY + 8}
            textAnchor="middle"
            fontSize={7}
            fontWeight={700}
            fill="#FFFFFF"
            fontFamily="monospace"
          >
            {vis.badgeText}
          </text>
        </g>
      )}
    </>
  );
}

function render6TerminalMotor(
  stroke: string,
  motor: MotorEvaluation | undefined,
  simTimeMs: number,
  subLabel: string,
  cornerMark?: string,
  woundRotor: boolean = false
): ReactNode {
  const vis = motorVisualStyle(motor, simTimeMs);
  const isRunning = motor?.state === 'RUNNING_CW' || motor?.state === 'RUNNING_CCW';
  const activeStarDeltaLabel =
    isRunning && motor?.mode === 'STAR'
      ? 'Y'
      : isRunning && motor?.mode === 'DELTA'
        ? 'Δ'
        : null;
  const displayedSubLabel = activeStarDeltaLabel ?? subLabel;
  return (
    <g stroke={stroke} strokeWidth={1.5} fill="none">
      <line x1={-20} y1={-30} x2={-12} y2={-14} />
      <line x1={0} y1={-30} x2={0} y2={-18} />
      <line x1={20} y1={-30} x2={12} y2={-14} />
      <line x1={-20} y1={30} x2={-12} y2={14} />
      <line x1={0} y1={30} x2={0} y2={18} />
      <line x1={20} y1={30} x2={12} y2={14} />
      {renderAcMotorPe(40, vis.ringStroke)}
      <circle cx={0} cy={0} r={18} fill={vis.fill} stroke={vis.ringStroke} strokeWidth={1.8} />
      {woundRotor && <circle cx={0} cy={0} r={13.5} stroke={vis.ringStroke} strokeWidth={1.1} />}
      {renderRotorAndBadge(motor, simTimeMs, -32)}
      {cornerMark && (
        <text
          x={-23}
          y={-18}
          textAnchor="middle"
          fontSize={8}
          fontWeight={700}
          fill="#DC2626"
          stroke="none"
          fontFamily="monospace"
        >
          {cornerMark}
        </text>
      )}
      <text
        x={0}
        y={-1}
        textAnchor="middle"
        fontSize={11.5}
        fontWeight={700}
        fill={stroke}
        stroke="none"
        fontFamily="sans-serif"
      >
        M
      </text>
      <text
        x={0}
        y={activeStarDeltaLabel ? 11 : 9.5}
        textAnchor="middle"
        fontSize={activeStarDeltaLabel ? 10 : 6.8}
        fontWeight={activeStarDeltaLabel ? 700 : undefined}
        fill={activeStarDeltaLabel ? vis.ringStroke : stroke}
        stroke="none"
        fontFamily="monospace"
      >
        {displayedSubLabel}
      </text>
    </g>
  );
}

export const MOTOR_SYMBOLS: Readonly<Record<string, SymbolRenderer>> = {
  motor_3ph_3t: ({ stroke = STROKE, sim, simTimeMs = 0 }) => {
    const vis = motorVisualStyle(sim?.motor, simTimeMs);
    return (
      <g stroke={stroke} strokeWidth={1.5} fill="none">
        <line x1={-20} y1={-30} x2={-12} y2={-14} />
        <line x1={0} y1={-30} x2={0} y2={-18} />
        <line x1={20} y1={-30} x2={12} y2={-14} />
        {renderAcMotorPe(40, vis.ringStroke)}
        <circle cx={0} cy={0} r={18} fill={vis.fill} stroke={vis.ringStroke} strokeWidth={1.8} />
        {renderRotorAndBadge(sim?.motor, simTimeMs, 21)}
        <text x={0} y={-1} textAnchor="middle" fontSize={12} fontWeight={700} fill={stroke} stroke="none" fontFamily="sans-serif">
          M
        </text>
        <text x={0} y={10} textAnchor="middle" fontSize={7.5} fill={stroke} stroke="none" fontFamily="monospace">
          3~
        </text>
      </g>
    );
  },

  motor_3ph_6t: ({ stroke = STROKE, sim, simTimeMs = 0 }) =>
    render6TerminalMotor(stroke, sim?.motor, simTimeMs, '3~ Y/Δ'),

  motor_1ph: ({ stroke = STROKE, sim, simTimeMs = 0 }) => {
    const vis = motorVisualStyle(sim?.motor, simTimeMs);
    return (
      <g stroke={stroke} strokeWidth={1.5} fill="none">
        <line x1={-10} y1={-30} x2={-8} y2={-16} />
        <line x1={10} y1={-30} x2={8} y2={-16} />
        {renderAcMotorPe(30, vis.ringStroke)}
        <circle cx={0} cy={0} r={18} fill={vis.fill} stroke={vis.ringStroke} strokeWidth={1.8} />
        {renderRotorAndBadge(sim?.motor, simTimeMs, 21)}
        <text x={0} y={-1} textAnchor="middle" fontSize={12} fontWeight={700} fill={stroke} stroke="none" fontFamily="sans-serif">
          M
        </text>
        <text x={0} y={10} textAnchor="middle" fontSize={7.5} fill={stroke} stroke="none" fontFamily="monospace">
          1~
        </text>
      </g>
    );
  },

  motor_1ph_cap: ({ stroke = STROKE, sim, simTimeMs = 0 }) => {
    const vis = motorVisualStyle(sim?.motor, simTimeMs);
    return (
      <g stroke={stroke} strokeWidth={1.5} fill="none">
        <line x1={-10} y1={-30} x2={-8} y2={-16} />
        <line x1={10} y1={-30} x2={8} y2={-16} />
        <line x1={-10} y1={30} x2={-10} y2={23} />
        <line x1={-14} y1={23} x2={-6} y2={23} strokeWidth={1.6} />
        <line x1={-14} y1={20} x2={-6} y2={20} strokeWidth={1.6} />
        <line x1={-10} y1={20} x2={-8} y2={16} />
        <line x1={10} y1={30} x2={8} y2={16} />
        {renderAcMotorPe(30, vis.ringStroke)}
        <circle cx={0} cy={0} r={18} fill={vis.fill} stroke={vis.ringStroke} strokeWidth={1.8} />
        {renderRotorAndBadge(sim?.motor, simTimeMs, -32)}
        <text x={0} y={-1} textAnchor="middle" fontSize={11.5} fontWeight={700} fill={stroke} stroke="none" fontFamily="sans-serif">
          M
        </text>
        <text x={0} y={10} textAnchor="middle" fontSize={7} fill={stroke} stroke="none" fontFamily="monospace">
          1~ C
        </text>
      </g>
    );
  },

  motor_3ph_steinmetz: ({ stroke = STROKE, sim, simTimeMs = 0 }) => {
    const vis = motorVisualStyle(sim?.motor, simTimeMs);
    return (
      <g stroke={stroke} strokeWidth={1.5} fill="none">
        <line x1={-20} y1={-30} x2={-12} y2={-14} />
        <line x1={0} y1={-30} x2={0} y2={-18} />
        <line x1={20} y1={-30} x2={12} y2={-14} />
        {/* Steinmetz capacitor bridge icon between V1 and W1 */}
        <line x1={3} y1={-23} x2={9} y2={-23} strokeWidth={1.2} />
        <line x1={9} y1={-26} x2={9} y2={-20} strokeWidth={1.5} />
        <line x1={12} y1={-26} x2={12} y2={-20} strokeWidth={1.5} />
        <line x1={12} y1={-23} x2={17} y2={-23} strokeWidth={1.2} />
        {renderAcMotorPe(40, vis.ringStroke)}
        <circle cx={0} cy={0} r={18} fill={vis.fill} stroke={vis.ringStroke} strokeWidth={1.8} />
        {renderRotorAndBadge(sim?.motor, simTimeMs, 21)}
        <text x={0} y={-1} textAnchor="middle" fontSize={11.5} fontWeight={700} fill={stroke} stroke="none" fontFamily="sans-serif">
          M
        </text>
        <text x={0} y={10} textAnchor="middle" fontSize={6.8} fill={stroke} stroke="none" fontFamily="monospace">
          3~1F
        </text>
      </g>
    );
  },

  motor_3ph_dahlander: ({ stroke = STROKE, sim, simTimeMs = 0 }) =>
    render6TerminalMotor(stroke, sim?.motor, simTimeMs, '3~ Δ/YY', 'D'),

  motor_3ph_2speed: ({ stroke = STROKE, sim, simTimeMs = 0 }) =>
    render6TerminalMotor(stroke, sim?.motor, simTimeMs, '3~ 2V', 'II'),

  motor_3ph_wound_rotor: ({ stroke = STROKE, sim, simTimeMs = 0 }) =>
    render6TerminalMotor(stroke, sim?.motor, simTimeMs, '3~ ROT', undefined, true),

  motor_dc_pm: ({ stroke = STROKE, sim, simTimeMs = 0 }) => {
    const vis = motorVisualStyle(sim?.motor, simTimeMs);
    return (
      <g stroke={stroke} strokeWidth={1.5} fill="none">
        <line x1={-20} y1={0} x2={-16} y2={0} />
        <line x1={16} y1={0} x2={20} y2={0} />
        {renderDcMotorPe(vis.ringStroke)}
        <rect x={-16} y={-3.5} width={3} height={7} fill={stroke} />
        <rect x={13} y={-3.5} width={3} height={7} fill={stroke} />
        <circle cx={0} cy={0} r={13.5} fill={vis.fill} stroke={vis.ringStroke} strokeWidth={1.7} />
        {renderRotorAndBadge(sim?.motor, simTimeMs, 17)}
        <text x={0} y={-0.5} textAnchor="middle" fontSize={10.5} fontWeight={700} fill={stroke} stroke="none" fontFamily="sans-serif">
          M
        </text>
        <text x={0} y={8.5} textAnchor="middle" fontSize={7.5} fill={stroke} stroke="none" fontFamily="monospace">
          =
        </text>
      </g>
    );
  },

  motor_dc_shunt: ({ stroke = STROKE, sim, simTimeMs = 0 }) => {
    const vis = motorVisualStyle(sim?.motor, simTimeMs);
    return (
      <g stroke={stroke} strokeWidth={1.5} fill="none">
        {/* Field winding F1(-20,-20) .. F2(20,-20) */}
        <line x1={-20} y1={-20} x2={-10} y2={-20} />
        <rect x={-10} y={-23} width={20} height={6} fill={stroke} />
        <line x1={10} y1={-20} x2={20} y2={-20} />
        {/* Armature brushes A1(-20,0) .. A2(20,0) */}
        <line x1={-20} y1={0} x2={-16} y2={0} />
        <line x1={16} y1={0} x2={20} y2={0} />
        {renderDcMotorPe(vis.ringStroke)}
        <rect x={-16} y={-3.5} width={3} height={7} fill={stroke} />
        <rect x={13} y={-3.5} width={3} height={7} fill={stroke} />
        <circle cx={0} cy={0} r={13.5} fill={vis.fill} stroke={vis.ringStroke} strokeWidth={1.7} />
        {renderRotorAndBadge(sim?.motor, simTimeMs, 17)}
        <text x={0} y={-0.5} textAnchor="middle" fontSize={10.5} fontWeight={700} fill={stroke} stroke="none" fontFamily="sans-serif">
          M
        </text>
        <text x={0} y={8.5} textAnchor="middle" fontSize={7.5} fill={stroke} stroke="none" fontFamily="monospace">
          =
        </text>
      </g>
    );
  },

  motor_stepper_unipolar: ({ stroke = STROKE, sim, simTimeMs = 0 }) => {
    const vis = motorVisualStyle(sim?.motor, simTimeMs);
    return (
      <g stroke={stroke} strokeWidth={1.5} fill="none">
        <line x1={0} y1={-30} x2={0} y2={-16} />
        <line x1={20} y1={-30} x2={10} y2={-13} />
        {[-30, -10, 10, 30].map((x) => (
          <line key={x} x1={x} y1={30} x2={x * 0.45} y2={14} />
        ))}
        <circle cx={0} cy={0} r={16} fill={vis.fill} stroke={vis.ringStroke} strokeWidth={1.8} />
        {renderRotorAndBadge(sim?.motor, simTimeMs, -29)}
        <text x={0} y={-1} textAnchor="middle" fontSize={10.5} fontWeight={700} fill={stroke} stroke="none" fontFamily="sans-serif">
          M
        </text>
        <text x={0} y={9} textAnchor="middle" fontSize={6.5} fill={stroke} stroke="none" fontFamily="monospace">
          STEP-U
        </text>
      </g>
    );
  },

  motor_stepper_bipolar: ({ stroke = STROKE, sim, simTimeMs = 0 }) => {
    const vis = motorVisualStyle(sim?.motor, simTimeMs);
    return (
      <g stroke={stroke} strokeWidth={1.5} fill="none">
        {[-30, -10, 10, 30].map((x) => (
          <line key={x} x1={x} y1={30} x2={x * 0.45} y2={14} />
        ))}
        <circle cx={0} cy={0} r={16} fill={vis.fill} stroke={vis.ringStroke} strokeWidth={1.8} />
        {renderRotorAndBadge(sim?.motor, simTimeMs, -28)}
        <text x={0} y={-1} textAnchor="middle" fontSize={10.5} fontWeight={700} fill={stroke} stroke="none" fontFamily="sans-serif">
          M
        </text>
        <text x={0} y={9} textAnchor="middle" fontSize={6.5} fill={stroke} stroke="none" fontFamily="monospace">
          STEP-B
        </text>
      </g>
    );
  },

  motor_brake: ({ stroke = STROKE, sim }) => {
    const released = sim?.energized === true;
    const c = released ? '#15803D' : stroke;
    const lift = released ? -2.5 : 0;
    return (
      <g stroke={c} strokeWidth={1.5} fill="none">
        <line x1={-20} y1={-20} x2={-10} y2={-6 + lift} />
        <line x1={0} y1={-20} x2={0} y2={-6 + lift} />
        {renderChassisArc(
          `M 15.6 ${-4.5 + lift} A 16 16 0 0 1 19.3 ${2.0 + lift}`,
          c,
          1.5
        )}
        {renderPePolyline(`20,-20 20,${-1.5 + lift} 18.7,${-1.5 + lift}`, 1.5)}
        <polygon
          points={`-12,${-6 + lift} 12,${-6 + lift} 18,${4 + lift} -18,${4 + lift}`}
          fill={released ? '#DCFCE7' : '#ffffff'}
        />
        <line x1={-20} y1={8} x2={20} y2={8} strokeDasharray="4 2" />
      </g>
    );
  },

  linear_actuator: ({ stroke = STROKE, sim }) => {
    const state = sim?.motor?.state ?? 'STOPPED';
    const ratio = sim?.linearPosition ?? 0;
    const carriageX = -14 + ratio * 28;
    const moving = state === 'RUNNING_CW' || state === 'RUNNING_CCW';
    const c = moving ? '#15803D' : stroke;
    return (
      <g stroke={c} strokeWidth={1.4} fill="none">
        <line x1={-10} y1={-20} x2={-10} y2={-6} />
        <line x1={10} y1={-20} x2={10} y2={-6} />
        {renderChassisArc('M 26.2 -3.5 A 12 12 0 0 1 26.2 5.5', c, 1.4)}
        {renderPePolyline('30,-20 30,1 27.8,1', 1.4)}
        {/* Guide rail */}
        <rect x={-24} y={-6} width={48} height={14} rx={2} fill="#F8FAFC" />
        <line x1={-20} y1={1} x2={20} y2={1} strokeWidth={1} strokeDasharray="2 2" />
        {/* Sliding carriage */}
        <rect
          x={carriageX - 6}
          y={-10}
          width={12}
          height={10}
          rx={1.5}
          fill={moving ? '#86EFAC' : '#E2E8F0'}
          stroke={c}
          strokeWidth={1.5}
        />
        {sim && (
          <text
            x={0}
            y={16}
            textAnchor="middle"
            fontSize={6.5}
            fontWeight={700}
            fill={c}
            stroke="none"
            fontFamily="monospace"
          >
            {`${Math.round(ratio * 100)}%`}
          </text>
        )}
      </g>
    );
  },
};
