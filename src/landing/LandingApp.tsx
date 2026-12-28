import { Fragment, useEffect, useState } from 'react';
import {
  loadInitialLocale,
  persistLocale,
  translate,
  type Locale,
  type TranslationKey,
} from '../i18n';
import { SHORTCUT_SECTIONS } from '../i18n/shortcuts';
import { HeroShowcase, type PreviewImagePayload } from './HeroShowcase';
import editingElasticGif from './assets/editing-elastic.gif';
import editingDuplicateGif from './assets/editing-duplicate.gif';
import editingWireResizeGif from './assets/editing-wire-resize.gif';
import editingHistoryGif from './assets/editing-history.gif';
import editingMultiselectGif from './assets/editing-multiselect.gif';
import editingNavigationGif from './assets/editing-navigation.gif';
import simSingleFuseGif from './assets/sim-single-fuse.gif';
import simMotorStarGif from './assets/sim-motor-star.gif';
import simMotorDeltaGif from './assets/sim-motor-delta.gif';
import simTrackersGif from './assets/sim-trackers.gif';
import fullLogoUrl from '../assets/logo_completo.svg';

const GITHUB_URL = 'https://github.com/AaronLavinz/NeoCADe';
const GITHUB_ISSUES_URL = 'https://github.com/AaronLavinz/NeoCADe/issues/new';

interface EditingCard {
  readonly id: 'elastic' | 'duplicate' | 'resize' | 'history' | 'multiselect' | 'navigation';
  readonly gif: string;
  readonly width: number;
  readonly height: number;
  readonly durationMs: number;
  readonly titleKey: TranslationKey;
  readonly descKey: TranslationKey;
  readonly shortcutKey: TranslationKey;
  readonly figureBadgeKey: TranslationKey;
  readonly figureAltKey: TranslationKey;
  readonly figureCaptionKey: TranslationKey;
}

const EDITING_CARDS: readonly EditingCard[] = [
  {
    id: 'elastic',
    gif: editingElasticGif,
    width: 640,
    height: 640,
    durationMs: 7300,
    titleKey: 'landing.editing.elastic.title',
    descKey: 'landing.editing.elastic.desc',
    shortcutKey: 'landing.editing.elastic.shortcut',
    figureBadgeKey: 'landing.editing.elastic.figureBadge',
    figureAltKey: 'landing.editing.elastic.figureAlt',
    figureCaptionKey: 'landing.editing.elastic.figureCaption',
  },
  {
    id: 'duplicate',
    gif: editingDuplicateGif,
    width: 640,
    height: 640,
    durationMs: 9500,
    titleKey: 'landing.editing.duplicate.title',
    descKey: 'landing.editing.duplicate.desc',
    shortcutKey: 'landing.editing.duplicate.shortcut',
    figureBadgeKey: 'landing.editing.duplicate.figureBadge',
    figureAltKey: 'landing.editing.duplicate.figureAlt',
    figureCaptionKey: 'landing.editing.duplicate.figureCaption',
  },
  {
    id: 'resize',
    gif: editingWireResizeGif,
    width: 640,
    height: 640,
    durationMs: 8700,
    titleKey: 'landing.editing.resize.title',
    descKey: 'landing.editing.resize.desc',
    shortcutKey: 'landing.editing.resize.shortcut',
    figureBadgeKey: 'landing.editing.resize.figureBadge',
    figureAltKey: 'landing.editing.resize.figureAlt',
    figureCaptionKey: 'landing.editing.resize.figureCaption',
  },
  {
    id: 'history',
    gif: editingHistoryGif,
    width: 640,
    height: 640,
    durationMs: 11500,
    titleKey: 'landing.editing.history.title',
    descKey: 'landing.editing.history.desc',
    shortcutKey: 'landing.editing.history.shortcut',
    figureBadgeKey: 'landing.editing.history.figureBadge',
    figureAltKey: 'landing.editing.history.figureAlt',
    figureCaptionKey: 'landing.editing.history.figureCaption',
  },
  {
    id: 'multiselect',
    gif: editingMultiselectGif,
    width: 640,
    height: 640,
    durationMs: 11400,
    titleKey: 'landing.editing.multiselect.title',
    descKey: 'landing.editing.multiselect.desc',
    shortcutKey: 'landing.editing.multiselect.shortcut',
    figureBadgeKey: 'landing.editing.multiselect.figureBadge',
    figureAltKey: 'landing.editing.multiselect.figureAlt',
    figureCaptionKey: 'landing.editing.multiselect.figureCaption',
  },
  {
    id: 'navigation',
    gif: editingNavigationGif,
    width: 640,
    height: 640,
    durationMs: 9100,
    titleKey: 'landing.editing.navigation.title',
    descKey: 'landing.editing.navigation.desc',
    shortcutKey: 'landing.editing.navigation.shortcut',
    figureBadgeKey: 'landing.editing.navigation.figureBadge',
    figureAltKey: 'landing.editing.navigation.figureAlt',
    figureCaptionKey: 'landing.editing.navigation.figureCaption',
  },
];

