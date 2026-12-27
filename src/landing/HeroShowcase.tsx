import { useState } from 'react';
import type { TranslationKey } from '../i18n';
import heroStarDeltaSim from './assets/hero-star-delta-sim.webp';
import heroEditor from './assets/hero-editor.webp';
import heroDirectStartFault from './assets/hero-direct-start-fault.webp';

export interface PreviewImagePayload {
  readonly src: string;
  readonly alt: string;
  readonly caption: string;
}

type ShowcaseTabId = 'sim' | 'edit' | 'fault';

interface ShowcaseSlide {
  readonly id: ShowcaseTabId;
  readonly src: string;
  readonly tabKey: TranslationKey;
  readonly altKey: TranslationKey;
  readonly captionKey: TranslationKey;
  readonly dotClass?: string;
}

const SLIDES: readonly ShowcaseSlide[] = [
  {
    id: 'sim',
    src: heroStarDeltaSim,
    tabKey: 'landing.hero.showcaseTabSim',
    altKey: 'landing.hero.showcaseAltSim',
    captionKey: 'landing.hero.showcaseCaptionSim',
    dotClass: 'bg-emerald-400 neocade-sim-dot',
  },
  {
    id: 'edit',
    src: heroEditor,
    tabKey: 'landing.hero.showcaseTabEdit',
    altKey: 'landing.hero.showcaseAltEdit',
    captionKey: 'landing.hero.showcaseCaptionEdit',
  },
  {
    id: 'fault',
    src: heroDirectStartFault,
    tabKey: 'landing.hero.showcaseTabFault',
    altKey: 'landing.hero.showcaseAltFault',
    captionKey: 'landing.hero.showcaseCaptionFault',
    dotClass: 'bg-amber-400',
  },
];

interface HeroShowcaseProps {
  readonly t: (key: TranslationKey) => string;
  readonly onPreviewImage: (payload: PreviewImagePayload) => void;
}

export function HeroShowcase({ t, onPreviewImage }: HeroShowcaseProps) {
  const [activeId, setActiveId] = useState<ShowcaseTabId>('sim');
  const activeSlide = SLIDES.find((slide) => slide.id === activeId) ?? SLIDES[0]!;
  const activeAlt = t(activeSlide.altKey);
  const activeCaption = t(activeSlide.captionKey);

  return (
    <div className="space-y-3">
      {/* Interactive screenshot selector */}
      <div
        role="tablist"
        aria-label={t('landing.hero.showcaseTabsLabel')}
        className="flex flex-wrap items-center gap-2"
      >
        {SLIDES.map((slide) => {
          const isActive = slide.id === activeSlide.id;
          return (
            <button
              key={slide.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveId(slide.id)}
              className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                isActive
                  ? 'border-zinc-900 bg-zinc-900 text-white shadow-xs'
                  : 'border-zinc-300 bg-white text-zinc-700 hover:border-zinc-400 hover:bg-zinc-100'
              }`}
            >
              {slide.dotClass && (
                <span className={`h-2 w-2 rounded-full ${slide.dotClass}`} aria-hidden="true" />
              )}
              <span>{t(slide.tabKey)}</span>
            </button>
          );
        })}
      </div>

      {/* Real app screenshot frame */}
      <figure className="overflow-hidden rounded-2xl border border-zinc-300/90 bg-white shadow-2xl shadow-zinc-900/10">
        <button
          type="button"
          onClick={() =>
            onPreviewImage({
              src: activeSlide.src,
              alt: activeAlt,
              caption: activeCaption,
            })
          }
          aria-label={t('landing.hero.showcaseExpandAria')}
          className="group relative block w-full cursor-zoom-in bg-zinc-100 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-inset"
        >
          <img
            src={activeSlide.src}
            alt={activeAlt}
            width={1600}
            height={956}
            className="block h-auto w-full transition-transform duration-200 group-hover:scale-[1.005]"
            decoding="async"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-lg bg-zinc-900/85 px-2.5 py-1.5 text-xs font-medium text-white opacity-0 shadow-md backdrop-blur-xs transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
          >
            <svg
              viewBox="0 0 24 24"
              className="h-3.5 w-3.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
            </svg>
            <span>{t('landing.hero.showcaseExpand')}</span>
          </span>
        </button>

        <figcaption className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 bg-zinc-50 px-4 py-2.5 text-xs text-zinc-600">
          <span>{activeCaption}</span>
          <button
            type="button"
            onClick={() =>
              onPreviewImage({
                src: activeSlide.src,
                alt: activeAlt,
                caption: activeCaption,
              })
            }
            className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-zinc-300 bg-white px-2.5 py-1 font-medium text-zinc-800 transition-colors hover:border-zinc-400 hover:bg-zinc-100"
          >
            <svg
              viewBox="0 0 24 24"
              className="h-3.5 w-3.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
            </svg>
            <span>{t('landing.hero.showcaseExpand')}</span>
          </button>
        </figcaption>
      </figure>
    </div>
  );
}
