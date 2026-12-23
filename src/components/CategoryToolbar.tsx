import { useState, type ReactNode } from 'react';
import { CATALOG_CATEGORIES } from '../catalog/categories';
import { useTranslation } from '../i18n/useTranslation';
import { useUiStore, type CategoryId } from '../store/uiStore';

function renderCategoryIcon(id: CategoryId, className: string): ReactNode {
  switch (id) {
    case 'power':
      return (
        <svg viewBox="0 0 20 20" className={className} fill="none" stroke="currentColor" strokeWidth={1.5}>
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
        <svg viewBox="0 0 20 20" className={className} fill="none" stroke="currentColor" strokeWidth={1.5}>
          <line x1={10} y1={2} x2={10} y2={18} />
          <rect x={6.5} y={5.5} width={7} height={9} fill="white" />
          <line x1={10} y1={5.5} x2={10} y2={14.5} strokeWidth={1} />
        </svg>
      );
    case 'breakers':
      return (
        <svg viewBox="0 0 20 20" className={className} fill="none" stroke="currentColor" strokeWidth={1.5}>
          <path d="M8 4l4 4M12 4L8 8" strokeWidth={1.2} />
          <line x1={10} y1={14} x2={10} y2={18} />
          <line x1={10} y1={14} x2={6} y2={6.5} />
        </svg>
      );
    case 'contactors':
      return (
        <svg viewBox="0 0 20 20" className={className} fill="none" stroke="currentColor" strokeWidth={1.4}>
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
        <svg viewBox="0 0 20 20" className={className} fill="none" stroke="currentColor" strokeWidth={1.4}>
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
        <svg viewBox="0 0 20 20" className={className} fill="none" stroke="currentColor" strokeWidth={1.5}>
          <line x1={11} y1={2} x2={11} y2={6.5} />
          <line x1={11} y1={13.5} x2={11} y2={18} />
          <line x1={11} y1={13.5} x2={6.5} y2={7} />
        </svg>
      );
    case 'actuators':
      return (
        <svg viewBox="0 0 20 20" className={className} fill="none" stroke="currentColor" strokeWidth={1.4}>
          <line x1={13} y1={2} x2={13} y2={6.5} />
          <line x1={13} y1={13.5} x2={13} y2={18} />
          <line x1={13} y1={13.5} x2={9} y2={7} />
          <line x1={4} y1={10} x2={11} y2={10} strokeDasharray="2 1.5" />
          <path d="M6 7H4v6h2" />
        </svg>
      );
    case 'coils':
      return (
        <svg viewBox="0 0 20 20" className={className} fill="none" stroke="currentColor" strokeWidth={1.4}>
          <line x1={10} y1={2} x2={10} y2={6} />
          <line x1={10} y1={14} x2={10} y2={18} />
          <rect x={4} y={6} width={12} height={8} fill="white" />
        </svg>
      );
    case 'wires':
      return (
        <svg viewBox="0 0 20 20" className={className} fill="none" strokeWidth={1.8}>
          <line x1={3} y1={5} x2={17} y2={5} stroke="#B91C1C" />
          <line x1={3} y1={10} x2={17} y2={10} stroke="#2563EB" />
          <line x1={3} y1={15} x2={17} y2={15} stroke="#16A34A" strokeDasharray="3 2" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 20 20" className={className} fill="none" stroke="currentColor" strokeWidth={1.3}>
          <rect x={3} y={4} width={14} height={12} rx={1.5} />
          <line x1={6} y1={10} x2={14} y2={10} />
        </svg>
      );
  }
}

interface HoveredCategory {
  readonly id: CategoryId;
  readonly label: string;
  readonly left: number;
  readonly top: number;
}

function computeAnchorPosition(el: HTMLElement): { readonly left: number; readonly top: number } {
  const rect = el.getBoundingClientRect();
  const centerX = rect.left + rect.width / 2;
  const clampedX = Math.max(96, Math.min(window.innerWidth - 96, centerX));
  return {
    left: clampedX,
    top: Math.max(0, rect.top - 2),
  };
}

