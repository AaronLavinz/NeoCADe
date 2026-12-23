import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useTranslation } from '../i18n/useTranslation';

const ARROW_BUTTON_WIDTH_PX = 24;

interface ScrollableToolbarRowProps {
  readonly className?: string;
  readonly innerClassName?: string;
  readonly onScroll?: () => void;
  readonly onMouseLeave?: () => void;
  readonly resetScrollKey?: string | number | null;
  readonly children: ReactNode;
}

function getRealChildren(el: HTMLElement): HTMLElement[] {
  const result: HTMLElement[] = [];
  for (let i = 0; i < el.children.length; i += 1) {
    const child = el.children.item(i);
    if (child instanceof HTMLElement && !child.dataset.scrollSpacer) {
      result.push(child);
    }
  }
  return result;
}

export function ScrollableToolbarRow({
  className = '',
  innerClassName = '',
  onScroll,
  onMouseLeave,
  resetScrollKey,
  children,
}: ScrollableToolbarRowProps) {
  const { t } = useTranslation();
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const trailWidthRef = useRef(0);
  const pagingTargetRef = useRef<number | null>(null);
  const pagingTimerRef = useRef<number | null>(null);
  const [trailWidth, setTrailWidth] = useState(0);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const clearPagingGuard = useCallback(() => {
    pagingTargetRef.current = null;
    if (pagingTimerRef.current !== null) {
      window.clearTimeout(pagingTimerRef.current);
      pagingTimerRef.current = null;
    }
  }, []);

  const setTrail = useCallback((nextWidth: number) => {
    const clamped = Math.max(0, Math.ceil(nextWidth));
    if (clamped !== trailWidthRef.current) {
      trailWidthRef.current = clamped;
      setTrailWidth(clamped);
    }
  }, []);

  const updateScrollState = useCallback(() => {
    const el = scrollRef.current;
    if (!el) {
      setCanScrollLeft(false);
      setCanScrollRight(false);
      return;
    }
    const items = getRealChildren(el);
    const firstItem = items[0];
    const lastItem = items[items.length - 1];
    if (!firstItem || !lastItem) {
      setCanScrollLeft(false);
      setCanScrollRight(false);
      return;
    }
    const containerRect = el.getBoundingClientRect();
    const firstRect = firstItem.getBoundingClientRect();
    const lastRect = lastItem.getBoundingClientRect();

    setCanScrollLeft(el.scrollLeft > 1 || firstRect.left < containerRect.left - 1);
    setCanScrollRight(lastRect.right > containerRect.right + 1);
  }, []);

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) {
      return;
    }
    clearPagingGuard();
    el.scrollLeft = 0;
    setTrail(0);
    updateScrollState();
    const rafId = window.requestAnimationFrame(updateScrollState);
    return () => window.cancelAnimationFrame(rafId);
  }, [clearPagingGuard, resetScrollKey, setTrail, updateScrollState]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) {
      return;
    }

    const resizeObserver = new ResizeObserver(() => {
      updateScrollState();
    });
    resizeObserver.observe(el);

    const mutationObserver = new MutationObserver(() => {
      updateScrollState();
    });
    mutationObserver.observe(el, { childList: true });

    const handleWheel = (e: WheelEvent) => {
      const items = getRealChildren(el);
      const firstItem = items[0];
      const lastItem = items[items.length - 1];
      if (!firstItem || !lastItem) {
        return;
      }
      const containerRect = el.getBoundingClientRect();
      const hasOverflow =
        lastItem.getBoundingClientRect().right > containerRect.right + 1 ||
        el.scrollLeft > 1;
      if (!hasOverflow) {
        return;
      }
      if (e.deltaY === 0 || Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
        return;
      }
      e.preventDefault();
      clearPagingGuard();

      let delta = e.deltaY;
      if (e.deltaMode === WheelEvent.DOM_DELTA_LINE) {
        delta *= 16;
      } else if (e.deltaMode === WheelEvent.DOM_DELTA_PAGE) {
        delta *= el.clientWidth;
      }
      el.scrollLeft += delta;

      if (trailWidthRef.current > 0) {
        const style = window.getComputedStyle(el);
        const padRight = Number.parseFloat(style.paddingRight) || 0;
        const lastRightInScroll =
          el.scrollLeft + (lastItem.getBoundingClientRect().right - containerRect.left);
        const naturalMax = Math.max(0, lastRightInScroll + padRight - el.clientWidth);
        const nextTrail = Math.min(trailWidthRef.current, Math.max(0, el.scrollLeft - naturalMax));
        setTrail(nextTrail);
      }

      updateScrollState();
    };

    const handleScrollEnd = () => {
      clearPagingGuard();
      updateScrollState();
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    el.addEventListener('scrollend', handleScrollEnd);
    window.addEventListener('resize', updateScrollState);

    return () => {
      clearPagingGuard();
      resizeObserver.disconnect();
      mutationObserver.disconnect();
      el.removeEventListener('wheel', handleWheel);
      el.removeEventListener('scrollend', handleScrollEnd);
      window.removeEventListener('resize', updateScrollState);
    };
  }, [clearPagingGuard, setTrail, updateScrollState]);

  const animateScrollTo = useCallback(
    (targetLeft: number) => {
      const el = scrollRef.current;
      if (!el) {
        return;
      }
      clearPagingGuard();
      pagingTargetRef.current = targetLeft;
      pagingTimerRef.current = window.setTimeout(() => {
        clearPagingGuard();
      }, 700);
      el.scrollTo({ left: targetLeft, behavior: 'smooth' });
    },
    [clearPagingGuard]
  );

  const scrollByPage = useCallback(
    (direction: -1 | 1) => {
      const el = scrollRef.current;
      if (!el) {
        return;
      }
      const items = getRealChildren(el);
      if (items.length === 0) {
        return;
      }

      const style = window.getComputedStyle(el);
      const padLeft = Number.parseFloat(style.paddingLeft) || 0;
      const padRight = Number.parseFloat(style.paddingRight) || 0;
      const containerRect = el.getBoundingClientRect();

      if (direction === 1) {
        // Jump so the first element not fully visible on the right becomes the leftmost visible item.
        let targetIndex = items.findIndex((item) => {
          const rect = item.getBoundingClientRect();
          return rect.right > containerRect.right + 1;
        });
        if (targetIndex === -1) {
          return;
        }
        const targetItem = items[targetIndex];
        if (!targetItem) {
          return;
        }
        const targetRect = targetItem.getBoundingClientRect();
        // If a single wide item is already at the left edge, advance to the next item if possible.
        if (targetRect.left <= containerRect.left + padLeft + 1 && targetIndex < items.length - 1) {
          targetIndex += 1;
        }
        const nextItem = items[targetIndex];
        if (!nextItem) {
          return;
        }
        const nextRect = nextItem.getBoundingClientRect();
        const targetScrollLeft = Math.max(
          0,
          el.scrollLeft + (nextRect.left - containerRect.left) - padLeft
        );

        const lastItem = items[items.length - 1];
        const lastItemRightInScroll = lastItem
          ? el.scrollLeft + (lastItem.getBoundingClientRect().right - containerRect.left)
          : 0;
        // Reserve enough trailing space even if the right arrow button disappears on the last page.
        const maxPossibleClientWidth = el.clientWidth + ARROW_BUTTON_WIDTH_PX;
        const minNaturalMax = Math.max(
          0,
          lastItemRightInScroll + padRight - maxPossibleClientWidth
        );
        const neededTrail = Math.max(0, targetScrollLeft - minNaturalMax);

        if (neededTrail > trailWidthRef.current) {
          setTrail(neededTrail);
          window.requestAnimationFrame(() => {
            animateScrollTo(targetScrollLeft);
          });
          return;
        }

        animateScrollTo(targetScrollLeft);
        return;
      }

      // Direction === -1: jump back so the previous page ends right before the first visible item.
      const firstVisibleIndex = items.findIndex((item) => {
        const rect = item.getBoundingClientRect();
        return rect.right > containerRect.left + padLeft + 1;
      });
      if (firstVisibleIndex <= 0) {
        animateScrollTo(0);
        return;
      }

      const endIndex = firstVisibleIndex - 1;
      const endItem = items[endIndex];
      const firstItem = items[0];
      if (!endItem || !firstItem) {
        animateScrollTo(0);
        return;
      }

      const endRight = endItem.getBoundingClientRect().right;
      // On page 1 the left arrow disappears (freeing ARROW_BUTTON_WIDTH_PX if the right arrow is already visible).
      const page1ClientWidth = canScrollRight
        ? el.clientWidth + ARROW_BUTTON_WIDTH_PX
        : el.clientWidth;
      const page1UsableWidth = Math.max(1, page1ClientWidth - padLeft);
      if (endRight - firstItem.getBoundingClientRect().left <= page1UsableWidth + 1) {
        animateScrollTo(0);
        return;
      }

      // On intermediate pages both arrows are visible.
      const midPageClientWidth = canScrollRight
        ? el.clientWidth
        : Math.max(1, el.clientWidth - ARROW_BUTTON_WIDTH_PX);
      const midPageUsableWidth = Math.max(1, midPageClientWidth - padLeft);
      let startIndex = endIndex;
      while (startIndex > 0) {
        const candidate = items[startIndex - 1];
        if (!candidate) {
          break;
        }
        if (endRight - candidate.getBoundingClientRect().left > midPageUsableWidth + 1) {
          break;
        }
        startIndex -= 1;
      }

      const startItem = items[startIndex];
      if (!startItem || startIndex === 0) {
        animateScrollTo(0);
        return;
      }
      const targetScrollLeft = Math.max(
        0,
        el.scrollLeft + (startItem.getBoundingClientRect().left - containerRect.left) - padLeft
      );
      animateScrollTo(targetScrollLeft);
    },
    [animateScrollTo, canScrollRight, setTrail]
  );

  const handleScroll = useCallback(() => {
    const el = scrollRef.current;
    if (el && pagingTargetRef.current !== null) {
      if (Math.abs(el.scrollLeft - pagingTargetRef.current) < 2) {
        clearPagingGuard();
      }
    }
    if (el && trailWidthRef.current > 0 && pagingTargetRef.current === null) {
      const items = getRealChildren(el);
      const lastItem = items[items.length - 1];
      if (lastItem) {
        const style = window.getComputedStyle(el);
        const padRight = Number.parseFloat(style.paddingRight) || 0;
        const containerRect = el.getBoundingClientRect();
        const lastRightInScroll =
          el.scrollLeft + (lastItem.getBoundingClientRect().right - containerRect.left);
        const naturalMax = Math.max(0, lastRightInScroll + padRight - el.clientWidth);
        if (el.scrollLeft <= naturalMax + 1) {
          setTrail(0);
        }
      }
    }
    updateScrollState();
    onScroll?.();
  }, [clearPagingGuard, onScroll, setTrail, updateScrollState]);

  return (
    <div
      onMouseLeave={onMouseLeave}
      className={`flex items-stretch overflow-hidden select-none ${className}`}
    >
      {canScrollLeft && (
        <button
          type="button"
          aria-label={t('toolbar.scrollLeft')}
          title={t('toolbar.scrollLeft')}
          onClick={() => scrollByPage(-1)}
          className="flex w-6 shrink-0 items-center justify-center border-r border-amber-600/40 bg-amber-50/80 text-amber-700 transition-colors hover:bg-amber-100 hover:text-amber-900"
        >
          <svg
            viewBox="0 0 16 16"
            className="h-3.5 w-3.5"
            fill="none"
            stroke="currentColor"
            strokeWidth={2.2}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M10 3.5L5.5 8l4.5 4.5" />
          </svg>
        </button>
      )}

      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className={`neocade-no-scrollbar flex min-w-0 flex-1 items-center overflow-x-auto overflow-y-hidden ${innerClassName}`}
      >
        {children}
        {trailWidth > 0 && (
          <div
            data-scroll-spacer="true"
            aria-hidden="true"
            className="h-px shrink-0"
            style={{ width: `${trailWidth}px` }}
          />
        )}
      </div>

      {canScrollRight && (
        <button
          type="button"
          aria-label={t('toolbar.scrollRight')}
          title={t('toolbar.scrollRight')}
          onClick={() => scrollByPage(1)}
          className="flex w-6 shrink-0 items-center justify-center border-l border-amber-600/40 bg-amber-50/80 text-amber-700 transition-colors hover:bg-amber-100 hover:text-amber-900"
        >
          <svg
            viewBox="0 0 16 16"
            className="h-3.5 w-3.5"
            fill="none"
            stroke="currentColor"
            strokeWidth={2.2}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M6 3.5L10.5 8 6 12.5" />
          </svg>
        </button>
      )}
    </div>
  );
}