interface NavigationModeCard {
  readonly id: 'modern' | 'classic';
  readonly titleKey: TranslationKey;
  readonly badgeKey: TranslationKey;
  readonly shortcutKey: TranslationKey;
  readonly descKey: TranslationKey;
}

const NAVIGATION_MODE_CARDS: readonly NavigationModeCard[] = [
  {
    id: 'modern',
    titleKey: 'landing.editing.navModern.title',
    badgeKey: 'landing.editing.navModern.badge',
    shortcutKey: 'landing.editing.navModern.shortcut',
    descKey: 'landing.editing.navModern.desc',
  },
  {
    id: 'classic',
    titleKey: 'landing.editing.navClassic.title',
    badgeKey: 'landing.editing.navClassic.badge',
    shortcutKey: 'landing.editing.navClassic.shortcut',
    descKey: 'landing.editing.navClassic.desc',
  },
];

interface FeatureItem {
  readonly id: 'iec' | 'cad' | 'share' | 'pwa' | 'export' | 'classroom';
  readonly titleKey: TranslationKey;
  readonly descKey: TranslationKey;
}

const FEATURES: readonly FeatureItem[] = [
  { id: 'iec', titleKey: 'landing.features.iec.title', descKey: 'landing.features.iec.desc' },
  { id: 'cad', titleKey: 'landing.features.cad.title', descKey: 'landing.features.cad.desc' },
  { id: 'share', titleKey: 'landing.features.share.title', descKey: 'landing.features.share.desc' },
  { id: 'pwa', titleKey: 'landing.features.pwa.title', descKey: 'landing.features.pwa.desc' },
  { id: 'export', titleKey: 'landing.features.export.title', descKey: 'landing.features.export.desc' },
  {
    id: 'classroom',
    titleKey: 'landing.features.classroom.title',
    descKey: 'landing.features.classroom.desc',
  },
];

interface ComparisonRow {
  readonly aspectKey: TranslationKey;
  readonly classicKey: TranslationKey;
  readonly neocadeKey: TranslationKey;
}

const COMPARISON_ROWS: readonly ComparisonRow[] = [
  {
    aspectKey: 'landing.comparison.row1.aspect',
    classicKey: 'landing.comparison.row1.classic',
    neocadeKey: 'landing.comparison.row1.neocade',
  },
  {
    aspectKey: 'landing.comparison.row2.aspect',
    classicKey: 'landing.comparison.row2.classic',
    neocadeKey: 'landing.comparison.row2.neocade',
  },
  {
    aspectKey: 'landing.comparison.row3.aspect',
    classicKey: 'landing.comparison.row3.classic',
    neocadeKey: 'landing.comparison.row3.neocade',
  },
  {
    aspectKey: 'landing.comparison.row4.aspect',
    classicKey: 'landing.comparison.row4.classic',
    neocadeKey: 'landing.comparison.row4.neocade',
  },
  {
    aspectKey: 'landing.comparison.row5.aspect',
    classicKey: 'landing.comparison.row5.classic',
    neocadeKey: 'landing.comparison.row5.neocade',
  },
  {
    aspectKey: 'landing.comparison.row6.aspect',
    classicKey: 'landing.comparison.row6.classic',
    neocadeKey: 'landing.comparison.row6.neocade',
  },
];

interface FaqItem {
  readonly qKey: TranslationKey;
  readonly aKey: TranslationKey;
}

const FAQ_ITEMS: readonly FaqItem[] = [
  { qKey: 'landing.faq.q1.question', aKey: 'landing.faq.q1.answer' },
  { qKey: 'landing.faq.q2.question', aKey: 'landing.faq.q2.answer' },
  { qKey: 'landing.faq.q3.question', aKey: 'landing.faq.q3.answer' },
  { qKey: 'landing.faq.q4.question', aKey: 'landing.faq.q4.answer' },
  { qKey: 'landing.faq.q5.question', aKey: 'landing.faq.q5.answer' },
];

function GitHubIcon({ className = 'h-4 w-4' }: { readonly className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M12 0.297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
    </svg>
  );
}

