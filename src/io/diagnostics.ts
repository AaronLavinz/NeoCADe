export type LogLevel = 'warn' | 'error';

export interface DiagnosticLogEntry {
  readonly timestamp: string;
  readonly level: LogLevel;
  readonly message: string;
}

export interface DiagnosticSnapshot {
  readonly appVersion: string;
  readonly locale: string;
  readonly userAgent: string;
  readonly viewport: string;
  readonly simulationMode: string;
  readonly sheetCount: number;
  readonly componentCount: number;
  readonly wireCount: number;
  readonly annotationCount: number;
  readonly logs: readonly DiagnosticLogEntry[];
}

export type FeedbackType = 'bug' | 'suggestion' | 'question';

export const FEEDBACK_EMAIL = 'aaron@lavinz.net';
export const GITHUB_NEW_ISSUE_URL = 'https://github.com/AaronLavinz/NeoCADe/issues/new';
export const MAX_LOG_ENTRIES = 50;
export const MAX_LOG_MESSAGE_LENGTH = 500;
export const MAX_URL_LENGTH = 7500;

declare const __APP_VERSION__: string | undefined;

const logBuffer: DiagnosticLogEntry[] = [];
let installed = false;

function formatTime(date: Date): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

export function serializeLogArg(arg: unknown): string {
  if (typeof arg === 'string') {
    return arg;
  }
  if (arg instanceof Error) {
    return arg.stack ? `${arg.name}: ${arg.message}\n${arg.stack}` : `${arg.name}: ${arg.message}`;
  }
  try {
    const json = JSON.stringify(arg);
    if (typeof json === 'string') {
      return json;
    }
  } catch {
    // Fallback for circular objects
  }
  return String(arg);
}

function truncateText(text: string, maxLen: number): string {
  if (text.length <= maxLen) {
    return text;
  }
  return `${text.slice(0, maxLen - 1)}…`;
}

export function recordDiagnosticLog(level: LogLevel, args: readonly unknown[]): void {
  const rawMessage = args.map(serializeLogArg).join(' ').trim();
  if (!rawMessage) {
    return;
  }
  const entry: DiagnosticLogEntry = {
    timestamp: formatTime(new Date()),
    level,
    message: truncateText(rawMessage, MAX_LOG_MESSAGE_LENGTH),
  };
  logBuffer.push(entry);
  if (logBuffer.length > MAX_LOG_ENTRIES) {
    logBuffer.splice(0, logBuffer.length - MAX_LOG_ENTRIES);
  }
}

export function getDiagnosticLogs(): readonly DiagnosticLogEntry[] {
  return [...logBuffer];
}

export function clearDiagnosticLogs(): void {
  logBuffer.length = 0;
}

/**
 * Installs listeners for console.warn, console.error, window errors, and
 * unhandled promise rejections into an in-memory ring buffer. Safe to call multiple times.
 */
export function initDiagnosticsCapture(): void {
  if (installed || typeof window === 'undefined') {
    return;
  }
  installed = true;

  const originalWarn = console.warn.bind(console);
  console.warn = (...args: unknown[]) => {
    recordDiagnosticLog('warn', args);
    originalWarn(...args);
  };

  const originalError = console.error.bind(console);
  console.error = (...args: unknown[]) => {
    recordDiagnosticLog('error', args);
    originalError(...args);
  };

  window.addEventListener('error', (event) => {
    const detail = event.error instanceof Error ? event.error : event.message;
    recordDiagnosticLog('error', ['[window.error]', detail]);
  });

  window.addEventListener('unhandledrejection', (event) => {
    recordDiagnosticLog('error', ['[unhandledrejection]', event.reason]);
  });
}

export function getAppVersion(): string {
  return typeof __APP_VERSION__ === 'string' && __APP_VERSION__.length > 0
    ? __APP_VERSION__
    : '0.1.0';
}

export function formatDiagnosticReport(snapshot: DiagnosticSnapshot): string {
  const lines: string[] = [
    `NeoCADe v${snapshot.appVersion}`,
    `Locale: ${snapshot.locale}`,
    `Viewport: ${snapshot.viewport}`,
    `User-Agent: ${snapshot.userAgent}`,
    `Simulation: ${snapshot.simulationMode}`,
    `Document: ${snapshot.sheetCount} sheet(s), ${snapshot.componentCount} component(s), ${snapshot.wireCount} wire(s), ${snapshot.annotationCount} annotation(s)`,
  ];

  if (snapshot.logs.length === 0) {
    lines.push('Logs: (none)');
  } else {
    lines.push(`Logs (last ${snapshot.logs.length}):`);
    for (const entry of snapshot.logs) {
      lines.push(`[${entry.timestamp}] ${entry.level.toUpperCase()}: ${entry.message}`);
    }
  }

  return lines.join('\n');
}

export interface FeedbackUrlParams {
  readonly type: FeedbackType;
  readonly message: string;
  readonly includeDiagnostics: boolean;
  readonly diagnosticText: string;
  readonly includeCircuit: boolean;
  readonly circuitUrl: string | null;
}

const FEEDBACK_SUBJECT_PREFIX: Readonly<Record<FeedbackType, string>> = {
  bug: '[NeoCADe Bug]',
  suggestion: '[NeoCADe Sugerencia]',
  question: '[NeoCADe Consulta]',
};

const FEEDBACK_GITHUB_LABELS: Readonly<Record<FeedbackType, string>> = {
  bug: 'bug',
  suggestion: 'enhancement',
  question: 'question',
};

function buildFeedbackBody(params: FeedbackUrlParams, maxLength: number): string {
  const sections: string[] = [];
  const trimmedMsg = params.message.trim();
  if (trimmedMsg) {
    sections.push(trimmedMsg);
  }
  if (params.includeCircuit && params.circuitUrl) {
    sections.push(`--- Circuito ---\n${params.circuitUrl}`);
  }
  if (params.includeDiagnostics && params.diagnosticText.trim()) {
    sections.push(`--- Diagnóstico ---\n${params.diagnosticText.trim()}`);
  }

  const combined = sections.join('\n\n');
  if (combined.length <= maxLength) {
    return combined;
  }
  return `${combined.slice(0, Math.max(0, maxLength - 40))}\n\n[… truncado por longitud de URL …]`;
}

export function buildMailtoUrl(params: FeedbackUrlParams): string {
  const subject = FEEDBACK_SUBJECT_PREFIX[params.type];
  const base = `mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent(subject)}&body=`;
  const remaining = Math.max(200, MAX_URL_LENGTH - base.length);
  // Rough reserve for URL encoding expansion
  const body = buildFeedbackBody(params, Math.floor(remaining / 1.4));
  return `${base}${encodeURIComponent(body)}`;
}

export function buildGitHubIssueUrl(params: FeedbackUrlParams): string {
  const label = FEEDBACK_GITHUB_LABELS[params.type];
  const titlePrefix = FEEDBACK_SUBJECT_PREFIX[params.type];
  const firstLine = params.message.trim().split('\n')[0]?.trim() ?? '';
  const title = firstLine ? `${titlePrefix} ${truncateText(firstLine, 70)}` : `${titlePrefix} `;

  const base = new URL(GITHUB_NEW_ISSUE_URL);
  base.searchParams.set('labels', label);
  base.searchParams.set('title', title);

  const withoutBody = base.toString();
  const remaining = Math.max(200, MAX_URL_LENGTH - withoutBody.length - 10);
  const body = buildFeedbackBody(params, Math.floor(remaining / 1.4));
  if (body) {
    base.searchParams.set('body', body);
  }
  return base.toString();
}
