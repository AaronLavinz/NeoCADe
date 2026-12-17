import type { ReactNode } from 'react';
import type { SymbolRenderer } from './power';

const STROKE = '#111827';

function noContact(x: number, stroke: string): ReactNode {
  return (
    <g key={`no-${x}`} stroke={stroke} strokeWidth={1.5} fill="none">
      <line x1={x} y1={-20} x2={x} y2={-9} />
      <line x1={x} y1={9} x2={x} y2={20} />
      <line x1={x} y1={9} x2={x - 7} y2={-8} />
    </g>
  );
}

function ncContact(x: number, stroke: string): ReactNode {
  return (
    <g key={`nc-${x}`} stroke={stroke} strokeWidth={1.5} fill="none">
      <line x1={x} y1={-20} x2={x} y2={-9} />
      <line x1={x} y1={-9} x2={x + 5} y2={-9} />
      <line x1={x} y1={9} x2={x} y2={20} />
      <line x1={x} y1={9} x2={x + 4} y2={-11} />
    </g>
  );
}

function changeoverContact(stroke: string): ReactNode {
  // Common top (0,-20), NC bottom-left (-10,20), NO bottom-right (10,20)
  return (
    <g stroke={stroke} strokeWidth={1.5} fill="none">
      <line x1={0} y1={-20} x2={0} y2={-8} />
      <line x1={-10} y1={20} x2={-10} y2={8} />
      <line x1={-10} y1={8} x2={-5} y2={8} />
      <line x1={10} y1={20} x2={10} y2={8} />
      {/* Moving blade resting on NC (-10,8) */}
      <line x1={0} y1={-8} x2={-6} y2={10} />
    </g>
  );
}

/** IEC umbrella arc for TON (concave right) or TOF (concave left) attached to contact blade */
function timerUmbrella(kind: 'ton' | 'tof', x: number, stroke: string): ReactNode {
  const dir = kind === 'ton' ? -1 : 1;
  return (
    <g stroke={stroke} strokeWidth={1.2} fill="none">
      <line x1={x - 10} y1={0} x2={x - 3} y2={0} strokeDasharray="2 2" />
      {dir === -1 ? (
        <path d={`M ${x - 10} -5 A 5 5 0 0 0 ${x - 10} 5`} />
      ) : (
        <path d={`M ${x - 14} -5 A 5 5 0 0 1 ${x - 14} 5`} />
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
  contact_no: ({ stroke = STROKE }) => <g>{noContact(0, stroke)}</g>,
  contact_nc: ({ stroke = STROKE }) => <g>{ncContact(0, stroke)}</g>,
  contact_no_nc: ({ stroke = STROKE }) => (
    <g>
      {noContact(-10, stroke)}
      {ncContact(10, stroke)}
      <line x1={-13} y1={0} x2={12} y2={0} stroke={stroke} strokeWidth={1} strokeDasharray="3 2" />
    </g>
  ),
  contact_changeover: ({ stroke = STROKE }) => changeoverContact(stroke),

  contact_ton_no: ({ stroke = STROKE }) => (
    <g>
      {noContact(0, stroke)}
      {timerUmbrella('ton', 0, stroke)}
    </g>
  ),
  contact_ton_nc: ({ stroke = STROKE }) => (
    <g>
      {ncContact(0, stroke)}
      {timerUmbrella('ton', 2, stroke)}
    </g>
  ),
  contact_ton_changeover: ({ stroke = STROKE }) => (
    <g>
      {changeoverContact(stroke)}
      {timerUmbrella('ton', -2, stroke)}
    </g>
  ),

  contact_tof_no: ({ stroke = STROKE }) => (
    <g>
      {noContact(0, stroke)}
      {timerUmbrella('tof', 0, stroke)}
    </g>
  ),
  contact_tof_nc: ({ stroke = STROKE }) => (
    <g>
      {ncContact(0, stroke)}
      {timerUmbrella('tof', 2, stroke)}
    </g>
  ),
  contact_tof_changeover: ({ stroke = STROKE }) => (
    <g>
      {changeoverContact(stroke)}
      {timerUmbrella('tof', -2, stroke)}
    </g>
  ),

  contact_thermal_nc: ({ stroke = STROKE }) => (
    <g>
      {ncContact(0, stroke)}
      {thermalFlag(2, stroke)}
    </g>
  ),
  contact_thermal_no: ({ stroke = STROKE }) => (
    <g>
      {noContact(0, stroke)}
      {thermalFlag(0, stroke)}
    </g>
  ),
  contact_thermal_no_nc: ({ stroke = STROKE }) => (
    <g>
      {ncContact(-10, stroke)}
      {noContact(10, stroke)}
      <line x1={-8} y1={0} x2={7} y2={0} stroke={stroke} strokeWidth={1} strokeDasharray="3 2" />
      {thermalFlag(-8, stroke)}
    </g>
  ),
};
