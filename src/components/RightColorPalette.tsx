import { useTranslation } from '../i18n/useTranslation';
import { useDocumentStore } from '../store/documentStore';
import { useUiStore } from '../store/uiStore';

const PALETTE_COLORS: readonly string[] = [
  '#111827',
  '#DC2626',
  '#B45309',
  '#15803D',
  '#2563EB',
  '#7C3AED',
  '#EAB308',
  '#64748B',
];

export function RightColorPalette() {
  const { t } = useTranslation();
  const activeColor = useUiStore((s) => s.activeColor);
  const strokeWidth = useUiStore((s) => s.strokeWidth);
  const dashedStroke = useUiStore((s) => s.dashedStroke);
  const setActiveColor = useUiStore((s) => s.setActiveColor);
  const setStrokeWidth = useUiStore((s) => s.setStrokeWidth);
  const toggleDashedStroke = useUiStore((s) => s.toggleDashedStroke);

  const handleSelectColor = (hex: string) => {
    setActiveColor(hex);
    const { selectedIds } = useUiStore.getState();
    if (selectedIds.length > 0) {
      useDocumentStore.getState().updateAnnotationsStyle(selectedIds, {
        color: hex,
        strokeColor: hex,
      });
    }
  };

  const handleSelectStrokeWidth = (w: 1 | 2 | 3) => {
    setStrokeWidth(w);
    const { selectedIds } = useUiStore.getState();
    if (selectedIds.length > 0) {
      useDocumentStore.getState().updateAnnotationsStyle(selectedIds, {
        strokeWidth: w,
      });
    }
  };

  const handleToggleDashed = () => {
    const nextDashed = !useUiStore.getState().dashedStroke;
    toggleDashedStroke();
    const { selectedIds } = useUiStore.getState();
    if (selectedIds.length > 0) {
      useDocumentStore.getState().updateAnnotationsStyle(selectedIds, {
        dashed: nextDashed,
      });
    }
  };

  return (
    <aside
      title={t('palette.title')}
      className="flex w-9 flex-col items-center gap-1 border-l border-zinc-300 bg-zinc-100 py-1.5 select-none"
    >
      {PALETTE_COLORS.map((hex) => {
        const selected = activeColor === hex;
        return (
          <button
            key={hex}
            type="button"
            title={hex}
            onClick={() => handleSelectColor(hex)}
            className={`h-5 w-5 rounded-xs border transition-transform ${
              selected
                ? 'scale-110 border-zinc-900 ring-1 ring-amber-600'
                : 'border-zinc-400 hover:scale-105'
            }`}
            style={{ backgroundColor: hex }}
          />
        );
      })}

      <div className="my-1 h-px w-6 bg-zinc-300" />

      {([1, 2, 3] as const).map((w) => {
        const key =
          w === 1
            ? 'palette.strokeThin'
            : w === 2
              ? 'palette.strokeMedium'
              : 'palette.strokeThick';
        return (
          <button
            key={w}
            type="button"
            title={t(key)}
            onClick={() => handleSelectStrokeWidth(w)}
            className={`flex h-6 w-7 items-center justify-center rounded border ${
              strokeWidth === w
                ? 'border-amber-600/80 bg-amber-50'
                : 'border-transparent hover:border-zinc-300 hover:bg-white'
            }`}
          >
            <svg viewBox="0 0 20 8" className="h-2 w-5">
              <line x1={2} y1={4} x2={18} y2={4} stroke="#111827" strokeWidth={w * 1.1} />
            </svg>
          </button>
        );
      })}

      <button
        type="button"
        title={t('palette.dashed')}
        onClick={handleToggleDashed}
        className={`flex h-6 w-7 items-center justify-center rounded border ${
          dashedStroke
            ? 'border-amber-600/80 bg-amber-50'
            : 'border-transparent hover:border-zinc-300 hover:bg-white'
        }`}
      >
        <svg viewBox="0 0 20 8" className="h-2 w-5">
          <line
            x1={2}
            y1={4}
            x2={18}
            y2={4}
            stroke="#111827"
            strokeWidth={1.6}
            strokeDasharray="3 2"
          />
        </svg>
      </button>
    </aside>
  );
}
