import { useEffect, useState, type ReactNode } from 'react';
import { getCatalogEntriesByCategory } from '../catalog/registry';
import { useTranslation } from '../i18n/useTranslation';
import type { TranslationKey } from '../i18n';
import { useUiStore, type ActiveTool } from '../store/uiStore';

interface WireToolItem {
  readonly id: string;
  readonly labelKey: TranslationKey;
  readonly tool: ActiveTool;
  readonly color: string;
  readonly dash?: string;
  readonly triple?: boolean;
  readonly junction?: boolean;
  readonly customPalette?: boolean;
}

const WIRE_TOOLS: readonly WireToolItem[] = [
  { id: 'wire_phase', labelKey: 'symbols.wire_phase', tool: { kind: 'wire', style: 'PHASE' }, color: '#A0522D' },
  { id: 'wire_neutral', labelKey: 'symbols.wire_neutral', tool: { kind: 'wire', style: 'NEUTRAL' }, color: '#2563EB' },
  { id: 'wire_pe', labelKey: 'symbols.wire_pe', tool: { kind: 'wire', style: 'PE' }, color: '#16A34A', dash: '3 2' },
  { id: 'wire_dc_pos', labelKey: 'symbols.wire_dc_pos', tool: { kind: 'wire', style: 'DC_POS' }, color: '#DC2626' },
  { id: 'wire_dc_neg', labelKey: 'symbols.wire_dc_neg', tool: { kind: 'wire', style: 'DC_NEG' }, color: '#1E3A8A' },
  { id: 'wire_custom', labelKey: 'symbols.wire_custom', tool: { kind: 'wire', style: 'CUSTOM' }, color: '#D97706', customPalette: true },
  { id: 'wire_bus_3f', labelKey: 'symbols.wire_bus_3f', tool: { kind: 'wire', style: 'PHASE', bus3f: true }, color: '#A0522D', triple: true },
  { id: 'junction_node', labelKey: 'symbols.junction_node', tool: { kind: 'junction' }, color: '#111827', junction: true },
];

interface HoveredPreview {
  readonly key: string;
  readonly label: string;
  readonly left: number;
  readonly top: number;
  readonly preview: ReactNode;
  readonly tool: ActiveTool;
}

function renderWireIcon(wt: WireToolItem, activeColor: string, className: string): ReactNode {
  return (
    <svg viewBox="0 0 28 18" className={className} fill="none">
      {wt.junction ? (
        <>
          <line x1={4} y1={9} x2={24} y2={9} stroke="#111827" strokeWidth={1.6} />
          <line x1={14} y1={2} x2={14} y2={16} stroke="#111827" strokeWidth={1.6} />
          <circle cx={14} cy={9} r={3} fill="#111827" />
        </>
      ) : wt.triple ? (
        <>
          <line x1={3} y1={4} x2={25} y2={4} stroke="#B91C1C" strokeWidth={1.6} />
          <line x1={3} y1={9} x2={25} y2={9} stroke="#B45309" strokeWidth={1.6} />
          <line x1={3} y1={14} x2={25} y2={14} stroke="#6D28D9" strokeWidth={1.6} />
        </>
      ) : wt.customPalette ? (
        <>
          <line x1={3} y1={7.5} x2={25} y2={7.5} stroke="#DC2626" strokeWidth={1.8} />
          <line x1={3} y1={10.5} x2={25} y2={10.5} stroke={activeColor} strokeWidth={2} />
        </>
      ) : (
        <line
          x1={3}
          y1={9}
          x2={25}
          y2={9}
          stroke={wt.color}
          strokeWidth={2}
          strokeDasharray={wt.dash}
        />
      )}
    </svg>
  );
}

function isToolMatch(activeTool: ActiveTool, tool: ActiveTool): boolean {
  if (tool.kind === 'junction') {
    return activeTool.kind === 'junction';
  }
  if (tool.kind === 'wire') {
    return (
      activeTool.kind === 'wire' &&
      activeTool.style === tool.style &&
      Boolean(activeTool.bus3f) === Boolean(tool.bus3f)
    );
  }
  if (tool.kind === 'place_component') {
    return (
      activeTool.kind === 'place_component' &&
      activeTool.componentType === tool.componentType
    );
  }
  return false;
}

function computeAnchorPosition(el: HTMLElement): { readonly left: number; readonly top: number } {
  const rect = el.getBoundingClientRect();
  const centerX = rect.left + rect.width / 2;
  const clampedX = Math.max(88, Math.min(window.innerWidth - 88, centerX));
  return {
    left: clampedX,
    top: Math.max(0, rect.top - 2),
  };
}

