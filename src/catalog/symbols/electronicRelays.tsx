import type { ReactNode } from 'react';
import type { PhaseRelayStatus } from '../../engine';
import type { SymbolRenderer, SymbolTrackColor } from './power';

const STROKE = '#111827';

function renderPhaseMonitor(
  stroke: string,
  phaseStatus: PhaseRelayStatus | undefined,
  trackColor: SymbolTrackColor | undefined,
  modeLabel: 'F' | 'S',
  withNeutral: boolean
): ReactNode {
  const ok = phaseStatus === 'OK';
  const fault = phaseStatus === 'SEQUENCE_FAULT' || phaseStatus === 'PHASE_LOSS';
  const activeStroke = ok
    ? (trackColor?.stroke ?? '#15803D')
    : fault
      ? '#DC2626'
      : stroke;
  const maxX = withNeutral ? 48 : 28;

  return (
    <g stroke={activeStroke} strokeWidth={1.4} fill="none">
      <line x1={-20} y1={-30} x2={-20} y2={-18} />
      <line x1={0} y1={-30} x2={0} y2={-18} />
      <line x1={20} y1={-30} x2={20} y2={-18} />
      {withNeutral && <line x1={40} y1={-30} x2={40} y2={-18} stroke="#1D4ED8" />}
      <line x1={0} y1={18} x2={0} y2={30} />
      <line x1={-20} y1={18} x2={-20} y2={30} />
      <line x1={20} y1={18} x2={20} y2={30} />
      <rect
        x={-28}
        y={-18}
        width={maxX + 28}
        height={36}
        rx={2}
        fill={ok ? '#DCFCE7' : fault ? '#FEE2E2' : '#ffffff'}
      />
      <text
        x={withNeutral ? 10 : 0}
        y={-3}
        textAnchor="middle"
        fontSize={7.5}
        fontWeight={700}
        fill={ok ? '#15803D' : fault ? '#B91C1C' : '#0F172A'}
        stroke="none"
        fontFamily="monospace"
      >
        {withNeutral ? '3F+N' : 'L1-L2-L3'}
      </text>
      <text
        x={withNeutral ? 10 : 0}
        y={8}
        textAnchor="middle"
        fontSize={7}
        fontWeight={700}
        fill={ok ? '#15803D' : fault ? '#B91C1C' : '#475569'}
        stroke="none"
        fontFamily="monospace"
      >
        {ok
          ? `${modeLabel}:OK`
          : phaseStatus === 'SEQUENCE_FAULT'
            ? 'SEQ!'
            : fault
              ? 'LOSS!'
              : modeLabel === 'F'
                ? 'FALTA'
                : 'SEQ'}
      </text>
      <circle
        cx={maxX - 7}
        cy={-12}
        r={2.5}
        fill={ok ? '#22C55E' : fault ? '#EF4444' : '#CBD5E1'}
        stroke="#475569"
        strokeWidth={0.6}
      />
    </g>
  );
}

function renderOvervoltageBreaker(
  xs: readonly number[],
  stroke: string,
  closedList?: readonly boolean[],
  tripped?: boolean
): ReactNode {
  const rightX = (xs[xs.length - 1] ?? 20) + 14;
  const c = tripped ? '#DC2626' : stroke;
  return (
    <g stroke={c} strokeWidth={1.4} fill="none">
      {xs.map((x, idx) => {
        const closed = closedList?.[idx];
        return (
          <g key={x}>
            <line x1={x} y1={-20} x2={x} y2={-9} />
            <line x1={x} y1={9} x2={x} y2={20} />
            <line x1={x - 2} y1={-11} x2={x + 2} y2={-7} />
            <line x1={x + 2} y1={-11} x2={x - 2} y2={-7} />
            {closed ? (
              <line x1={x} y1={9} x2={x} y2={-9} strokeWidth={2} />
            ) : (
              <line x1={x} y1={9} x2={x - 6} y2={-8} />
            )}
          </g>
        );
      })}
      <line
        x1={(xs[0] ?? 0) - 3}
        y1={0}
        x2={rightX - 7}
        y2={0}
        strokeWidth={1}
        strokeDasharray="3 2"
      />
      <rect
        x={rightX - 7}
        y={-9}
        width={14}
        height={18}
        rx={1.5}
        fill={tripped ? '#FEE2E2' : '#ffffff'}
      />
      <text
        x={rightX}
        y={3}
        textAnchor="middle"
        fontSize={7.5}
        fontWeight={700}
        fill={c}
        stroke="none"
        fontFamily="monospace"
      >
        U
      </text>
    </g>
  );
}

