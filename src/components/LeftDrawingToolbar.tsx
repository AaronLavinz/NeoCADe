import type { ReactNode } from 'react';
import { useTranslation } from '../i18n/useTranslation';
import { useUiStore, type ActiveTool } from '../store/uiStore';

interface LeftToolDef {
  readonly id: string;
  readonly labelKey:
    | 'drawTools.pan'
    | 'drawTools.select'
    | 'drawTools.line'
    | 'drawTools.rect'
    | 'drawTools.ellipse'
    | 'drawTools.filledRect'
    | 'drawTools.filledEllipse'
    | 'drawTools.fill'
    | 'drawTools.text';
  readonly tool: ActiveTool;
  readonly icon: ReactNode;
}

const LEFT_TOOLS: readonly LeftToolDef[] = [
  {
    id: 'pan',
    labelKey: 'drawTools.pan',
    tool: { kind: 'pan' },
    icon: (
      <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.35} strokeLinecap="round" strokeLinejoin="round">
        <path d="M5.5 8V3.8a1 1 0 0 1 2 0V7" />
        <path d="M7.5 7V2.8a1 1 0 0 1 2 0V7" />
        <path d="M9.5 7V3.8a1 1 0 0 1 2 0V7.5" />
        <path d="M11.5 7.5V5.5a1 1 0 0 1 2 0V9.5a4.5 4.5 0 0 1-4.5 4.5H7.2a3.5 3.5 0 0 1-2.8-1.4L2.5 9.8a1.05 1.05 0 0 1 1.6-1.3L5.5 10" />
      </svg>
    ),
  },
  {
    id: 'select',
    labelKey: 'drawTools.select',
    tool: { kind: 'select' },
    icon: (
      <svg viewBox="0 0 16 16" className="h-4 w-4" fill="currentColor">
        <polygon points="3,2 3,13 6.5,10 9.5,14 11,13 8,9 12,9" />
      </svg>
    ),
  },
  {
    id: 'line',
    labelKey: 'drawTools.line',
    tool: { kind: 'draw', drawTool: 'line' },
    icon: (
      <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.6}>
        <line x1={3} y1={13} x2={13} y2={3} />
      </svg>
    ),
  },
  {
    id: 'rect',
    labelKey: 'drawTools.rect',
    tool: { kind: 'draw', drawTool: 'rect' },
    icon: (
      <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.5}>
        <rect x={3} y={4} width={10} height={8} />
      </svg>
    ),
  },
  {
    id: 'ellipse',
    labelKey: 'drawTools.ellipse',
    tool: { kind: 'draw', drawTool: 'ellipse' },
    icon: (
      <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.5}>
        <ellipse cx={8} cy={8} rx={5.5} ry={4.5} />
      </svg>
    ),
  },
  {
    id: 'filledRect',
    labelKey: 'drawTools.filledRect',
    tool: { kind: 'draw', drawTool: 'filledRect' },
    icon: (
      <svg viewBox="0 0 16 16" className="h-4 w-4" fill="currentColor">
        <rect x={3} y={4} width={10} height={8} />
      </svg>
    ),
  },
  {
    id: 'filledEllipse',
    labelKey: 'drawTools.filledEllipse',
    tool: { kind: 'draw', drawTool: 'filledEllipse' },
    icon: (
      <svg viewBox="0 0 16 16" className="h-4 w-4" fill="currentColor">
        <ellipse cx={8} cy={8} rx={5.5} ry={4.5} />
      </svg>
    ),
  },
  {
    id: 'fill',
    labelKey: 'drawTools.fill',
    tool: { kind: 'draw', drawTool: 'fill' },
    icon: (
      <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.4}>
        <path d="M3 9l5-5 5 5-5 5-5-5z" />
        <path d="M13 11c0 1.2-.8 2-1.5 2s-1.5-.8-1.5-2c0-1 1.5-2.5 1.5-2.5S13 10 13 11z" fill="currentColor" />
      </svg>
    ),
  },
  {
    id: 'text',
    labelKey: 'drawTools.text',
    tool: { kind: 'draw', drawTool: 'text' },
    icon: (
      <svg viewBox="0 0 16 16" className="h-4 w-4" fill="currentColor">
        <text x={8} y={13} textAnchor="middle" fontSize={12} fontWeight={700} fontFamily="serif">
          A
        </text>
      </svg>
    ),
  },
];

function isSameTool(a: ActiveTool, b: ActiveTool): boolean {
  if (a.kind !== b.kind) {
    return false;
  }
  if (a.kind === 'draw' && b.kind === 'draw') {
    return a.drawTool === b.drawTool;
  }
  return a.kind === 'pan' || a.kind === 'select';
}

export function LeftDrawingToolbar() {
  const { t } = useTranslation();
  const activeTool = useUiStore((s) => s.activeTool);
  const setActiveTool = useUiStore((s) => s.setActiveTool);

  return (
    <aside className="flex w-9 flex-col items-center gap-1 border-r border-slate-300 bg-slate-100 py-1.5 select-none">
      {LEFT_TOOLS.map((item) => {
        const active = isSameTool(activeTool, item.tool);
        return (
          <button
            key={item.id}
            type="button"
            title={t(item.labelKey)}
            onClick={() => setActiveTool(item.tool)}
            className={`flex h-7 w-7 items-center justify-center rounded border transition-colors ${
              active
                ? 'border-emerald-600 bg-emerald-100 text-emerald-900'
                : 'border-transparent text-slate-700 hover:border-slate-300 hover:bg-white'
            }`}
          >
            {item.icon}
          </button>
        );
      })}
    </aside>
  );
}
