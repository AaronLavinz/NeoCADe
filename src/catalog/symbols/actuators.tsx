import type { ReactNode } from 'react';
import type { SymbolRenderer } from './power';

const STROKE = '#111827';

const PAD_COLORS: Readonly<Record<string, { fill: string; ring: string }>> = {
  green: { fill: '#22C55E', ring: '#15803D' },
  red: { fill: '#EF4444', ring: '#B91C1C' },
  amber: { fill: '#F59E0B', ring: '#B45309' },
  blue: { fill: '#3B82F6', ring: '#1D4ED8' },
  white: { fill: '#F1F5F9', ring: '#64748B' },
};

function pushActuator(x: number, stroke: string, pressed?: boolean): ReactNode {
  const shift = pressed ? 3 : 0;
  return (
    <g stroke={stroke} strokeWidth={1.3} fill="none">
      <line x1={x - 14 + shift} y1={0} x2={x - 4 + shift} y2={0} strokeDasharray="2 2" />
      <polyline
        points={`${x - 11 + shift},-5 ${x - 14 + shift},-5 ${x - 14 + shift},5 ${x - 11 + shift},5`}
        strokeWidth={pressed ? 1.8 : 1.3}
      />
    </g>
  );
}

function mushroomActuator(x: number, stroke: string, latched?: boolean): ReactNode {
  const shift = latched ? 3 : 0;
  return (
    <g stroke={stroke} strokeWidth={1.4} fill="none">
      <line x1={x - 13 + shift} y1={0} x2={x - 2 + shift} y2={0} strokeDasharray="2 2" />
      <path
        d={`M ${x - 13 + shift} -6 A 6 6 0 0 0 ${x - 13 + shift} 6 Z`}
        fill={latched ? '#DC2626' : '#FEE2E2'}
        stroke="#DC2626"
      />
      <polyline
        points={`${x - 9 + shift},0 ${x - 7 + shift},-3 ${x - 5 + shift},0`}
        stroke={stroke}
        strokeWidth={1.1}
      />
    </g>
  );
}

function rotaryActuator(x: number, stroke: string, actuated?: boolean): ReactNode {
  return (
    <g stroke={stroke} strokeWidth={1.3} fill="none">
      <line x1={x - 13} y1={0} x2={x - 4} y2={0} strokeDasharray="2 2" />
      {actuated ? (
        <line x1={x - 16} y1={5} x2={x - 10} y2={-5} strokeWidth={1.8} />
      ) : (
        <line x1={x - 16} y1={-5} x2={x - 10} y2={5} strokeWidth={1.6} />
      )}
      <polyline points={`${x - 9},0 ${x - 7},-3 ${x - 5},0`} strokeWidth={1.1} />
    </g>
  );
}

function limitRollerActuator(x: number, stroke: string, actuated?: boolean): ReactNode {
  const shift = actuated ? 3 : 0;
  return (
    <g stroke={stroke} strokeWidth={1.3} fill="none">
      <line x1={x - 12 + shift} y1={0} x2={x - 3 + shift} y2={0} strokeDasharray="2 2" />
      <circle cx={x - 14 + shift} cy={0} r={3} fill={actuated ? '#E2E8F0' : '#ffffff'} />
    </g>
  );
}

function baseNo(x: number, stroke: string, closed?: boolean): ReactNode {
  return (
    <g stroke={stroke} strokeWidth={1.5} fill="none">
      <line x1={x} y1={-20} x2={x} y2={-9} />
      <line x1={x} y1={9} x2={x} y2={20} />
      {closed ? (
        <line x1={x} y1={9} x2={x} y2={-9} stroke={stroke} strokeWidth={2} />
      ) : (
        <line x1={x} y1={9} x2={x - 7} y2={-8} />
      )}
    </g>
  );
}

function baseNc(x: number, stroke: string, closed?: boolean): ReactNode {
  const isOpen = closed === false;
  return (
    <g stroke={stroke} strokeWidth={1.5} fill="none">
      <line x1={x} y1={-20} x2={x} y2={-9} />
      <line x1={x} y1={-9} x2={x + 5} y2={-9} />
      <line x1={x} y1={9} x2={x} y2={20} />
      {isOpen ? (
        <line x1={x} y1={9} x2={x - 6} y2={-9} stroke={stroke} strokeWidth={1.5} />
      ) : (
        <line
          x1={x}
          y1={9}
          x2={x + 4}
          y2={-11}
          stroke={stroke}
          strokeWidth={closed === true ? 1.8 : 1.5}
        />
      )}
    </g>
  );
}

