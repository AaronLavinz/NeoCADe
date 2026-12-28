export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: readonly string[];
  readonly userChoice: Promise<{
    readonly outcome: 'accepted' | 'dismissed';
    readonly platform: string;
  }>;
  prompt(): Promise<void>;
}

export interface LaunchFileLike {
  readonly name: string;
  text(): Promise<string>;
  arrayBuffer?: () => Promise<ArrayBuffer>;
}

export interface LaunchFileHandleLike {
  readonly kind?: string;
  readonly name: string;
  getFile(): Promise<LaunchFileLike>;
  createWritable?: () => Promise<{
    write(data: string): Promise<void>;
    close(): Promise<void>;
  }>;
}

interface LaunchParamsLike {
  readonly targetURL?: string;
  readonly files?: readonly LaunchFileHandleLike[];
}

interface LaunchQueueLike {
  setConsumer(consumer: (launchParams: LaunchParamsLike) => void | Promise<void>): void;
}

interface WindowWithPwaApis extends Window {
  readonly launchQueue?: LaunchQueueLike;
  __neocadeDeferredPrompt?: BeforeInstallPromptEvent | null;
}

interface NavigatorWithStandalone extends Navigator {
  readonly standalone?: boolean;
}

export interface PwaInstallSnapshot {
  readonly isStandalone: boolean;
  readonly canInstall: boolean;
  readonly isInstalled: boolean;
}

export type PwaShortcutAction = 'new' | 'share' | 'feedback';

export interface PwaLaunchEvent {
  readonly files: readonly LaunchFileHandleLike[];
  readonly action: PwaShortcutAction | null;
}

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let installedInSession = false;
let initialized = false;
const listeners = new Set<() => void>();

let cachedSnapshot: PwaInstallSnapshot = {
  isStandalone: false,
  canInstall: false,
  isInstalled: false,
};

function detectStandalone(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  const nav = window.navigator as NavigatorWithStandalone;
  if (nav.standalone === true) {
    return true;
  }
  if (typeof window.matchMedia === 'function') {
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: window-controls-overlay)').matches
    );
  }
  return false;
}

function updateSnapshot(): void {
  const next: PwaInstallSnapshot = {
    isStandalone: detectStandalone(),
    canInstall: deferredPrompt !== null,
    isInstalled: installedInSession || detectStandalone(),
  };
  if (
    next.isStandalone === cachedSnapshot.isStandalone &&
    next.canInstall === cachedSnapshot.canInstall &&
    next.isInstalled === cachedSnapshot.isInstalled
  ) {
    return;
  }
  cachedSnapshot = next;
  for (const listener of listeners) {
    listener();
  }
}

export function initPwaInstallListener(): void {
  if (initialized || typeof window === 'undefined') {
    return;
  }
  initialized = true;

  const win = window as WindowWithPwaApis;
  if (win.__neocadeDeferredPrompt) {
    deferredPrompt = win.__neocadeDeferredPrompt;
    win.__neocadeDeferredPrompt = null;
  }
  updateSnapshot();

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    win.__neocadeDeferredPrompt = null;
    updateSnapshot();
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    win.__neocadeDeferredPrompt = null;
    installedInSession = true;
    updateSnapshot();
  });

  if (typeof window.matchMedia === 'function') {
    const mq = window.matchMedia('(display-mode: standalone)');
    const onChange = () => updateSnapshot();
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onChange);
    }
  }
}

export function subscribePwaInstall(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getPwaInstallSnapshot(): PwaInstallSnapshot {
  return cachedSnapshot;
}

export async function promptPwaInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  if (!deferredPrompt) {
    return 'unavailable';
  }
  const promptEvent = deferredPrompt;
  deferredPrompt = null;
  updateSnapshot();
  try {
    await promptEvent.prompt();
    const choice = await promptEvent.userChoice;
    if (choice.outcome === 'accepted') {
      installedInSession = true;
      updateSnapshot();
    }
    return choice.outcome;
  } catch {
    return 'dismissed';
  }
}

export function parsePwaShortcutActionFromUrl(targetUrl: string): PwaShortcutAction | null {
  try {
    const parsed = new URL(targetUrl, 'http://localhost');
    const raw = parsed.searchParams.get('action');
    return raw === 'new' || raw === 'share' || raw === 'feedback' ? raw : null;
  } catch {
    return null;
  }
}

/**
 * Registers a consumer for OS file launches (`file_handlers`) and
 * shortcut launches (`launch_handler: navigate-new`).
 */
export function registerLaunchQueueHandler(
  onLaunch: (event: PwaLaunchEvent) => void | Promise<void>
): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  const win = window as WindowWithPwaApis;
  if (!win.launchQueue || typeof win.launchQueue.setConsumer !== 'function') {
    return false;
  }
  win.launchQueue.setConsumer((launchParams) => {
    const files = launchParams.files ?? [];
    const action = launchParams.targetURL
      ? parsePwaShortcutActionFromUrl(launchParams.targetURL)
      : null;
    if (files.length > 0 || action !== null) {
      void onLaunch({ files, action });
    }
  });
  return true;
}

/**
 * Reads and strips a PWA shortcut `?action=new|share|feedback` query parameter from the URL.
 */
export function consumePwaShortcutAction(): PwaShortcutAction | null {
  if (typeof window === 'undefined') {
    return null;
  }
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('action');
  if (raw !== 'new' && raw !== 'share' && raw !== 'feedback') {
    return null;
  }
  params.delete('action');
  const nextQuery = params.toString();
  const nextUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ''}${window.location.hash}`;
  try {
    window.history.replaceState(null, '', nextUrl);
  } catch {
    // Ignore history restrictions in non-standard contexts
  }
  return raw;
}