export function SymbolSubToolbar() {
  const { t } = useTranslation();
  const activeCategory = useUiStore((s) => s.activeCategory);
  const activeTool = useUiStore((s) => s.activeTool);
  const activeColor = useUiStore((s) => s.activeColor);
  const setActiveTool = useUiStore((s) => s.setActiveTool);
  const [hovered, setHovered] = useState<HoveredPreview | null>(null);

  useEffect(() => {
    setHovered(null);
  }, [activeCategory]);

  if (activeCategory === null) {
    return null;
  }

  const entries = getCatalogEntriesByCategory(activeCategory);

  return (
    <>
      <div
        onScroll={() => setHovered(null)}
        className="flex h-9 items-center gap-1 overflow-x-auto border-b border-zinc-300 bg-white px-2 select-none"
      >
        {activeCategory === 'wires' &&
          WIRE_TOOLS.map((wt) => {
            const isActive = isToolMatch(activeTool, wt.tool);
            const label = t(wt.labelKey);

            const showHover = (el: HTMLElement) => {
              const pos = computeAnchorPosition(el);
              setHovered({
                key: wt.id,
                label,
                left: pos.left,
                top: pos.top,
                preview: renderWireIcon(wt, activeColor, 'h-11 w-14'),
                tool: wt.tool,
              });
            };

            return (
              <button
                key={wt.id}
                type="button"
                aria-label={label}
                onClick={() => setActiveTool(wt.tool)}
                onMouseEnter={(e) => showHover(e.currentTarget)}
                onFocus={(e) => showHover(e.currentTarget)}
                onBlur={() =>
                  setHovered((cur) => (cur?.key === wt.id ? null : cur))
                }
                className={`flex h-7 w-9 shrink-0 items-center justify-center rounded border px-1 transition-colors ${
                  isActive
                    ? 'border-amber-600/80 bg-amber-50 text-amber-950 shadow-2xs'
                    : 'border-zinc-200 bg-zinc-50/70 text-zinc-700 hover:border-amber-500 hover:bg-amber-50 hover:text-amber-950 focus-visible:border-amber-500 focus-visible:bg-amber-50 focus-visible:text-amber-950'
                }`}
              >
                {renderWireIcon(wt, activeColor, 'h-5 w-7')}
              </button>
            );
          })}

        {entries.map((entry) => {
          const tool: ActiveTool = {
            kind: 'place_component',
            componentType: entry.spec.type,
          };
          const isActive = isToolMatch(activeTool, tool);
          const label = t(entry.labelKey);

          const showHover = (el: HTMLElement) => {
            const pos = computeAnchorPosition(el);
            setHovered({
              key: entry.spec.type,
              label,
              left: pos.left,
              top: pos.top,
              preview: (
                <svg
                  viewBox={entry.previewViewBox}
                  className="h-14 w-18"
                  preserveAspectRatio="xMidYMid meet"
                >
                  {entry.render({})}
                </svg>
              ),
              tool,
            });
          };

          return (
            <button
              key={entry.spec.type}
              type="button"
              aria-label={label}
              onClick={() => setActiveTool(tool)}
              onMouseEnter={(e) => showHover(e.currentTarget)}
              onFocus={(e) => showHover(e.currentTarget)}
              onBlur={() =>
                setHovered((cur) => (cur?.key === entry.spec.type ? null : cur))
              }
              className={`flex h-7 w-9 shrink-0 items-center justify-center rounded border px-1 transition-colors ${
                isActive
                  ? 'border-amber-600/80 bg-amber-50 text-amber-950 shadow-2xs'
                  : 'border-zinc-200 bg-zinc-50/70 text-zinc-700 hover:border-amber-500 hover:bg-amber-50 hover:text-amber-950 focus-visible:border-amber-500 focus-visible:bg-amber-50 focus-visible:text-amber-950'
              }`}
            >
              <svg
                viewBox={entry.previewViewBox}
                className="h-6 w-7"
                preserveAspectRatio="xMidYMid meet"
              >
                {entry.render({})}
              </svg>
            </button>
          );
        })}
      </div>

      {hovered && (
        <button
          type="button"
          title={hovered.label}
          aria-label={hovered.label}
          onClick={() => setActiveTool(hovered.tool)}
          onMouseLeave={() => setHovered(null)}
          style={{
            left: `${hovered.left}px`,
            top: `${hovered.top}px`,
            transform: 'translateX(-50%)',
          }}
          className={`fixed z-50 flex min-w-22 cursor-pointer flex-col items-center justify-center rounded border px-2.5 py-1.5 shadow-md ${
            isToolMatch(activeTool, hovered.tool)
              ? 'border-amber-600 bg-amber-100 text-amber-950'
              : 'border-amber-500 bg-amber-50 text-amber-950'
          }`}
        >
          {hovered.preview}
          <span className="mt-1.5 whitespace-nowrap text-[11.5px] leading-tight font-medium">
            {hovered.label}
          </span>
        </button>
      )}
    </>
  );
}