function EditingIcon({ id }: { readonly id: EditingCard['id'] }) {
  switch (id) {
    case 'elastic':
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 9V5h4M19 15v4h-4" />
          <path d="M5 5l6 6M13 13l6 6" />
          <rect x="9" y="9" width="6" height="6" rx="1" />
        </svg>
      );
    case 'duplicate':
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <rect x="8" y="8" width="12" height="12" rx="2" />
          <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
          <path d="M14 11v6M11 14h6" />
        </svg>
      );
    case 'resize':
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M8 12h8" />
          <circle cx="5" cy="12" r="3" />
          <circle cx="19" cy="12" r="3" />
        </svg>
      );
    case 'history':
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 10h11a5 5 0 0 1 0 10H9" />
          <path d="M7 6 3 10l4 4" />
        </svg>
      );
    case 'multiselect':
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 3H3v2M3 9v2M3 15v2M3 19v2h2M9 3h2M15 3h2M19 3h2v2M21 9v2M21 15v2M21 19v2h-2M9 21h2M15 21h2" />
          <rect x="7" y="7" width="4" height="4" rx="0.5" />
          <rect x="13" y="13" width="4" height="4" rx="0.5" />
        </svg>
      );
    case 'navigation':
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="11" cy="11" r="6" />
          <path d="m20 20-4.35-4.35" />
          <path d="M11 8v6M8 11h6" />
        </svg>
      );
  }
}

function NavigationCardIcon({ id }: { readonly id: NavigationModeCard['id'] }) {
  switch (id) {
    case 'modern':
      return (
        <svg
          viewBox="0 0 24 24"
          className="h-5 w-5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="6" y="3" width="12" height="18" rx="6" />
          <path d="M12 7v4" />
        </svg>
      );
    case 'classic':
      return (
        <svg
          viewBox="0 0 24 24"
          className="h-5 w-5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="3" y="4" width="18" height="16" rx="2.5" />
          <path d="M3 15h18" />
          <path d="M12 15v5" />
        </svg>
      );
  }
}

function FeatureIcon({ id }: { readonly id: FeatureItem['id'] }) {
  switch (id) {
    case 'iec':
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 6h16M4 18h16M8 6v4l4 4v4M16 6v12" />
        </svg>
      );
    case 'cad':
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" />
          <path d="M14 3v6h6M8 14h8M13 11l3 3-3 3" />
        </svg>
      );
    case 'share':
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M10 13a5 5 0 0 0 7.54.54l2.92-2.92a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
          <path d="M14 11a5 5 0 0 0-7.54-.54l-2.92 2.92a5 5 0 0 0 7.07 7.07l1.71-1.71" />
        </svg>
      );
    case 'pwa':
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="4" width="18" height="12" rx="2" />
          <path d="M8 20h8M12 16v4M12 8v5M9.5 10.5 12 13l2.5-2.5" />
        </svg>
      );
    case 'export':
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 9V2h12v7" />
          <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
          <rect x="6" y="14" width="12" height="8" />
        </svg>
      );
    case 'classroom':
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18" />
          <circle cx="12" cy="12" r="9" />
        </svg>
      );
  }
}

