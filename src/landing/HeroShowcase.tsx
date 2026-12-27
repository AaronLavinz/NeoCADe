import type { TranslationKey } from '../i18n';
import heroDemoGif from './assets/hero-demo.gif';

export interface PreviewImagePayload {
  readonly src: string;
  readonly alt: string;
  readonly caption: string;
}

interface HeroShowcaseProps {
  readonly t: (key: TranslationKey) => string;
  readonly onPreviewImage: (payload: PreviewImagePayload) => void;
}

export function HeroShowcase({ t, onPreviewImage }: HeroShowcaseProps) {
  const alt = t('landing.hero.showcaseAlt');
  const caption = t('landing.hero.showcaseCaption');

  return (
    <figure className="overflow-hidden rounded-2xl border border-zinc-300/90 bg-white shadow-2xl shadow-zinc-900/10">
      <button
        type="button"
        onClick={() =>
          onPreviewImage({
            src: heroDemoGif,
            alt,
            caption,
          })
        }
        aria-label={t('landing.hero.showcaseExpandAria')}
        className="group relative block w-full cursor-zoom-in bg-zinc-100 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-inset"
      >
        <img
          src={heroDemoGif}
          alt={alt}
          width={960}
          height={570}
          className="block h-auto w-full"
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
        <span>{caption}</span>
        <button
          type="button"
          onClick={() =>
            onPreviewImage({
              src: heroDemoGif,
              alt,
              caption,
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
  );
}
