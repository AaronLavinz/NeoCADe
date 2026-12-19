import type { ReactNode } from 'react';
import type { MotorEvaluation } from '../../engine';
import type { SymbolRenderer } from './power';

const STROKE = '#111827';
const PE_COLOR = '#15803D';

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
    // Star mode runs visually slightly slower than Delta / Direct
    const degPerMs = motor.mode === 'STAR' ? 0.18 : 0.32;
    const angle = ((simTimeMs * degPerMs * dir) % 360 + 360) % 360;
    const modeTag =
      motor.mode === 'STAR' ? 'Y' : motor.mode === 'DELTA' ? 'Δ' : null;
    return {
      fill: motor.mode === 'STAR' ? '#E0F2FE' : '#DCFCE7',
      ringStroke: motor.mode === 'STAR' ? '#0284C7' : '#15803D',
      rotorAngle: angle,
      direction: motor.state === 'RUNNING_CW' ? 'CW' : 'CCW',
      modeTag,
      badgeText: null,
      badgeBg: motor.mode === 'STAR' ? '#0284C7' : '#15803D',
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

  // WIRING_FAULT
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
              fontSize={9}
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

export const MOTOR_SYMBOLS: Readonly<Record<string, SymbolRenderer>> = {
  motor_3ph_3t: ({ stroke = STROKE, sim, simTimeMs = 0 }) => {
    const vis = motorVisualStyle(sim?.motor, simTimeMs);
    return (
      <g stroke={stroke} strokeWidth={1.5} fill="none">
        {/* Top phase leads U1(-20,-30), V1(0,-30), W1(20,-30) */}
        <line x1={-20} y1={-30} x2={-12} y2={-14} />
        <line x1={0} y1={-30} x2={0} y2={-18} />
        <line x1={20} y1={-30} x2={12} y2={-14} />
        {/* PE lead (40,-30) */}
        <polyline points="40,-30 40,-4 18,-4" stroke={PE_COLOR} strokeDasharray="3 2" />
        <circle cx={0} cy={0} r={18} fill={vis.fill} stroke={vis.ringStroke} strokeWidth={1.8} />
        {renderRotorAndBadge(sim?.motor, simTimeMs, 21)}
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
    );
  },

  motor_3ph_6t: ({ stroke = STROKE, sim, simTimeMs = 0 }) => {
    const vis = motorVisualStyle(sim?.motor, simTimeMs);
    return (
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
        <circle cx={0} cy={0} r={18} fill={vis.fill} stroke={vis.ringStroke} strokeWidth={1.8} />
        {renderRotorAndBadge(sim?.motor, simTimeMs, -32)}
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
    );
  },

  motor_1ph: ({ stroke = STROKE, sim, simTimeMs = 0 }) => {
    const vis = motorVisualStyle(sim?.motor, simTimeMs);
    return (
      <g stroke={stroke} strokeWidth={1.5} fill="none">
        {/* Top leads U1(-10,-30), U2(10,-30), PE(30,-30) */}
        <line x1={-10} y1={-30} x2={-8} y2={-16} />
        <line x1={10} y1={-30} x2={8} y2={-16} />
        <polyline points="30,-30 30,-4 18,-4" stroke={PE_COLOR} strokeDasharray="3 2" />
        <circle cx={0} cy={0} r={18} fill={vis.fill} stroke={vis.ringStroke} strokeWidth={1.8} />
        {renderRotorAndBadge(sim?.motor, simTimeMs, 21)}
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
    );
  },
};
