import type { ReactNode } from 'react';
import type { SymbolRenderer } from './power';

const STROKE = '#111827';

function noContact(x: number, stroke: string, closed?: boolean): ReactNode {
  return (
    <g key={`no-${x}`} stroke={stroke} strokeWidth={1.5} fill="none">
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

function ncContact(x: number, stroke: string, closed?: boolean): ReactNode {
  const isOpen = closed === false;
  return (
    <g key={`nc-${x}`} stroke={stroke} strokeWidth={1.5} fill="none">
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

function changeoverContact(stroke: string, noClosed?: boolean): ReactNode {
  const switchedToNo = noClosed === true;
  return (
    <g stroke={stroke} strokeWidth={1.5} fill="none">
      <line x1={0} y1={-20} x2={0} y2={-8} />
      <line x1={-10} y1={20} x2={-10} y2={8} />
      <line x1={-10} y1={8} x2={-5} y2={8} />
      <line x1={10} y1={20} x2={10} y2={8} />
      {switchedToNo ? (
        <line x1={0} y1={-8} x2={10} y2={8} stroke={stroke} strokeWidth={2} />
      ) : (
        <line x1={0} y1={-8} x2={-6} y2={10} stroke={stroke} />
      )}
    </g>
  );
}

/** IEC umbrella arc for TON (concave right), TOF (concave left), or TON+TOF (double arc) */
function timerUmbrella(
  kind: 'ton' | 'tof' | 'ton_tof',
  x: number,
  stroke: string
): ReactNode {
  return (
    <g stroke={stroke} strokeWidth={1.2} fill="none">
      <line x1={x - 10} y1={0} x2={x - 3} y2={0} strokeDasharray="2 2" />
      {kind === 'ton' && <path d={`M ${x - 10} -5 A 5 5 0 0 0 ${x - 10} 5`} />}
      {kind === 'tof' && <path d={`M ${x - 14} -5 A 5 5 0 0 1 ${x - 14} 5`} />}
      {kind === 'ton_tof' && (
        <>
          <path d={`M ${x - 10} -5 A 5 5 0 0 0 ${x - 10} 5`} />
          <path d={`M ${x - 14} -5 A 5 5 0 0 1 ${x - 14} 5`} />
        </>
      )}
    </g>
  );
}

function thermalFlag(x: number, stroke: string): ReactNode {
  return (
    <g stroke={stroke} strokeWidth={1.2} fill="none">
      <line x1={x - 10} y1={0} x2={x - 3} y2={0} strokeDasharray="2 2" />
      <polyline points={`${x - 10},-5 ${x - 10},-2 ${x - 13},-2 ${x - 13},3 ${x - 10},3 ${x - 10},6`} />
    </g>
  );
}

export const CONTACT_SYMBOLS: Readonly<Record<string, SymbolRenderer>> = {
  contact_no: ({ stroke = STROKE, sim }) => (
    <g>{noContact(0, stroke, sim?.contactClosed?.[0])}</g>
  ),
  contact_nc: ({ stroke = STROKE, sim }) => (
    <g>{ncContact(0, stroke, sim?.contactClosed?.[0])}</g>
  ),
  contact_no_nc: ({ stroke = STROKE, sim }) => (
    <g>
      {noContact(-10, stroke, sim?.contactClosed?.[0])}
      {ncContact(10, stroke, sim?.contactClosed?.[1])}
      <line x1={-13} y1={0} x2={12} y2={0} stroke={stroke} strokeWidth={1} strokeDasharray="3 2" />
    </g>
  ),
  contact_changeover: ({ stroke = STROKE, sim }) =>
    changeoverContact(stroke, sim?.contactClosed?.[1]),

  contact_ton_no: ({ stroke = STROKE, sim }) => (
    <g>
      {noContact(0, stroke, sim?.contactClosed?.[0])}
      {timerUmbrella('ton', 0, stroke)}
    </g>
  ),
  contact_ton_nc: ({ stroke = STROKE, sim }) => (
    <g>
      {ncContact(0, stroke, sim?.contactClosed?.[0])}
      {timerUmbrella('ton', 2, stroke)}
    </g>
  ),
  contact_ton_no_nc: ({ stroke = STROKE, sim }) => (
    <g>
      {noContact(-10, stroke, sim?.contactClosed?.[0])}
      {ncContact(10, stroke, sim?.contactClosed?.[1])}
      <line x1={-13} y1={0} x2={12} y2={0} stroke={stroke} strokeWidth={1} strokeDasharray="3 2" />
      {timerUmbrella('ton', -10, stroke)}
    </g>
  ),
  contact_ton_changeover: ({ stroke = STROKE, sim }) => (
    <g>
      {changeoverContact(stroke, sim?.contactClosed?.[1])}
      {timerUmbrella('ton', -2, stroke)}
    </g>
  ),

  contact_tof_no: ({ stroke = STROKE, sim }) => (
    <g>
      {noContact(0, stroke, sim?.contactClosed?.[0])}
      {timerUmbrella('tof', 0, stroke)}
    </g>
  ),
  contact_tof_nc: ({ stroke = STROKE, sim }) => (
    <g>
      {ncContact(0, stroke, sim?.contactClosed?.[0])}
      {timerUmbrella('tof', 2, stroke)}
    </g>
  ),
  contact_tof_no_nc: ({ stroke = STROKE, sim }) => (
    <g>
      {noContact(-10, stroke, sim?.contactClosed?.[0])}
      {ncContact(10, stroke, sim?.contactClosed?.[1])}
      <line x1={-13} y1={0} x2={12} y2={0} stroke={stroke} strokeWidth={1} strokeDasharray="3 2" />
      {timerUmbrella('tof', -10, stroke)}
    </g>
  ),
  contact_tof_changeover: ({ stroke = STROKE, sim }) => (
    <g>
      {changeoverContact(stroke, sim?.contactClosed?.[1])}
      {timerUmbrella('tof', -2, stroke)}
    </g>
  ),

  contact_ton_tof_no: ({ stroke = STROKE, sim }) => (
    <g>
      {noContact(0, stroke, sim?.contactClosed?.[0])}
      {timerUmbrella('ton_tof', 0, stroke)}
    </g>
  ),
  contact_ton_tof_nc: ({ stroke = STROKE, sim }) => (
    <g>
      {ncContact(0, stroke, sim?.contactClosed?.[0])}
      {timerUmbrella('ton_tof', 2, stroke)}
    </g>
  ),
  contact_ton_tof_no_nc: ({ stroke = STROKE, sim }) => (
    <g>
      {noContact(-10, stroke, sim?.contactClosed?.[0])}
      {ncContact(10, stroke, sim?.contactClosed?.[1])}
      <line x1={-13} y1={0} x2={12} y2={0} stroke={stroke} strokeWidth={1} strokeDasharray="3 2" />
      {timerUmbrella('ton_tof', -10, stroke)}
    </g>
  ),
  contact_ton_tof_changeover: ({ stroke = STROKE, sim }) => (
    <g>
      {changeoverContact(stroke, sim?.contactClosed?.[1])}
      {timerUmbrella('ton_tof', -2, stroke)}
    </g>
  ),

  contact_thermal_nc: ({ stroke = STROKE, sim }) => (
    <g>
      {ncContact(0, stroke, sim?.contactClosed?.[0])}
      {thermalFlag(2, stroke)}
    </g>
  ),
  contact_thermal_no: ({ stroke = STROKE, sim }) => (
    <g>
      {noContact(0, stroke, sim?.contactClosed?.[0])}
      {thermalFlag(0, stroke)}
    </g>
  ),
  contact_thermal_no_nc: ({ stroke = STROKE, sim }) => (
    <g>
      {ncContact(-10, stroke, sim?.contactClosed?.[0])}
      {noContact(10, stroke, sim?.contactClosed?.[1])}
      <line x1={-8} y1={0} x2={7} y2={0} stroke={stroke} strokeWidth={1} strokeDasharray="3 2" />
      {thermalFlag(-8, stroke)}
    </g>
  ),
  contact_thermal_changeover: ({ stroke = STROKE, sim }) => (
    <g>
      {changeoverContact(stroke, sim?.contactClosed?.[1])}
      {thermalFlag(-2, stroke)}
    </g>
  ),
};
