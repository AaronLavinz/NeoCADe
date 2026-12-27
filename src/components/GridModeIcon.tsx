import type { GridStyle } from '../model/types';

interface GridModeIconProps {
  readonly showGrid: boolean;
  readonly gridStyle: GridStyle;
}

const POSITIONS = [3, 8, 13] as const;

export function GridModeIcon({ showGrid, gridStyle }: GridModeIconProps) {
  if (showGrid && gridStyle === 'cross') {
    return (
      <svg
        viewBox="0 0 16 16"
        className="h-3.5 w-3.5"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.25}
        strokeLinecap="round"
      >
        {POSITIONS.flatMap((y) =>
          POSITIONS.map((x) => (
            <g key={`${x}-${y}`}>
              <line x1={x - 1.3} y1={y} x2={x + 1.3} y2={y} />
              <line x1={x} y1={y - 1.3} x2={x} y2={y + 1.3} />
            </g>
          ))
        )}
      </svg>
    );
  }

  if (showGrid && gridStyle === 'lines') {
    return (
      <svg
        viewBox="0 0 16 16"
        className="h-3.5 w-3.5"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.2}
      >
        <line x1={1.5} y1={3.5} x2={14.5} y2={3.5} />
        <line x1={1.5} y1={8} x2={14.5} y2={8} />
        <line x1={1.5} y1={12.5} x2={14.5} y2={12.5} />
        <line x1={3.5} y1={1.5} x2={3.5} y2={14.5} />
        <line x1={8} y1={1.5} x2={8} y2={14.5} />
        <line x1={12.5} y1={1.5} x2={12.5} y2={14.5} />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="currentColor">
      {POSITIONS.flatMap((y) =>
        POSITIONS.map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r={1.1} />)
      )}
    </svg>
  );
}