export const ELECTRONIC_RELAY_SYMBOLS: Readonly<Record<string, SymbolRenderer>> = {
  ssr_dc_1p: ({ stroke = STROKE, sim }) => {
    const active = sim?.energized === true;
    const c = active ? '#15803D' : stroke;
    return (
      <g stroke={c} strokeWidth={1.4} fill="none">
        <line x1={-10} y1={-20} x2={-10} y2={-12} />
        <line x1={10} y1={-20} x2={10} y2={-12} />
        <line x1={-10} y1={12} x2={-10} y2={20} />
        <line x1={10} y1={12} x2={10} y2={20} />
        <rect x={-16} y={-12} width={32} height={24} rx={2} fill={active ? '#DCFCE7' : '#ffffff'} />
        <text x={0} y={-1} textAnchor="middle" fontSize={7.5} fontWeight={700} fill={c} stroke="none" fontFamily="monospace">
          SSR
        </text>
        <text x={0} y={9} textAnchor="middle" fontSize={7.5} fontWeight={700} fill="#DC2626" stroke="none" fontFamily="monospace">
          =
        </text>
      </g>
    );
  },

  ssr_ac_1p: ({ stroke = STROKE, sim }) => {
    const active = sim?.energized === true;
    const c = active ? '#15803D' : stroke;
    return (
      <g stroke={c} strokeWidth={1.4} fill="none">
        <line x1={-10} y1={-20} x2={-10} y2={-12} />
        <line x1={10} y1={-20} x2={10} y2={-12} />
        <line x1={-10} y1={12} x2={-10} y2={20} />
        <line x1={10} y1={12} x2={10} y2={20} />
        <rect x={-16} y={-12} width={32} height={24} rx={2} fill={active ? '#DCFCE7' : '#ffffff'} />
        <text x={0} y={-1} textAnchor="middle" fontSize={7.5} fontWeight={700} fill={c} stroke="none" fontFamily="monospace">
          SSR
        </text>
        <text x={0} y={9} textAnchor="middle" fontSize={8} fontWeight={700} fill="#DC2626" stroke="none" fontFamily="monospace">
          ~
        </text>
      </g>
    );
  },

  ssr_contactor_3p: ({ stroke = STROKE, sim, trackColor }) => {
    const active = sim?.energized === true;
    const c = active ? (trackColor?.stroke ?? '#15803D') : stroke;
    return (
      <g stroke={c} strokeWidth={1.4} fill="none">
        {[-20, 0, 20].map((x) => (
          <g key={x}>
            <line x1={x} y1={-30} x2={x} y2={-18} />
            <line x1={x} y1={18} x2={x} y2={30} />
          </g>
        ))}
        <line x1={-40} y1={-10} x2={-28} y2={-10} />
        <line x1={-40} y1={10} x2={-28} y2={10} />
        <rect
          x={-28}
          y={-18}
          width={56}
          height={36}
          rx={2}
          fill={active ? (trackColor?.softBg ?? '#DCFCE7') : '#ffffff'}
        />
        <text x={0} y={2} textAnchor="middle" fontSize={8} fontWeight={700} fill={c} stroke="none" fontFamily="monospace">
          SSR 3~
        </text>
      </g>
    );
  },

  ssr_reversing_3p: ({ stroke = STROKE, sim, trackColor }) => {
    const active = sim?.energized === true;
    const c = active ? (trackColor?.stroke ?? '#15803D') : stroke;
    return (
      <g stroke={c} strokeWidth={1.4} fill="none">
        {[-20, 0, 20].map((x) => (
          <g key={x}>
            <line x1={x} y1={-30} x2={x} y2={-18} />
            <line x1={x} y1={18} x2={x} y2={30} />
          </g>
        ))}
        <line x1={-40} y1={-20} x2={-28} y2={-20} />
        <line x1={-40} y1={0} x2={-28} y2={0} />
        <line x1={-40} y1={20} x2={-28} y2={20} />
        <rect
          x={-28}
          y={-18}
          width={56}
          height={36}
          rx={2}
          fill={active ? (trackColor?.softBg ?? '#DCFCE7') : '#ffffff'}
        />
        <text x={0} y={-2} textAnchor="middle" fontSize={7.5} fontWeight={700} fill={c} stroke="none" fontFamily="monospace">
          SSR 3~
        </text>
        <text x={0} y={10} textAnchor="middle" fontSize={7} fontWeight={700} fill="#DC2626" stroke="none" fontFamily="monospace">
          FWD/REV
        </text>
      </g>
    );
  },

  phase_loss_relay_n: ({ stroke = STROKE, sim, trackColor }) =>
    renderPhaseMonitor(stroke, sim?.phaseStatus, trackColor, 'F', true),

  phase_loss_relay: ({ stroke = STROKE, sim, trackColor }) =>
    renderPhaseMonitor(stroke, sim?.phaseStatus, trackColor, 'F', false),

  phase_sequence_relay_n: ({ stroke = STROKE, sim, trackColor }) =>
    renderPhaseMonitor(stroke, sim?.phaseStatus, trackColor, 'S', true),

  phase_sequence_relay: ({ stroke = STROKE, sim, trackColor }) =>
    renderPhaseMonitor(stroke, sim?.phaseStatus, trackColor, 'S', false),

  overvoltage_protector_2p: ({ stroke = STROKE, sim }) => (
    <g>
      {renderOvervoltageBreaker([0, 20], stroke, sim?.contactClosed, sim?.tripped)}
      <line x1={40} y1={-20} x2={40} y2={-9} stroke={stroke} strokeWidth={1.4} />
      <line x1={40} y1={9} x2={40} y2={20} stroke={stroke} strokeWidth={1.4} />
    </g>
  ),

  overvoltage_protector_4p: ({ stroke = STROKE, sim }) =>
    renderOvervoltageBreaker([-20, 0, 20, 40], stroke, sim?.contactClosed, sim?.tripped),

  relay_spst: ({ stroke = STROKE, sim, trackColor }) => {
    const active = sim?.energized === true;
    const closed = sim?.contactClosed?.[0] === true;
    const c = active ? (trackColor?.stroke ?? '#15803D') : stroke;
    const fill = active ? (trackColor?.softBg ?? '#BBF7D0') : '#ffffff';
    return (
      <g stroke={stroke} strokeWidth={1.5} fill="none">
        {/* Coil at x = -20 */}
        <line x1={-20} y1={-20} x2={-20} y2={-8} stroke={c} />
        <line x1={-20} y1={8} x2={-20} y2={20} stroke={c} />
        <rect x={-29} y={-8} width={18} height={16} stroke={c} fill={fill} />
        {/* Dashed coupling */}
        <line x1={-11} y1={0} x2={7} y2={0} strokeWidth={1} strokeDasharray="2 2" />
        {/* NO contact at x = 10 */}
        <line x1={10} y1={-20} x2={10} y2={-9} />
        <line x1={10} y1={9} x2={10} y2={20} />
        {closed ? (
          <line x1={10} y1={9} x2={10} y2={-9} strokeWidth={2} />
        ) : (
          <line x1={10} y1={9} x2={3} y2={-8} />
        )}
      </g>
    );
  },

  relay_spdt: ({ stroke = STROKE, sim, trackColor }) => {
    const active = sim?.energized === true;
    const switchedToNo = sim?.contactClosed?.[1] === true;
    const c = active ? (trackColor?.stroke ?? '#15803D') : stroke;
    const fill = active ? (trackColor?.softBg ?? '#BBF7D0') : '#ffffff';
    return (
      <g stroke={stroke} strokeWidth={1.5} fill="none">
        {/* Coil at x = -20 */}
        <line x1={-20} y1={-20} x2={-20} y2={-8} stroke={c} />
        <line x1={-20} y1={8} x2={-20} y2={20} stroke={c} />
        <rect x={-29} y={-8} width={18} height={16} stroke={c} fill={fill} />
        {/* Dashed coupling */}
        <line x1={-11} y1={0} x2={8} y2={0} strokeWidth={1} strokeDasharray="2 2" />
        {/* Changeover contact: common (10,-20), NC (0,20), NO (20,20) */}
        <line x1={10} y1={-20} x2={10} y2={-8} />
        <line x1={0} y1={20} x2={0} y2={8} />
        <line x1={0} y1={8} x2={5} y2={8} />
        <line x1={20} y1={20} x2={20} y2={8} />
        {switchedToNo ? (
          <line x1={10} y1={-8} x2={20} y2={8} strokeWidth={2} />
        ) : (
          <line x1={10} y1={-8} x2={4} y2={10} />
        )}
      </g>
    );
  },
};
