import type { SymbolRenderer } from './power';

const STROKE = '#111827';

function renderDetectorFrame(
  stroke: string,
  closed: boolean,
  normallyClosed: boolean,
  actuated: boolean,
  icon:
    | 'inductive'
    | 'capacitive'
    | 'magnetic'
    | 'photo'
    | 'pressure'
    | 'vacuum'
    | 'thermostat'
    | 'float'
) {
  return (
    <g stroke={stroke} strokeWidth={1.5} fill="none">
      <line x1={0} y1={-20} x2={0} y2={-9} />
      <line x1={0} y1={9} x2={0} y2={20} />

      {normallyClosed && <line x1={0} y1={-9} x2={6} y2={-9} strokeWidth={1.6} />}

      <line
        x1={0}
        y1={9}
        x2={closed ? 0 : normallyClosed ? 7 : 6}
        y2={closed ? -9 : normallyClosed ? -10 : -8}
        stroke={STROKE}
        strokeWidth={1.6}
      />

      <line x1={-12} y1={0} x2={closed ? 0 : 3} y2={0} strokeDasharray="2 2" strokeWidth={1} />

      <polygon
        points="-12,-9 -2,0 -12,9 -22,0"
        fill={actuated ? '#DCFCE7' : '#ffffff'}
        stroke={actuated ? '#15803D' : stroke}
        strokeWidth={1.3}
      />

      {icon === 'inductive' && (
        <path d="M -16 -3 L -8 -3 M -16 3 L -8 3" strokeWidth={1.2} />
      )}
      {icon === 'capacitive' && (
        <g strokeWidth={1.2}>
          <line x1={-14} y1={-4} x2={-14} y2={4} />
          <line x1={-10} y1={-4} x2={-10} y2={4} />
        </g>
      )}
      {icon === 'magnetic' && (
        <path d="M -15 -3 L -10 -3 L -10 3 L -15 3" strokeWidth={1.3} />
      )}
      {icon === 'photo' && (
        <g strokeWidth={1.1}>
          <line x1={-16} y1={-2} x2={-9} y2={2} />
          <line x1={-15} y1={3} x2={-9} y2={-2} />
        </g>
      )}
      {(icon === 'pressure' || icon === 'vacuum' || icon === 'thermostat') && (
        <text
          x={-12}
          y={2.5}
          textAnchor="middle"
          fontSize={7}
          fontWeight={700}
          fill={actuated ? '#15803D' : stroke}
          stroke="none"
          fontFamily="sans-serif"
        >
          {icon === 'pressure' ? 'P' : icon === 'vacuum' ? 'V' : 'T'}
        </text>
      )}
      {icon === 'float' && (
        <circle
          cx={-12}
          cy={0}
          r={3.2}
          fill={actuated ? '#3B82F6' : '#E2E8F0'}
          stroke={stroke}
          strokeWidth={1}
        />
      )}

      <circle
        cx={-22}
        cy={-8}
        r={2}
        fill={actuated ? '#22C55E' : '#CBD5E1'}
        stroke="#475569"
        strokeWidth={0.6}
      />
    </g>
  );
}

