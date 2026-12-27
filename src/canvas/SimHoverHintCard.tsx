import type { TranslationKey } from '../i18n';
import { useTranslation } from '../i18n/useTranslation';

/**
 * Standalone floating tooltip card for multi-action simulation hints
 * (e.g. Shift+Click on multipole fuses or momentary pushbuttons).
 *
 * Currently disconnected from SchematicCanvas / ComponentLayer to keep the
 * simulation canvas free of hover popups; kept ready to wire back in if needed.
 */
export const SIM_HOVER_HINT_DELAY_MS = 1000;

export type SimHoverHintKind =
  | { readonly kind: 'multipole_fuse'; readonly fusiblePoleCount: number }
  | { readonly kind: 'momentary_switch' };

export interface SimHoverHintPayload {
  readonly element: Element;
  readonly tag: string;
  readonly labelKey: TranslationKey;
  readonly hint: SimHoverHintKind;
}

export interface SimHoverCardState {
  readonly left: number;
  readonly top: number;
  readonly alignLeft: boolean;
  readonly tag: string;
  readonly labelKey: TranslationKey;
  readonly hint: SimHoverHintKind;
}

export function buildSimHoverCardState(
  payload: SimHoverHintPayload,
  viewportWidth: number = window.innerWidth
): SimHoverCardState {
  const rect = payload.element.getBoundingClientRect();
  const estimatedWidth = 240;
  const alignLeft = rect.right + 10 + estimatedWidth > viewportWidth - 12;
  return {
    left: alignLeft ? rect.left - 10 : rect.right + 10,
    top: rect.top + rect.height / 2,
    alignLeft,
    tag: payload.tag,
    labelKey: payload.labelKey,
    hint: payload.hint,
  };
}

interface SimHoverHintCardProps {
  readonly card: SimHoverCardState;
}

export function SimHoverHintCard({ card }: SimHoverHintCardProps) {
  const { t } = useTranslation();

  return (
    <div
      role="tooltip"
      style={{
        left: `${card.left}px`,
        top: `${card.top}px`,
        transform: card.alignLeft
          ? 'translate(-100%, -50%)'
          : 'translateY(-50%)',
      }}
      className="pointer-events-none fixed z-50 rounded-md border border-slate-200 bg-white/95 px-3.5 py-2.5 text-slate-800 shadow-lg backdrop-blur-sm"
    >
      <div className="text-[13px] leading-snug font-semibold text-slate-900">
        {`${card.tag} (${t(card.labelKey)})`}
      </div>
      <ul className="mt-1 space-y-0.5 text-[12px] leading-snug text-slate-600">
        {card.hint.kind === 'multipole_fuse' ? (
          <>
            <li className="flex items-center gap-1.5 whitespace-nowrap">
              <span className="inline-block h-1 w-1 rounded-full bg-slate-400" />
              <span>{t('simBar.fuseHintClickPole')}</span>
            </li>
            <li className="flex items-center gap-1.5 whitespace-nowrap">
              <span className="inline-block h-1 w-1 rounded-full bg-slate-400" />
              <span>
                {t('simBar.fuseHintShiftAll', {
                  poles: String(card.hint.fusiblePoleCount),
                })}
              </span>
            </li>
          </>
        ) : (
          <>
            <li className="flex items-center gap-1.5 whitespace-nowrap">
              <span className="inline-block h-1 w-1 rounded-full bg-slate-400" />
              <span>{t('simBar.momentaryHintHold')}</span>
            </li>
            <li className="flex items-center gap-1.5 whitespace-nowrap">
              <span className="inline-block h-1 w-1 rounded-full bg-slate-400" />
              <span>{t('simBar.momentaryHintShiftLatch')}</span>
            </li>
          </>
        )}
      </ul>
    </div>
  );
}