function baseChangeover(stroke: string, switchedToNo?: boolean): ReactNode {
  return (
    <g stroke={stroke} strokeWidth={1.5} fill="none">
      <line x1={0} y1={-20} x2={0} y2={-8} />
      <line x1={-10} y1={20} x2={-10} y2={8} />
      <line x1={-10} y1={8} x2={-5} y2={8} />
      <line x1={10} y1={20} x2={10} y2={8} />
      {switchedToNo ? (
        <line x1={0} y1={-8} x2={10} y2={8} stroke={stroke} strokeWidth={2} />
      ) : (
        <line x1={0} y1={-8} x2={-6} y2={10} />
      )}
    </g>
  );
}

export const ACTUATOR_SYMBOLS: Readonly<Record<string, SymbolRenderer>> = {
  pushbutton_pad: ({ props, sim }) => {
    const colorKey =
      typeof props?.['color'] === 'string' ? props['color'].toLowerCase() : 'green';
    const palette = PAD_COLORS[colorKey] ?? PAD_COLORS['green']!;
    const pressed = sim?.actuated === true;
    return (
      <g>
        <circle cx={0} cy={0} r={10} fill="#E2E8F0" stroke="#475569" strokeWidth={1.3} />
        <circle
          cx={0}
          cy={pressed ? 0.8 : 0}
          r={pressed ? 6.4 : 7.4}
          fill={palette.fill}
          stroke={palette.ring}
          strokeWidth={1.5}
        />
      </g>
    );
  },

  pushbutton_no: ({ stroke = STROKE, sim }) => (
    <g>
      {baseNo(0, stroke, sim?.contactClosed?.[0])}
      {pushActuator(0, stroke, sim?.actuated)}
    </g>
  ),
  pushbutton_nc: ({ stroke = STROKE, sim }) => (
    <g>
      {baseNc(0, stroke, sim?.contactClosed?.[0])}
      {pushActuator(2, stroke, sim?.actuated)}
    </g>
  ),
  pushbutton_no_nc: ({ stroke = STROKE, sim }) => (
    <g>
      {baseNc(-10, stroke, sim?.contactClosed?.[0])}
      {baseNo(10, stroke, sim?.contactClosed?.[1])}
      <line x1={-8} y1={0} x2={7} y2={0} stroke={stroke} strokeWidth={1} strokeDasharray="3 2" />
      {pushActuator(-8, stroke, sim?.actuated)}
    </g>
  ),
  pushbutton_changeover: ({ stroke = STROKE, sim }) => (
    <g>
      {baseChangeover(stroke, sim?.contactClosed?.[1] === true)}
      {pushActuator(-2, stroke, sim?.actuated)}
    </g>
  ),

  emergency_stop_no: ({ stroke = STROKE, sim }) => (
    <g>
      {baseNo(0, stroke, sim?.contactClosed?.[0])}
      {mushroomActuator(0, stroke, sim?.actuated)}
    </g>
  ),
  emergency_stop_nc: ({ stroke = STROKE, sim }) => (
    <g>
      {baseNc(0, stroke, sim?.contactClosed?.[0])}
      {mushroomActuator(2, stroke, sim?.actuated)}
    </g>
  ),
  emergency_stop_no_nc: ({ stroke = STROKE, sim }) => (
    <g>
      {baseNc(-10, stroke, sim?.contactClosed?.[0])}
      {baseNo(10, stroke, sim?.contactClosed?.[1])}
      <line x1={-8} y1={0} x2={7} y2={0} stroke={stroke} strokeWidth={1} strokeDasharray="3 2" />
      {mushroomActuator(-8, stroke, sim?.actuated)}
    </g>
  ),
  emergency_stop_changeover: ({ stroke = STROKE, sim }) => (
    <g>
      {baseChangeover(stroke, sim?.contactClosed?.[1] === true)}
      {mushroomActuator(-2, stroke, sim?.actuated)}
    </g>
  ),

  selector_no: ({ stroke = STROKE, sim }) => (
    <g>
      {baseNo(0, stroke, sim?.contactClosed?.[0])}
      {rotaryActuator(0, stroke, sim?.actuated)}
    </g>
  ),
  selector_nc: ({ stroke = STROKE, sim }) => (
    <g>
      {baseNc(0, stroke, sim?.contactClosed?.[0])}
      {rotaryActuator(2, stroke, sim?.actuated)}
    </g>
  ),
  selector_no_nc: ({ stroke = STROKE, sim }) => (
    <g>
      {baseNc(-10, stroke, sim?.contactClosed?.[0])}
      {baseNo(10, stroke, sim?.contactClosed?.[1])}
      <line x1={-8} y1={0} x2={7} y2={0} stroke={stroke} strokeWidth={1} strokeDasharray="3 2" />
      {rotaryActuator(-8, stroke, sim?.actuated)}
    </g>
  ),
  selector_changeover: ({ stroke = STROKE, sim }) => (
    <g>
      {baseChangeover(stroke, sim?.contactClosed?.[1] === true)}
      {rotaryActuator(-2, stroke, sim?.actuated)}
    </g>
  ),
  selector_3pos: ({ stroke = STROKE, sim }) => {
    const pos = sim?.position3 ?? 0;
    const bladeTargetX = pos === -1 ? -20 : pos === 1 ? 20 : 0;
    const bladeTargetY = pos === 0 ? 9 : 8;
    return (
      <g stroke={stroke} strokeWidth={1.5} fill="none">
        <line x1={0} y1={-20} x2={0} y2={-8} />
        <line x1={-20} y1={20} x2={-20} y2={8} />
        <line x1={20} y1={20} x2={20} y2={8} />
        <circle cx={-20} cy={8} r={2} fill={pos === -1 ? '#E2E8F0' : '#ffffff'} />
        <circle cx={20} cy={8} r={2} fill={pos === 1 ? '#E2E8F0' : '#ffffff'} />
        <line
          x1={0}
          y1={-8}
          x2={bladeTargetX}
          y2={bladeTargetY}
          stroke={stroke}
          strokeWidth={pos !== 0 ? 2 : 1.5}
        />
        <text x={0} y={18} textAnchor="middle" fontSize={7} fill={stroke} stroke="none" fontFamily="monospace">
          {pos === -1 ? '[1]-0-2' : pos === 1 ? '1-0-[2]' : '1-0-2'}
        </text>
      </g>
    );
  },
  selector_3way: ({ stroke = STROKE, sim }) => {
    const pos = sim?.position3 ?? -1;
    const bladeTargetX = pos === -1 ? -20 : pos === 1 ? 20 : 0;
    return (
      <g stroke={stroke} strokeWidth={1.5} fill="none">
        <line x1={0} y1={-20} x2={0} y2={-8} />
        <line x1={-20} y1={20} x2={-20} y2={8} />
        <line x1={0} y1={20} x2={0} y2={8} />
        <line x1={20} y1={20} x2={20} y2={8} />
        <circle cx={-20} cy={8} r={1.8} fill={pos === -1 ? '#E2E8F0' : '#ffffff'} />
        <circle cx={0} cy={8} r={1.8} fill={pos === 0 ? '#E2E8F0' : '#ffffff'} />
        <circle cx={20} cy={8} r={1.8} fill={pos === 1 ? '#E2E8F0' : '#ffffff'} />
        <line x1={0} y1={-8} x2={bladeTargetX} y2={8} strokeWidth={2} />
        {rotaryActuator(-6, stroke, pos !== -1)}
      </g>
    );
  },
  crossover_switch: ({ stroke = STROKE, sim }) => {
    const crossed = sim?.actuated === true;
    return (
      <g stroke={stroke} strokeWidth={1.5} fill="none">
        <line x1={-10} y1={-20} x2={-10} y2={-9} />
        <line x1={10} y1={-20} x2={10} y2={-9} />
        <line x1={-10} y1={9} x2={-10} y2={20} />
        <line x1={10} y1={9} x2={10} y2={20} />
        {crossed ? (
          <g strokeWidth={1.8}>
            <line x1={-10} y1={-9} x2={10} y2={9} />
            <line x1={10} y1={-9} x2={-10} y2={9} />
          </g>
        ) : (
          <g>
            <line x1={-10} y1={-9} x2={-10} y2={9} strokeWidth={1.8} />
            <line x1={10} y1={-9} x2={10} y2={9} strokeWidth={1.8} />
            <line x1={-10} y1={-9} x2={10} y2={9} strokeWidth={0.9} strokeDasharray="2 2" strokeOpacity={0.45} />
            <line x1={10} y1={-9} x2={-10} y2={9} strokeWidth={0.9} strokeDasharray="2 2" strokeOpacity={0.45} />
          </g>
        )}
        {rotaryActuator(-10, stroke, crossed)}
      </g>
    );
  },

  limit_switch_no: ({ stroke = STROKE, sim }) => (
    <g>
      {baseNo(0, stroke, sim?.contactClosed?.[0])}
      {limitRollerActuator(0, stroke, sim?.actuated)}
    </g>
  ),
  limit_switch_nc: ({ stroke = STROKE, sim }) => (
    <g>
      {baseNc(0, stroke, sim?.contactClosed?.[0])}
      {limitRollerActuator(2, stroke, sim?.actuated)}
    </g>
  ),
  limit_switch_no_nc: ({ stroke = STROKE, sim }) => (
    <g>
      {baseNc(-10, stroke, sim?.contactClosed?.[0])}
      {baseNo(10, stroke, sim?.contactClosed?.[1])}
      <line x1={-8} y1={0} x2={7} y2={0} stroke={stroke} strokeWidth={1} strokeDasharray="3 2" />
      {limitRollerActuator(-8, stroke, sim?.actuated)}
    </g>
  ),
  limit_switch_changeover: ({ stroke = STROKE, sim }) => (
    <g>
      {baseChangeover(stroke, sim?.contactClosed?.[1] === true)}
      {limitRollerActuator(-2, stroke, sim?.actuated)}
    </g>
  ),
};