export const DETECTOR_SYMBOLS: Readonly<Record<string, SymbolRenderer>> = {
  detector_inductive_no: ({ stroke = STROKE, sim }) =>
    renderDetectorFrame(stroke, sim?.contactClosed?.[0] ?? false, false, sim?.actuated === true, 'inductive'),
  detector_inductive_nc: ({ stroke = STROKE, sim }) =>
    renderDetectorFrame(stroke, sim?.contactClosed?.[0] ?? true, true, sim?.actuated === true, 'inductive'),

  detector_capacitive_no: ({ stroke = STROKE, sim }) =>
    renderDetectorFrame(stroke, sim?.contactClosed?.[0] ?? false, false, sim?.actuated === true, 'capacitive'),
  detector_capacitive_nc: ({ stroke = STROKE, sim }) =>
    renderDetectorFrame(stroke, sim?.contactClosed?.[0] ?? true, true, sim?.actuated === true, 'capacitive'),

  detector_magnetic_no: ({ stroke = STROKE, sim }) =>
    renderDetectorFrame(stroke, sim?.contactClosed?.[0] ?? false, false, sim?.actuated === true, 'magnetic'),
  detector_magnetic_nc: ({ stroke = STROKE, sim }) =>
    renderDetectorFrame(stroke, sim?.contactClosed?.[0] ?? true, true, sim?.actuated === true, 'magnetic'),

  photo_barrier: ({ stroke = STROKE, sim }) => {
    const active = sim?.actuated === true;
    const powered = sim?.energized === true;
    const c = powered && active ? '#15803D' : stroke;
    return (
      <g stroke={c} strokeWidth={1.4} fill="none">
        <line x1={-10} y1={-20} x2={-10} y2={-11} />
        <line x1={10} y1={-20} x2={10} y2={-11} />
        <line x1={-20} y1={11} x2={-20} y2={20} />
        <line x1={0} y1={11} x2={0} y2={20} />
        <line x1={20} y1={11} x2={20} y2={20} />
        <rect
          x={-24}
          y={-11}
          width={48}
          height={22}
          rx={2}
          fill={powered && active ? '#DCFCE7' : powered ? '#EFF6FF' : '#ffffff'}
        />
        <polygon points="-6,-5 0,0 -6,5 -12,0" />
        <line x1={3} y1={-3} x2={12} y2={-3} strokeWidth={1.1} />
        <line x1={3} y1={3} x2={12} y2={3} strokeWidth={1.1} />
        <circle
          cx={-12}
          cy={-7}
          r={1.8}
          fill={powered && active ? '#22C55E' : powered ? '#3B82F6' : '#CBD5E1'}
          stroke="none"
        />
      </g>
    );
  },

  photo_emitter: ({ stroke = STROKE, sim }) => {
    const active = sim?.energized === true;
    const c = active ? '#15803D' : stroke;
    return (
      <g stroke={c} strokeWidth={1.4} fill="none">
        <line x1={0} y1={-20} x2={0} y2={-10} />
        <line x1={0} y1={10} x2={0} y2={20} />
        <rect x={-13} y={-10} width={26} height={20} rx={2} fill={active ? '#DCFCE7' : '#ffffff'} />
        <text x={-5} y={3} textAnchor="middle" fontSize={8} fontWeight={700} fill={c} stroke="none" fontFamily="monospace">
          E
        </text>
        <line x1={3} y1={-3} x2={10} y2={-3} strokeWidth={1.2} />
        <line x1={3} y1={3} x2={10} y2={3} strokeWidth={1.2} />
      </g>
    );
  },

  detector_photoelectric_no: ({ stroke = STROKE, sim }) =>
    renderDetectorFrame(stroke, sim?.contactClosed?.[0] ?? false, false, sim?.actuated === true, 'photo'),
  detector_photoelectric_nc: ({ stroke = STROKE, sim }) =>
    renderDetectorFrame(stroke, sim?.contactClosed?.[0] ?? true, true, sim?.actuated === true, 'photo'),

  pressure_switch_no: ({ stroke = STROKE, sim }) =>
    renderDetectorFrame(stroke, sim?.contactClosed?.[0] ?? false, false, sim?.actuated === true, 'pressure'),
  pressure_switch_nc: ({ stroke = STROKE, sim }) =>
    renderDetectorFrame(stroke, sim?.contactClosed?.[0] ?? true, true, sim?.actuated === true, 'pressure'),

  vacuum_switch_no: ({ stroke = STROKE, sim }) =>
    renderDetectorFrame(stroke, sim?.contactClosed?.[0] ?? false, false, sim?.actuated === true, 'vacuum'),
  vacuum_switch_nc: ({ stroke = STROKE, sim }) =>
    renderDetectorFrame(stroke, sim?.contactClosed?.[0] ?? true, true, sim?.actuated === true, 'vacuum'),

  thermostat_no: ({ stroke = STROKE, sim }) =>
    renderDetectorFrame(stroke, sim?.contactClosed?.[0] ?? false, false, sim?.actuated === true, 'thermostat'),
  thermostat_nc: ({ stroke = STROKE, sim }) =>
    renderDetectorFrame(stroke, sim?.contactClosed?.[0] ?? true, true, sim?.actuated === true, 'thermostat'),

  float_switch_no: ({ stroke = STROKE, sim }) =>
    renderDetectorFrame(stroke, sim?.contactClosed?.[0] ?? false, false, sim?.actuated === true, 'float'),
};
