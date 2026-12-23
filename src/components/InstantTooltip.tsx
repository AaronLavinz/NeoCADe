import { useCallback, useState } from 'react';

export interface InstantTooltipState {
  readonly text: string;
  readonly left: number;
  readonly top: number;
}

export function useInstantTooltip() {
  const [tooltip, setTooltip] = useState<InstantTooltipState | null>(null);

  const show = useCallback((el: HTMLElement, text: string) => {
    const rect = el.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const clampedX = Math.max(64, Math.min(window.innerWidth - 64, centerX));
    setTooltip({
      text,
      left: clampedX,
      top: rect.bottom + 4,
    });
  }, []);

  const hide = useCallback(() => {
    setTooltip(null);
  }, []);

  return { tooltip, show, hide };
}

export function InstantTooltip({ tooltip }: { readonly tooltip: InstantTooltipState | null }) {
  if (!tooltip) {
    return null;
  }

  return (
    <div
      role="tooltip"
      style={{
        left: `${tooltip.left}px`,
        top: `${tooltip.top}px`,
        transform: 'translateX(-50%)',
      }}
      className="pointer-events-none fixed z-50 rounded border border-zinc-700 bg-zinc-700 px-2 py-1 text-[15px] leading-tight font-medium whitespace-nowrap text-white"
    >
      {tooltip.text}
    </div>
  );
}