export function CategoryToolbar() {
  const { t } = useTranslation();
  const activeCategory = useUiStore((s) => s.activeCategory);
  const setActiveCategory = useUiStore((s) => s.setActiveCategory);
  const [hovered, setHovered] = useState<HoveredCategory | null>(null);

  const handleSelectCategory = (id: CategoryId) => {
    const isCurrentlyActive = useUiStore.getState().activeCategory === id;
    setActiveCategory(isCurrentlyActive ? null : id);
    if (isCurrentlyActive) {
      setHovered(null);
    }
  };

  return (
    <>
      <div
        onScroll={() => setHovered(null)}
        className="flex h-9 items-center gap-1 overflow-x-auto border-b border-zinc-300 bg-zinc-100 px-2 select-none"
      >
        {CATALOG_CATEGORIES.map((cat) => {
          const isActive = activeCategory === cat.id;
          const label = t(cat.labelKey);
          const tooltip = cat.enabled
            ? label
            : `${label} — ${t('app.plannedForPhase', { phase: cat.plannedPhase ?? 5 })}`;

          const showHover = (el: HTMLElement) => {
            if (!cat.enabled) {
              return;
            }
            const pos = computeAnchorPosition(el);
            setHovered({
              id: cat.id,
              label,
              left: pos.left,
              top: pos.top,
            });
          };

          return (
            <div key={cat.id} className="flex shrink-0 items-center">
              {cat.groupDividerBefore && (
                <div className="mx-1 h-5 w-px bg-zinc-300" />
              )}
              <button
                type="button"
                disabled={!cat.enabled}
                aria-pressed={isActive}
                aria-label={tooltip}
                title={tooltip}
                onClick={() => {
                  if (cat.enabled) {
                    handleSelectCategory(cat.id);
                  }
                }}
                onMouseEnter={(e) => showHover(e.currentTarget)}
                onFocus={(e) => showHover(e.currentTarget)}
                onBlur={() =>
                  setHovered((cur) => (cur?.id === cat.id ? null : cur))
                }
                className={`flex h-7 w-9 shrink-0 items-center justify-center rounded border px-1 transition-colors ${
                  !cat.enabled
                    ? 'cursor-not-allowed border-zinc-200/70 bg-zinc-50/40 text-zinc-400 opacity-55'
                    : isActive
                      ? 'border-amber-600/80 bg-amber-50 text-amber-950 shadow-2xs'
                      : 'border-zinc-200 bg-zinc-50/70 text-zinc-700 hover:border-amber-500 hover:bg-amber-50 hover:text-amber-950 focus-visible:border-amber-500 focus-visible:bg-amber-50 focus-visible:text-amber-950'
                }`}
              >
                {renderCategoryIcon(cat.id, 'h-5 w-5')}
              </button>
            </div>
          );
        })}
      </div>

      {hovered && (
        <button
          type="button"
          title={hovered.label}
          aria-label={hovered.label}
          onClick={() => handleSelectCategory(hovered.id)}
          onMouseLeave={() => setHovered(null)}
          style={{
            left: `${hovered.left}px`,
            top: `${hovered.top}px`,
            transform: 'translateX(-50%)',
          }}
          className={`fixed z-50 flex min-w-24 cursor-pointer flex-col items-center justify-center rounded border px-2.5 py-1.5 shadow-md ${
            activeCategory === hovered.id
              ? 'border-amber-600 bg-amber-100 text-amber-950'
              : 'border-amber-500 bg-amber-50 text-amber-950'
          }`}
        >
          {renderCategoryIcon(hovered.id, 'h-10 w-10')}
          <span className="mt-1 whitespace-nowrap text-[10px] leading-tight font-medium">
            {hovered.label}
          </span>
        </button>
      )}
    </>
  );
}
