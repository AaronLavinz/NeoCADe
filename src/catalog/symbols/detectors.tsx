import type { SymbolRenderer } from './power';

const STROKE = '#111827';

function renderDetectorFrame(
  stroke: string,
  closed: boolean,
  normallyClosed: boolean,
  actuated: boolean,
  icon: 'inductive' | 'capacitive' | 'photo' | 'pressure' | 'float'
) {
  return (
    <g stroke={stroke} strokeWidth={1.5} fill="none">
      {/* Vertical leads */}
      <line x1={0} y1={-20} x2={0} y2={-9} />
      <line x1={0} y1={9} x2={0} y2={20} />

      {/* NC stop bar */}
      {normallyClosed && <line x1={0} y1={-9} x2={6} y2={-9} strokeWidth={1.6} />}

      {/* Contact blade (stays black per project visual style) */}
      <line
        x1={0}
        y1={9}
        x2={closed ? 0 : normallyClosed ? 7 : 6}
        y2={closed ? -9 : normallyClosed ? -10 : -8}
        stroke={STROKE}
        strokeWidth={1.6}
      />

      {/* Dashed mechanical linkage to sensor diamond */}
      <line x1={-12} y1={0} x2={closed ? 0 : 3} y2={0} strokeDasharray="2 2" strokeWidth={1} />

      {/* Sensor diamond / housing */}
      <polygon
        points="-12,-9 -2,-0 -12,9 -22,0"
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
      {icon === 'photo' && (
        <g strokeWidth={1.1}>
          <line x1={-16} y1={-2} x2={-9} y2={2} />
          <line x1={-15} y1={3} x2={-9} y2={-2} />
        </g>
      )}
      {icon === 'pressure' && (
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
          P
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

      {/* Status LED dot */}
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
  detector_inductive_no: ({ stroke = STROKE, sim }) => {
    const actuated = sim?.actuated === true;
    const closed = sim?.contactClosed?.[0] ?? false;
    return renderDetectorFrame(stroke, closed, false, actuated, 'inductive');
  },
  detector_inductive_nc: ({ stroke = STROKE, sim }) => {
    const actuated = sim?.actuated === true;
    const closed = sim?.contactClosed?.[0] ?? true;
    return renderDetectorFrame(stroke, closed, true, actuated, 'inductive');
  },
  detector_capacitive_no: ({ stroke = STROKE, sim }) => {
    const actuated = sim?.actuated === true;
    const closed = sim?.contactClosed?.[0] ?? false;
    return renderDetectorFrame(stroke, closed, false, actuated, 'capacitive');
  },
  detector_photoelectric_no: ({ stroke = STROKE, sim }) => {
    const actuated = sim?.actuated === true;
    const closed = sim?.contactClosed?.[0] ?? false;
    return renderDetectorFrame(stroke, closed, false, actuated, 'photo');
  },
  pressure_switch_no: ({ stroke = STROKE, sim }) => {
    const actuated = sim?.actuated === true;
    const closed = sim?.contactClosed?.[0] ?? false;
    return renderDetectorFrame(stroke, closed, false, actuated, 'pressure');
  },
  pressure_switch_nc: ({ stroke = STROKE, sim }) => {
    const actuated = sim?.actuated === true;
    const closed = sim?.contactClosed?.[0] ?? true;
    return renderDetectorFrame(stroke, closed, true, actuated, 'pressure');
  },
  float_switch_no: ({ stroke = STROKE, sim }) => {
    const actuated = sim?.actuated === true;
    const closed = sim?.contactClosed?.[0] ?? false;
    return renderDetectorFrame(stroke, closed, false, actuated, 'float');
  },
};
