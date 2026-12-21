import { useTranslation } from '../i18n/useTranslation';
import { useDocumentStore } from '../store/documentStore';
import { STROKE_WEIGHTS } from '../canvas/strokeWeight';
import type { StrokeWeight } from '../model/types';

interface StrokeWeightControlProps {
  readonly variant?: 'edit' | 'sim' | 'sim-paused';
}

const LINE_PREVIEW_WIDTH: Readonly<Record<StrokeWeight, number>> = {
  thin: 0.9,
  normal: 1.7,
  thick: 2.7,
};

const LABEL_KEY = {
  thin: 'toolbar.strokeWeightThin',
  normal: 'toolbar.strokeWeightNormal',
  thick: 'toolbar.strokeWeightThick',
} as const satisfies Record<StrokeWeight, string>;

export function StrokeWeightControl({
  variant = 'edit',
}: StrokeWeightControlProps) {
  const { t } = useTranslation();
  const strokeWeight = useDocumentStore((s) => s.document.strokeWeight);
  const setStrokeWeight = useDocumentStore((s) => s.setStrokeWeight);

  const containerBorder =
    variant === 'sim-paused'
      ? 'border-amber-400/80 bg-amber-50/70'
      : variant === 'sim'
        ? 'border-emerald-300 bg-emerald-50/70'
        : 'border-zinc-300 bg-white';

  const dividerClass =
    variant === 'sim-paused'
      ? 'divide-amber-300/80'
      : variant === 'sim'
        ? 'divide-emerald-200'
        : 'divide-zinc-200';

  return (
    <div
      role="group"
      aria-label={t('toolbar.strokeWeightGroup')}
      title={t('toolbar.strokeWeightGroup')}
      className={`inline-flex h-6 items-center overflow-hidden rounded border divide-x ${containerBorder} ${dividerClass}`}
    >
      {STROKE_WEIGHTS.map((level) => {
        const active = strokeWeight === level;
        const label = t(LABEL_KEY[level]);
        let btnClass: string;
        if (active) {
          btnClass =
            variant === 'sim-paused'
              ? 'bg-amber-200/90 text-amber-950'
              : variant === 'sim'
                ? 'bg-emerald-200/90 text-emerald-950'
                : 'bg-amber-50 text-amber-950';
        } else {
          btnClass =
            variant === 'sim-paused'
              ? 'text-amber-900/80 hover:bg-amber-100'
              : variant === 'sim'
                ? 'text-zinc-700 hover:bg-emerald-100/80'
                : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900';
        }

        return (
          <button
            key={level}
            type="button"
            aria-label={label}
            aria-pressed={active}
            title={label}
            onClick={() => setStrokeWeight(level)}
            className={`flex h-full w-6 items-center justify-center transition-colors ${btnClass}`}
          >
            <svg viewBox="0 0 16 10" className="h-2.5 w-3.5" aria-hidden="true">
              <line
                x1={1.5}
                y1={5}
                x2={14.5}
                y2={5}
                stroke="currentColor"
                strokeWidth={LINE_PREVIEW_WIDTH[level]}
                strokeLinecap="round"
              />
            </svg>
          </button>
        );
      })}
    </div>
  );
}