export function LandingApp() {
  const [locale, setLocaleState] = useState<Locale>(() => loadInitialLocale());
  const [preview, setPreview] = useState<PreviewImagePayload | null>(null);
  const [activeEditingId, setActiveEditingId] = useState<EditingCard['id']>('elastic');
  const [editingCycleNonce, setEditingCycleNonce] = useState(0);

  const activeEditingCard =
    EDITING_CARDS.find((card) => card.id === activeEditingId) ?? EDITING_CARDS[0]!;

  const selectEditingCard = (id: EditingCard['id']) => {
    setActiveEditingId(id);
    setEditingCycleNonce((n) => n + 1);
  };

  useEffect(() => {
    if (preview) {
      return;
    }
    const timer = window.setTimeout(() => {
      const idx = EDITING_CARDS.findIndex((card) => card.id === activeEditingId);
      const next = EDITING_CARDS[(idx + 1) % EDITING_CARDS.length] ?? EDITING_CARDS[0]!;
      setActiveEditingId(next.id);
      setEditingCycleNonce((n) => n + 1);
    }, activeEditingCard.durationMs);
    return () => window.clearTimeout(timer);
  }, [activeEditingId, activeEditingCard.durationMs, editingCycleNonce, preview]);

  const appUrl = `${import.meta.env.BASE_URL}app/`;

  const t = (key: TranslationKey, params?: Readonly<Record<string, string | number>>) =>
    translate(locale, key, params);

  const setLocale = (next: Locale) => {
    persistLocale(next);
    setLocaleState(next);
  };

  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = translate(locale, 'landing.meta.title');
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) {
      metaDesc.setAttribute('content', translate(locale, 'landing.meta.description'));
    }
  }, [locale]);

  useEffect(() => {
    if (!preview) {
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPreview(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [preview]);

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b-2 border-amber-600/80 bg-zinc-900 text-zinc-100 shadow-sm">
        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <a
            href="#"
            className="flex shrink-0 items-center transition-opacity hover:opacity-90"
            aria-label="NeoCADe"
          >
            <img src={fullLogoUrl} alt="NeoCADe" className="h-14 w-auto rounded-lg" />
          </a>

          <nav className="hidden items-center gap-6 text-sm font-medium text-zinc-300 lg:flex">
            <a href="#editing" className="transition-colors hover:text-white">
              {t('landing.nav.editing')}
            </a>
            <a href="#simulation" className="transition-colors hover:text-white">
              {t('landing.nav.simulation')}
            </a>
            <a href="#features" className="transition-colors hover:text-white">
              {t('landing.nav.features')}
            </a>
            <a href="#comparison" className="transition-colors hover:text-white">
              {t('landing.nav.comparison')}
            </a>
            <a href="#shortcuts" className="transition-colors hover:text-white">
              {t('landing.nav.shortcuts')}
            </a>
            <a href="#faq" className="transition-colors hover:text-white">
              {t('landing.nav.faq')}
            </a>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setLocale(locale === 'es' ? 'en' : 'es')}
              aria-label={t('landing.nav.languageLabel')}
              className="inline-flex h-9 items-center rounded-lg border border-zinc-700 bg-zinc-800/80 px-2.5 font-mono text-xs font-semibold text-zinc-200 transition-colors hover:border-zinc-500 hover:bg-zinc-800 hover:text-white"
            >
              {locale === 'es' ? 'ES / EN' : 'EN / ES'}
            </button>

            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden h-9 items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800/80 px-3 text-sm font-medium text-zinc-200 transition-colors hover:border-zinc-500 hover:bg-zinc-800 hover:text-white sm:inline-flex"
            >
              <GitHubIcon className="h-4 w-4 shrink-0" />
              <span>{t('landing.nav.github')}</span>
            </a>

            <a
              href={appUrl}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#D97706] px-3.5 text-sm font-semibold text-zinc-950 shadow-sm transition-colors hover:bg-amber-500"
            >
              <span>{t('landing.nav.openApp')}</span>
              <span aria-hidden="true">→</span>
            </a>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="cad-grid-bg relative border-b border-zinc-200/80 py-14 sm:py-20">
          <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-5">
              <div className="inline-flex items-center gap-2 rounded-full border border-amber-600/25 bg-amber-50 px-3 py-1 font-mono text-xs font-semibold text-amber-800">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-600" />
                {t('landing.hero.badge')}
              </div>

              <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-zinc-950 sm:text-5xl sm:leading-[1.08]">
                {t('landing.hero.title')}
              </h1>

              <p className="mt-5 text-base leading-relaxed text-zinc-600 sm:text-lg">
                {t('landing.hero.subtitle')}
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <a
                  href={appUrl}
                  className="inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-6 py-3.5 text-sm font-semibold text-white shadow-md shadow-zinc-900/15 transition-all hover:bg-zinc-800"
                >
                  <span>{t('landing.hero.ctaPrimary')}</span>
                  <span aria-hidden="true">→</span>
                </a>

                <a
                  href={GITHUB_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl border border-zinc-300 bg-white px-5 py-3.5 text-sm font-semibold text-zinc-800 transition-colors hover:border-zinc-400 hover:bg-zinc-100"
                >
                  <GitHubIcon className="h-4 w-4 shrink-0" />
                  <span>{t('landing.hero.ctaSecondary')}</span>
                </a>
              </div>

              <ul className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium text-zinc-600 sm:text-sm">
                <li className="inline-flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                  {t('landing.hero.metaOffline')}
                </li>
                <li className="inline-flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-600" />
                  {t('landing.hero.metaStandards')}
                </li>
                <li className="inline-flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-zinc-700" />
                  {t('landing.hero.metaCad')}
                </li>
              </ul>
            </div>

            <div className="lg:col-span-7">
              <HeroShowcase t={t} onPreviewImage={setPreview} />
            </div>
          </div>
        </section>

        {/* Editing Improvements */}
        <section id="editing" className="border-b border-zinc-200/80 bg-white py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="font-mono text-xs font-bold tracking-wider text-amber-700 uppercase">
                {t('landing.editing.eyebrow')}
              </p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-zinc-950 sm:text-4xl">
                {t('landing.editing.title')}
              </h2>
              <p className="mt-3 text-base text-zinc-600">
                {t('landing.editing.subtitle')}
              </p>
            </div>

            <div className="mt-12 grid items-stretch gap-8 lg:grid-cols-12">
              <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
                {EDITING_CARDS.map((card) => {
                  const isActive = card.id === activeEditingCard.id;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => selectEditingCard(card.id)}
                      className={`relative flex cursor-pointer flex-col rounded-2xl border-2 p-5 text-left transition-all duration-200 hover:z-10 hover:scale-105 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
                        isActive
                          ? 'border-amber-500 bg-amber-50/50 shadow-sm ring-1 ring-amber-500/20'
                          : 'border-zinc-200 bg-zinc-50/70 hover:border-amber-400/70 hover:bg-white'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-3">
                        <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-900 text-amber-400">
                          <EditingIcon id={card.id} />
                        </div>
                        <kbd className="landing-kbd">{t(card.shortcutKey)}</kbd>
                      </div>
                      <h3 className="mt-4 text-lg font-semibold text-zinc-950">
                        {t(card.titleKey)}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-zinc-600">
                        {t(card.descKey)}
                      </p>
                    </button>
                  );
                })}
              </div>

              <figure className="flex flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-lg shadow-zinc-900/5 lg:col-span-5">
                <div className="flex items-center justify-between border-b border-zinc-200 bg-zinc-50 px-4 py-2.5">
                  <span className="font-mono text-xs font-semibold text-zinc-700">
                    {t(activeEditingCard.figureBadgeKey)}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {EDITING_CARDS.map((card) => {
                      const isActive = card.id === activeEditingCard.id;
                      return (
                        <button
                          key={card.id}
                          type="button"
                          onClick={() => selectEditingCard(card.id)}
                          aria-label={t(card.titleKey)}
                          title={t(card.titleKey)}
                          aria-pressed={isActive}
                          className="group flex h-4 w-4 cursor-pointer items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
                        >
                          <span
                            className={`h-2.5 w-2.5 rounded-full transition-colors ${
                              isActive
                                ? 'bg-amber-500'
                                : 'bg-zinc-300 group-hover:bg-zinc-400'
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setPreview({
                      src: activeEditingCard.gif,
                      alt: t(activeEditingCard.figureAltKey),
                      caption: t(activeEditingCard.figureCaptionKey),
                    })
                  }
                  className="group relative block aspect-square w-full cursor-zoom-in overflow-hidden bg-white p-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-inset lg:aspect-auto lg:min-h-0 lg:flex-1"
                >
                  <div className="h-full w-full overflow-hidden rounded-lg border border-zinc-100 lg:absolute lg:inset-3 lg:h-auto lg:w-auto">
                    <img
                      key={`${activeEditingCard.id}-${editingCycleNonce}`}
                      src={activeEditingCard.gif}
                      alt={t(activeEditingCard.figureAltKey)}
                      width={activeEditingCard.width}
                      height={activeEditingCard.height}
                      className="block h-full w-full object-contain transition-transform duration-200 group-hover:scale-105"
                      decoding="async"
                    />
                  </div>
                </button>
                <figcaption className="border-t border-zinc-200 bg-zinc-50 px-4 py-3 text-xs leading-relaxed text-zinc-600">
                  {t(activeEditingCard.figureCaptionKey)}
                </figcaption>
              </figure>
            </div>

            <div className="mt-20 grid gap-4 md:grid-cols-2">
              {NAVIGATION_MODE_CARDS.map((card) => (
                <article
                  key={card.id}
                  className="relative flex flex-col rounded-2xl border-2 border-zinc-200 bg-zinc-50/70 p-5 text-left transition-all duration-200 hover:z-10 hover:scale-[1.03] hover:border-amber-400/70 hover:bg-white hover:shadow-md"
                >
                  <div className="flex w-full flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-zinc-900 text-amber-400">
                        <NavigationCardIcon id={card.id} />
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-lg font-semibold text-zinc-950">
                          {t(card.titleKey)}
                        </h3>
                        <span className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-amber-800 ring-1 ring-amber-600/20">
                          {t(card.badgeKey)}
                        </span>
                      </div>
                    </div>
                    <kbd className="landing-kbd">{t(card.shortcutKey)}</kbd>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-zinc-600">
                    {t(card.descKey)}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Simulation Improvements */}
        <section id="simulation" className="cad-grid-bg border-b border-zinc-200/80 py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="font-mono text-xs font-bold tracking-wider text-emerald-700 uppercase">
                {t('landing.simulation.eyebrow')}
              </p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-zinc-950 sm:text-4xl">
                {t('landing.simulation.title')}
              </h2>
              <p className="mt-3 text-base text-zinc-600">
                {t('landing.simulation.subtitle')}
              </p>
            </div>

            <div className="mt-12 grid gap-8 lg:grid-cols-3">
              {/* Card 1: Single-pole fuse blowing & phase loss */}
              <article className="flex flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm transition-colors hover:border-zinc-300">
                <button
                  type="button"
                  onClick={() =>
                    setPreview({
                      src: simSingleFuseGif,
                      alt: t('landing.simulation.fuse.alt'),
                      caption: t('landing.simulation.fuse.caption'),
                    })
                  }
                  className="group flex h-72 w-full cursor-zoom-in items-center justify-center overflow-hidden border-b border-zinc-200 bg-white p-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-inset"
                >
                  <img
                    src={simSingleFuseGif}
                    alt={t('landing.simulation.fuse.alt')}
                    width={580}
                    height={560}
                    className="h-full w-auto rounded object-contain transition-transform duration-200 group-hover:scale-105"
                    loading="lazy"
                    decoding="async"
                  />
                </button>
                <div className="flex flex-1 flex-col p-6">
                  <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-amber-800 ring-1 ring-amber-600/20">
                    {t('landing.simulation.fuse.badge')}
                  </span>
                  <h3 className="mt-3 text-lg font-semibold text-zinc-950">
                    {t('landing.simulation.fuse.title')}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-zinc-600">
                    {t('landing.simulation.fuse.desc')}
                  </p>
                </div>
              </article>

              {/* Card 2: Star (Y) vs Delta (Δ) motor SVG & speed */}
              <article className="flex flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm transition-colors hover:border-zinc-300">
                <div className="grid h-72 grid-cols-2 gap-2 border-b border-zinc-200 bg-zinc-50 p-3">
                  <button
                    type="button"
                    onClick={() =>
                      setPreview({
                        src: simMotorStarGif,
                        alt: t('landing.simulation.motor.starAlt'),
                        caption: t('landing.simulation.motor.caption'),
                      })
                    }
                    className="group flex cursor-zoom-in flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white p-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                  >
                    <div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden">
                      <img
                        src={simMotorStarGif}
                        alt={t('landing.simulation.motor.starAlt')}
                        width={340}
                        height={340}
                        className="max-h-full w-auto cursor-zoom-in object-contain transition-transform duration-200 group-hover:scale-105"
                        loading="lazy"
                        decoding="async"
                      />
                    </div>
                    <span className="mt-1.5 rounded bg-zinc-100 px-2 py-0.5 text-center font-mono text-[11px] font-bold text-zinc-800">
                      {t('landing.simulation.motor.starLabel')}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setPreview({
                        src: simMotorDeltaGif,
                        alt: t('landing.simulation.motor.deltaAlt'),
                        caption: t('landing.simulation.motor.caption'),
                      })
                    }
                    className="group flex cursor-zoom-in flex-col overflow-hidden rounded-xl border border-emerald-200 bg-white p-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                  >
                    <div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden">
                      <img
                        src={simMotorDeltaGif}
                        alt={t('landing.simulation.motor.deltaAlt')}
                        width={340}
                        height={340}
                        className="max-h-full w-auto cursor-zoom-in object-contain transition-transform duration-200 group-hover:scale-105"
                        loading="lazy"
                        decoding="async"
                      />
                    </div>
                    <span className="mt-1.5 rounded bg-emerald-100 px-2 py-0.5 text-center font-mono text-[11px] font-bold text-emerald-900">
                      {t('landing.simulation.motor.deltaLabel')}
                    </span>
                  </button>
                </div>
                <div className="flex flex-1 flex-col p-6">
                  <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-800 ring-1 ring-emerald-600/20">
                    {t('landing.simulation.motor.badge')}
                  </span>
                  <h3 className="mt-3 text-lg font-semibold text-zinc-950">
                    {t('landing.simulation.motor.title')}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-zinc-600">
                    {t('landing.simulation.motor.desc')}
                  </p>
                </div>
              </article>

              {/* Card 3: Color-coded tag trackers */}
              <article className="flex flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm transition-colors hover:border-zinc-300">
                <button
                  type="button"
                  onClick={() =>
                    setPreview({
                      src: simTrackersGif,
                      alt: t('landing.simulation.trackers.alt'),
                      caption: t('landing.simulation.trackers.caption'),
                    })
                  }
                  className="group flex h-72 w-full cursor-zoom-in items-center justify-center overflow-hidden border-b border-zinc-200 bg-white p-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-inset"
                >
                  <img
                    src={simTrackersGif}
                    alt={t('landing.simulation.trackers.alt')}
                    width={656}
                    height={512}
                    className="h-full w-auto rounded object-contain transition-transform duration-200 group-hover:scale-105"
                    loading="lazy"
                    decoding="async"
                  />
                </button>
                <div className="flex flex-1 flex-col p-6">
                  <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-blue-800 ring-1 ring-blue-600/20">
                    {t('landing.simulation.trackers.badge')}
                  </span>
                  <h3 className="mt-3 text-lg font-semibold text-zinc-950">
                    {t('landing.simulation.trackers.title')}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-zinc-600">
                    {t('landing.simulation.trackers.desc')}
                  </p>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="font-mono text-xs font-bold tracking-wider text-amber-700 uppercase">
                {t('landing.features.eyebrow')}
              </p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-zinc-950 sm:text-4xl">
                {t('landing.features.title')}
              </h2>
              <p className="mt-3 text-base text-zinc-600">
                {t('landing.features.subtitle')}
              </p>
            </div>

            <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((feature) => (
                <article
                  key={feature.id}
                  className="relative rounded-2xl border-2 border-zinc-200 bg-white p-6 shadow-xs transition-all duration-200 hover:z-10 hover:scale-105 hover:border-amber-400/70 hover:shadow-md"
                >
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-900 text-amber-400">
                    <FeatureIcon id={feature.id} />
                  </div>
                  <h3 className="mt-4 text-lg font-semibold text-zinc-950">
                    {t(feature.titleKey)}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-zinc-600">
                    {t(feature.descKey)}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Comparison */}
        <section id="comparison" className="border-y border-zinc-200/80 bg-white py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="font-mono text-xs font-bold tracking-wider text-amber-700 uppercase">
                {t('landing.comparison.eyebrow')}
              </p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-zinc-950 sm:text-4xl">
                {t('landing.comparison.title')}
              </h2>
              <p className="mt-3 text-base text-zinc-600">
                {t('landing.comparison.subtitle')}
              </p>
            </div>

            <div className="mt-10 overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-50">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-zinc-200 bg-zinc-100/90 text-xs font-semibold tracking-wide text-zinc-600 uppercase">
                      <th className="px-5 py-3.5">{t('landing.comparison.colAspect')}</th>
                      <th className="px-5 py-3.5">{t('landing.comparison.colClassic')}</th>
                      <th className="bg-zinc-900 px-5 py-3.5 text-amber-300">
                        {t('landing.comparison.colNeocade')}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200 bg-white">
                    {COMPARISON_ROWS.map((row) => (
                      <tr key={row.aspectKey}>
                        <td className="px-5 py-4 font-semibold text-zinc-900">
                          {t(row.aspectKey)}
                        </td>
                        <td className="px-5 py-4 text-zinc-500">
                          {t(row.classicKey)}
                        </td>
                        <td className="bg-emerald-50/45 px-5 py-4 font-medium text-zinc-900">
                          {t(row.neocadeKey)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>

        {/* Keyboard Shortcuts */}
        <section id="shortcuts" className="cad-grid-bg border-b border-zinc-200/80 py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="font-mono text-xs font-bold tracking-wider text-amber-700 uppercase">
                {t('landing.shortcuts.eyebrow')}
              </p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-zinc-950 sm:text-4xl">
                {t('landing.shortcuts.title')}
              </h2>
              <p className="mt-3 text-base text-zinc-600">
                {t('landing.shortcuts.subtitle')}
              </p>
            </div>

            <div className="mt-12 grid gap-6 md:grid-cols-2">
              {SHORTCUT_SECTIONS.map((section) => (
                <article
                  key={section.id}
                  className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xs"
                >
                  <div className="flex items-center gap-2 border-b border-zinc-200 bg-zinc-50/90 px-5 py-3">
                    <span className="h-2 w-2 rounded-full bg-amber-500" aria-hidden="true" />
                    <h3 className="text-sm font-semibold text-zinc-950">
                      {t(section.titleKey)}
                    </h3>
                  </div>
                  <ul className="divide-y divide-zinc-100 px-5 py-1.5">
                    {section.items.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-center justify-between gap-4 py-2 text-xs sm:text-[13px]"
                      >
                        <span className="text-zinc-700">{t(item.labelKey)}</span>
                        <span className="flex shrink-0 flex-wrap items-center justify-end gap-1">
                          {item.chords.map((chord, chordIdx) => (
                            <Fragment key={`${item.id}-${chordIdx}`}>
                              {chordIdx > 0 && (
                                <span className="text-[11px] text-zinc-400">/</span>
                              )}
                              <span className="inline-flex items-center gap-0.5">
                                {chord.map((token, tokenIdx) => (
                                  <Fragment key={`${item.id}-${chordIdx}-${tokenIdx}`}>
                                    {tokenIdx > 0 && (
                                      <span className="text-[11px] text-zinc-400">+</span>
                                    )}
                                    <kbd className="landing-kbd">
                                      {'literal' in token ? token.literal : t(token.i18nKey)}
                                    </kbd>
                                  </Fragment>
                                ))}
                              </span>
                            </Fragment>
                          ))}
                        </span>
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>

            <p className="mt-6 text-xs text-zinc-500">
              {t('modals.shortcuts.macHint')}
            </p>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="py-20">
          <div className="mx-auto max-w-4xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="font-mono text-xs font-bold tracking-wider text-amber-700 uppercase">
                {t('landing.faq.eyebrow')}
              </p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-zinc-950 sm:text-4xl">
                {t('landing.faq.title')}
              </h2>
              <p className="mt-3 text-base text-zinc-600">
                {t('landing.faq.subtitle')}
              </p>
            </div>

            <div className="mt-10 divide-y divide-zinc-200 overflow-hidden rounded-2xl border border-zinc-200 bg-white">
              {FAQ_ITEMS.map((item) => (
                <details key={item.qKey} className="group">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-6 text-base font-semibold text-zinc-950 transition-colors hover:bg-amber-50/60 group-open:pb-3 [&::-webkit-details-marker]:hidden">
                    <span>{t(item.qKey)}</span>
                    <span
                      aria-hidden="true"
                      className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-zinc-300 font-mono text-sm text-zinc-600 transition-transform group-open:rotate-45"
                    >
                      +
                    </span>
                  </summary>
                  <p className="px-6 pr-14 pb-6 text-sm leading-relaxed text-zinc-600">
                    {t(item.aKey)}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Open Source CTA */}
        <section id="open-source" className="pb-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="rounded-3xl border border-zinc-800 bg-zinc-900 px-6 py-12 text-white shadow-xl sm:px-12 sm:py-14">
              <p className="font-mono text-xs font-bold tracking-wider text-amber-400 uppercase">
                {t('landing.openSource.eyebrow')}
              </p>
              <h2 className="mt-2 max-w-2xl text-3xl font-bold tracking-tight sm:text-4xl">
                {t('landing.openSource.title')}
              </h2>
              <p className="mt-4 max-w-2xl text-base leading-relaxed text-zinc-300">
                {t('landing.openSource.subtitle')}
              </p>

              <div className="mt-8 flex flex-wrap gap-3">
                <a
                  href={appUrl}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#D97706] px-6 py-3 text-sm font-semibold text-zinc-950 shadow-sm transition-colors hover:bg-amber-500"
                >
                  <span>{t('landing.openSource.ctaApp')}</span>
                  <span aria-hidden="true">→</span>
                </a>
                <a
                  href={GITHUB_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center rounded-xl border border-zinc-700 bg-zinc-800 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-zinc-700"
                >
                  {t('landing.openSource.ctaRepo')}
                </a>
                <a
                  href={`${appUrl}?action=feedback`}
                  className="inline-flex items-center rounded-xl border border-zinc-700 px-5 py-3 text-sm font-semibold text-zinc-200 transition-colors hover:bg-zinc-800"
                >
                  {t('landing.openSource.ctaContact')}
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-zinc-200 bg-white py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-4 text-sm text-zinc-600 sm:flex-row sm:items-center sm:px-6">
          <div className="flex items-center gap-3">
            <img src={fullLogoUrl} alt="NeoCADe" className="h-9 w-auto rounded-md shadow-xs" />
            <div>
              <p className="font-semibold text-zinc-900">
                <span className="font-mono text-xs font-normal text-zinc-500">
                  {t('landing.footer.version', { version: __APP_VERSION__ })}
                </span>
              </p>
              <p className="text-xs text-zinc-500">{t('landing.footer.tagline')}</p>
            </div>
          </div>

          <div className="flex items-center gap-5 text-sm font-medium">
            <a href={appUrl} className="text-zinc-900 hover:underline">
              {t('landing.footer.openApp')}
            </a>
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-zinc-900 hover:underline"
            >
              {t('landing.footer.github')}
            </a>
            <a
              href={GITHUB_ISSUES_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-zinc-900 hover:underline"
            >
              {t('landing.footer.issues')}
            </a>
          </div>
        </div>
      </footer>

      {/* Accessible Lightbox Modal */}
      {preview && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={preview.alt}
          onClick={() => setPreview(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/85 p-4 backdrop-blur-xs sm:p-8"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-zinc-700 bg-zinc-900 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-4 border-b border-zinc-800 px-4 py-3 text-sm text-zinc-200">
              <p className="truncate font-medium">{preview.caption}</p>
              <button
                type="button"
                onClick={() => setPreview(null)}
                aria-label={t('landing.lightbox.close')}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-zinc-700 bg-zinc-800 text-zinc-200 transition-colors hover:bg-zinc-700 hover:text-white"
              >
                ×
              </button>
            </div>
            <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto bg-white p-3">
              <img
                src={preview.src}
                alt={preview.alt}
                className="max-h-[78vh] w-auto max-w-full rounded object-contain"
              />
            </div>
            <div className="border-t border-zinc-800 px-4 py-2 text-right font-mono text-[11px] text-zinc-400">
              {t('landing.lightbox.hint')}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
