import { useEffect, type ReactNode } from 'react';
import { getCatalogEntriesByCategory } from '../catalog/registry';
import { useTranslation } from '../i18n/useTranslation';
import type { TranslationKey } from '../i18n';
import { useUiStore, type ActiveTool } from '../store/uiStore';
import { InstantTooltip, useInstantTooltip } from './InstantTooltip';
import { ScrollableToolbarRow } from './ScrollableToolbarRow';

interface WireToolItem {
  readonly id: string;
  readonly labelKey: TranslationKey;
  readonly tool: ActiveTool;
  readonly color: string;
  readonly secondaryColor?: string;
  readonly dash?: string;
  readonly triple?: boolean;
  readonly junction?: boolean;
  readonly customPalette?: boolean;
}

const WIRE_TOOLS: readonly WireToolItem[] = [
  { id: 'wire_phase', labelKey: 'symbols.wire_phase', tool: { kind: 'wire', style: 'PHASE' }, color: '#A0522D' },
  { id: 'wire_neutral', labelKey: 'symbols.wire_neutral', tool: { kind: 'wire', style: 'NEUTRAL' }, color: '#2563EB' },
  { id: 'wire_pe', labelKey: 'symbols.wire_pe', tool: { kind: 'wire', style: 'PE' }, color: '#16A34A', secondaryColor: '#EAB308', dash: '4.5 1.5' },
  { id: 'wire_dc_pos', labelKey: 'symbols.wire_dc_pos', tool: { kind: 'wire', style: 'DC_POS' }, color: '#DC2626' },
  { id: 'wire_dc_neg', labelKey: 'symbols.wire_dc_neg', tool: { kind: 'wire', style: 'DC_NEG' }, color: '#1E3A8A' },
  { id: 'wire_custom', labelKey: 'symbols.wire_custom', tool: { kind: 'wire', style: 'CUSTOM' }, color: '#D97706', customPalette: true },
  { id: 'wire_bus_3f', labelKey: 'symbols.wire_bus_3f', tool: { kind: 'wire', style: 'PHASE', bus3f: true }, color: '#A0522D', triple: true },
  { id: 'junction_node', labelKey: 'symbols.junction_node', tool: { kind: 'junction' }, color: '#111827', junction: true },
];

function renderWireIcon(wt: WireToolItem, activeColor: string): ReactNode {
  return (
    <svg viewBox="0 0 28 18" className="h-7 w-9" fill="none">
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
        <>
          {wt.secondaryColor && (
            <line
              x1={3}
              y1={9}
              x2={25}
              y2={9}
              stroke={wt.secondaryColor}
              strokeWidth={2}
            />
          )}
          <line
            x1={3}
            y1={9}
            x2={25}
            y2={9}
            stroke={wt.color}
            strokeWidth={2}
            strokeDasharray={wt.dash}
            strokeLinecap={wt.secondaryColor ? 'butt' : undefined}
          />
        </>
      )}
    </svg>
  );
}

export function SymbolSubToolbar() {
  const { t } = useTranslation();
  const activeCategory = useUiStore((s) => s.activeCategory);
  const activeTool = useUiStore((s) => s.activeTool);
  const activeColor = useUiStore((s) => s.activeColor);
  const setActiveTool = useUiStore((s) => s.setActiveTool);
  const { tooltip, show, hide } = useInstantTooltip();

  useEffect(() => {
    hide();
  }, [activeCategory, hide]);

  if (activeCategory === null) {
    return null;
  }

  const entries = getCatalogEntriesByCategory(activeCategory);

  return (
    <>
      <ScrollableToolbarRow
        onScroll={hide}
        onMouseLeave={hide}
        resetScrollKey={activeCategory}
        className="h-12 border-b border-zinc-300 bg-white"
        innerClassName="gap-1 px-2"
      >
        {activeCategory === 'wires' &&
          WIRE_TOOLS.map((wt) => {
            const isActive =
              (wt.tool.kind === 'junction' && activeTool.kind === 'junction') ||
              (wt.tool.kind === 'wire' &&
                activeTool.kind === 'wire' &&
                activeTool.style === wt.tool.style &&
                Boolean(activeTool.bus3f) === Boolean(wt.tool.bus3f));
            const label = t(wt.labelKey);

            return (
              <button
                key={wt.id}
                type="button"
                aria-label={label}
                onClick={() => setActiveTool(wt.tool)}
                onMouseEnter={(e) => show(e.currentTarget, label)}
                onMouseLeave={hide}
                onFocus={(e) => show(e.currentTarget, label)}
                onBlur={hide}
                className={`flex h-10 w-12 shrink-0 items-center justify-center rounded border px-1 transition-colors ${
                  isActive
                    ? 'border-amber-600/80 bg-amber-50 text-amber-950'
                    : 'border-zinc-200 bg-zinc-50/70 text-zinc-700 hover:border-zinc-400 hover:bg-zinc-100'
                }`}
              >
                {renderWireIcon(wt, activeColor)}
              </button>
            );
          })}

        {entries.map((entry) => {
          const isActive =
            activeTool.kind === 'place_component' &&
            activeTool.componentType === entry.spec.type;
          const label = t(entry.labelKey);

          return (
            <button
              key={entry.spec.type}
              type="button"
              aria-label={label}
              onClick={() =>
                setActiveTool({
                  kind: 'place_component',
                  componentType: entry.spec.type,
                })
              }
              onMouseEnter={(e) => show(e.currentTarget, label)}
              onMouseLeave={hide}
              onFocus={(e) => show(e.currentTarget, label)}
              onBlur={hide}
              className={`flex h-10 w-12 shrink-0 items-center justify-center rounded border px-1 transition-colors ${
                isActive
                  ? 'border-amber-600/80 bg-amber-50 text-amber-950'
                  : 'border-zinc-200 bg-zinc-50/70 text-zinc-700 hover:border-zinc-400 hover:bg-zinc-100'
              }`}
            >
              <svg
                viewBox={entry.previewViewBox}
                className="h-8 w-10"
                preserveAspectRatio="xMidYMid meet"
              >
                {entry.render({})}
              </svg>
            </button>
          );
        })}
      </ScrollableToolbarRow>
      <InstantTooltip tooltip={tooltip} />
    </>
  );
}
