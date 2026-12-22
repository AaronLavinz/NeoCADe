import { beforeEach, describe, expect, it } from 'vitest';
import {
  FEEDBACK_EMAIL,
  MAX_LOG_ENTRIES,
  MAX_URL_LENGTH,
  buildGitHubIssueUrl,
  buildMailtoUrl,
  clearDiagnosticLogs,
  formatDiagnosticReport,
  getDiagnosticLogs,
  recordDiagnosticLog,
} from '../../src/io/diagnostics';

describe('diagnostics ring buffer and feedback URLs', () => {
  beforeEach(() => {
    clearDiagnosticLogs();
  });

  it('keeps at most MAX_LOG_ENTRIES entries in FIFO order', () => {
    for (let i = 0; i < MAX_LOG_ENTRIES + 12; i++) {
      recordDiagnosticLog(i % 2 === 0 ? 'warn' : 'error', [`entry-${i}`]);
    }
    const logs = getDiagnosticLogs();
    expect(logs).toHaveLength(MAX_LOG_ENTRIES);
    expect(logs[0]?.message).toBe('entry-12');
    expect(logs[logs.length - 1]?.message).toBe(`entry-${MAX_LOG_ENTRIES + 11}`);
  });

  it('serializes Error objects and circular objects safely', () => {
    const circular: Record<string, unknown> = { a: 1 };
    circular['self'] = circular;
    recordDiagnosticLog('error', [new Error('boom'), circular]);
    const logs = getDiagnosticLogs();
    expect(logs).toHaveLength(1);
    expect(logs[0]?.message).toContain('Error: boom');
  });

  it('formats a plain-text diagnostic report', () => {
    recordDiagnosticLog('warn', ['sample warning']);
    const report = formatDiagnosticReport({
      appVersion: '0.1.0',
      locale: 'es',
      userAgent: 'TestAgent/1.0',
      viewport: '1280x720',
      simulationMode: 'stopped',
      sheetCount: 1,
      componentCount: 4,
      wireCount: 7,
      annotationCount: 2,
      logs: getDiagnosticLogs(),
    });
    expect(report).toContain('NeoCADe v0.1.0');
    expect(report).toContain('Simulation: stopped');
    expect(report).toContain('4 component(s), 7 wire(s), 2 annotation(s)');
    expect(report).toContain('WARN: sample warning');
  });

  it('builds mailto URL with optional circuit and diagnostics', () => {
    const withBoth = buildMailtoUrl({
      type: 'bug',
      message: 'No arranca el motor',
      includeDiagnostics: true,
      diagnosticText: 'NeoCADe v0.1.0',
      includeCircuit: true,
      circuitUrl: 'https://example.com/#circuit=v1.abc',
    });
    expect(withBoth).toContain(`mailto:${FEEDBACK_EMAIL}?subject=`);
    expect(decodeURIComponent(withBoth)).toContain('[NeoCADe Bug]');
    expect(decodeURIComponent(withBoth)).toContain('https://example.com/#circuit=v1.abc');
    expect(decodeURIComponent(withBoth)).toContain('NeoCADe v0.1.0');

    const withoutAttachments = buildMailtoUrl({
      type: 'suggestion',
      message: 'Añadir más símbolos',
      includeDiagnostics: false,
      diagnosticText: 'SHOULD_NOT_APPEAR',
      includeCircuit: false,
      circuitUrl: 'https://example.com/#circuit=v1.secret',
    });
    const decoded = decodeURIComponent(withoutAttachments);
    expect(decoded).toContain('[NeoCADe Sugerencia]');
    expect(decoded).not.toContain('SHOULD_NOT_APPEAR');
    expect(decoded).not.toContain('v1.secret');
  });

  it('builds GitHub issue URL with label, title, and bounded length', () => {
    const hugeDiag = 'x'.repeat(20000);
    const url = buildGitHubIssueUrl({
      type: 'bug',
      message: 'Fallo al simular\nDetalle extra',
      includeDiagnostics: true,
      diagnosticText: hugeDiag,
      includeCircuit: true,
      circuitUrl: 'https://example.com/#circuit=v1.xyz',
    });
    expect(url.length).toBeLessThanOrEqual(MAX_URL_LENGTH + 500);
    const parsed = new URL(url);
    expect(parsed.searchParams.get('labels')).toBe('bug');
    expect(parsed.searchParams.get('title')).toContain('[NeoCADe Bug] Fallo al simular');
    expect(parsed.searchParams.get('body')).toContain('truncado');
  });
});
