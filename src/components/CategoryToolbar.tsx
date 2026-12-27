import type { ReactNode } from 'react';
import { CATALOG_CATEGORIES } from '../catalog/categories';
import { useTranslation } from '../i18n/useTranslation';
import { useUiStore, type CategoryId } from '../store/uiStore';
import { InstantTooltip, useInstantTooltip } from './InstantTooltip';
import { ScrollableToolbarRow } from './ScrollableToolbarRow';

function renderCategoryIcon(id: CategoryId): ReactNode {
  switch (id) {
    case 'power':
      return (
        <svg viewBox="0 0 20 20" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={1.5}>
          <circle cx={5} cy={5} r={2} stroke="#B91C1C" />
          <line x1={5} y1={7} x2={5} y2={16} stroke="#B91C1C" />
          <circle cx={10} cy={5} r={2} stroke="#B45309" />
          <line x1={10} y1={7} x2={10} y2={16} stroke="#B45309" />
          <circle cx={15} cy={5} r={2} stroke="#1D4ED8" />
          <line x1={15} y1={7} x2={15} y2={16} stroke="#1D4ED8" />
        </svg>
      );
    case 'fuses':
      return (
        <svg viewBox="0 0 20 20" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={1.5}>
          <line x1={10} y1={2} x2={10} y2={18} />
          <rect x={6.5} y={5.5} width={7} height={9} fill="white" />
          <line x1={10} y1={5.5} x2={10} y2={14.5} strokeWidth={1} />
        </svg>
      );
    case 'breakers':
      return (
        <svg viewBox="0 0 20 20" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={1.5}>
          <path d="M8 4l4 4M12 4L8 8" strokeWidth={1.2} />
          <line x1={10} y1={14} x2={10} y2={18} />
          <line x1={10} y1={14} x2={6} y2={6.5} />
        </svg>
      );
    case 'contactors':
      return (
        <svg viewBox="0 0 20 20" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={1.4}>
          <line x1={5} y1={2} x2={5} y2={6} />
          <line x1={5} y1={14} x2={5} y2={18} />
          <line x1={5} y1={14} x2={2.5} y2={6.5} />
          <line x1={10} y1={2} x2={10} y2={6} />
          <line x1={10} y1={14} x2={10} y2={18} />
          <line x1={10} y1={14} x2={7.5} y2={6.5} />
          <line x1={15} y1={2} x2={15} y2={6} />
          <line x1={15} y1={14} x2={15} y2={18} />
          <line x1={15} y1={14} x2={12.5} y2={6.5} />
          <line x1={3} y1={10} x2={14} y2={10} strokeDasharray="2 1.5" strokeWidth={1} />
        </svg>
      );
    case 'motors':
      return (
        <svg viewBox="0 0 20 20" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={1.4}>
          <circle cx={10} cy={11} r={6.5} fill="white" />
          <text x={10} y={14} textAnchor="middle" fontSize={8} fontWeight={700} fill="currentColor" stroke="none">
            M
          </text>
          <line x1={7} y1={2} x2={8} y2={5} />
          <line x1={10} y1={2} x2={10} y2={4.5} />
          <line x1={13} y1={2} x2={12} y2={5} />
        </svg>
      );
    case 'contacts':
      return (
        <svg viewBox="0 0 20 20" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={1.5}>
          <line x1={11} y1={2} x2={11} y2={6.5} />
          <line x1={11} y1={13.5} x2={11} y2={18} />
          <line x1={11} y1={13.5} x2={6.5} y2={7} />
        </svg>
      );
    case 'actuators':
      return (
        <svg viewBox="0 0 20 20" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={1.4}>
          <line x1={13} y1={2} x2={13} y2={6.5} />
          <line x1={13} y1={13.5} x2={13} y2={18} />
          <line x1={13} y1={13.5} x2={9} y2={7} />
          <line x1={4} y1={10} x2={11} y2={10} strokeDasharray="2 1.5" />
          <path d="M6 7H4v6h2" />
        </svg>
      );
    case 'coils':
      return (
        <svg viewBox="0 0 20 20" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={1.4}>
          <line x1={10} y1={2} x2={10} y2={6} />
          <line x1={10} y1={14} x2={10} y2={18} />
          <rect x={4} y={6} width={12} height={8} fill="white" />
        </svg>
      );
    case 'wires':
      return (
        <svg viewBox="0 0 20 20" className="h-6 w-6" fill="none" strokeWidth={1.8}>
          <line x1={3} y1={5} x2={17} y2={5} stroke="#B91C1C" />
          <line x1={3} y1={10} x2={17} y2={10} stroke="#2563EB" />
          <line x1={3} y1={15} x2={17} y2={15} stroke="#EAB308" />
          <line x1={3} y1={15} x2={17} y2={15} stroke="#16A34A" strokeDasharray="3.5 1.2" strokeLinecap="butt" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 20 20" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={1.3}>
          <rect x={3} y={4} width={14} height={12} rx={1.5} />
          <line x1={6} y1={10} x2={14} y2={10} />
        </svg>
      );
  }
}

export function CategoryToolbar() {
  const { t } = useTranslation();
  const activeCategory = useUiStore((s) => s.activeCategory);
  const setActiveCategory = useUiStore((s) => s.setActiveCategory);
  const { tooltip, show, hide } = useInstantTooltip();

  return (
    <>
      <ScrollableToolbarRow
        onScroll={hide}
        onMouseLeave={hide}
        className="h-10 border-b border-zinc-300 bg-zinc-100"
        innerClassName="gap-0.5 px-1.5"
      >
        {CATALOG_CATEGORIES.map((cat) => {
          const isActive = activeCategory === cat.id;
          const label = t(cat.labelKey);
          const tooltipText = cat.enabled
            ? label
            : `${label} — ${t('app.plannedForPhase', { phase: cat.plannedPhase ?? 5 })}`;

          return (
            <div key={cat.id} className="flex shrink-0 items-center">
              {cat.groupDividerBefore && (
                <div className="mx-1 h-6 w-px bg-zinc-300" />
              )}
              <span
                onMouseEnter={(e) => show(e.currentTarget, tooltipText)}
                onMouseLeave={hide}
                className="inline-flex"
              >
                <button
                  type="button"
                  disabled={!cat.enabled}
                  aria-pressed={isActive}
                  aria-label={tooltipText}
                  onFocus={(e) => show(e.currentTarget, tooltipText)}
                  onBlur={hide}
                  onClick={() => {
                    if (cat.enabled) {
                      setActiveCategory(isActive ? null : cat.id);
                    }
                  }}
                  className={`flex h-8 w-10 items-center justify-center rounded border transition-colors ${
                    !cat.enabled
                      ? 'cursor-not-allowed border-transparent text-zinc-400 opacity-55'
                      : isActive
                        ? 'border-amber-600/80 bg-amber-50 text-amber-950 shadow-2xs'
                        : 'border-transparent text-zinc-700 hover:border-zinc-300 hover:bg-white'
                  }`}
                >
                  {renderCategoryIcon(cat.id)}
                </button>
              </span>
            </div>
          );
        })}
      </ScrollableToolbarRow>
      <InstantTooltip tooltip={tooltip} />
    </>
  );
}
