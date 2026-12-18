import { beforeEach, describe, expect, it } from 'vitest';
import { hitTestSheet } from '../../src/canvas/geometry';
import { useDocumentStore } from '../../src/store/documentStore';

describe('Graphic annotations & palette styling', () => {
  beforeEach(() => {
    useDocumentStore.getState().newDocument();
  });

  it('adds, updates, and atomically undoes/redoes text and shape annotations', () => {
    const store = useDocumentStore.getState();
    const rect = store.addAnnotation({
      kind: 'shape',
      shape: 'rect',
      x1: 40,
      y1: 40,
      x2: 200,
      y2: 140,
      strokeColor: '#15803D',
      fillColor: null,
      strokeWidth: 2,
      dashed: true,
    });

    const text = store.addAnnotation({
      kind: 'text',
      x: 50,
      y: 35,
      text: 'CUADRO FUERZA',
      fontSize: 12,
      color: '#111827',
    });

    expect(useDocumentStore.getState().getActiveSheet().annotations).toHaveLength(2);
    expect(useDocumentStore.getState().past).toHaveLength(2);

    useDocumentStore.getState().updateAnnotationsStyle([rect.id, text.id], {
      color: '#DC2626',
      strokeColor: '#DC2626',
      strokeWidth: 3,
      dashed: false,
    });

    const updated = useDocumentStore.getState().getActiveSheet().annotations;
    expect(updated[0]?.kind === 'shape' && updated[0].strokeColor).toBe('#DC2626');
    expect(updated[0]?.kind === 'shape' && updated[0].strokeWidth).toBe(3);
    expect(updated[0]?.kind === 'shape' && updated[0].dashed).toBe(false);
    expect(updated[1]?.kind === 'text' && updated[1].color).toBe('#DC2626');
    expect(useDocumentStore.getState().past).toHaveLength(3);

    useDocumentStore.getState().undo();
    const reverted = useDocumentStore.getState().getActiveSheet().annotations;
    expect(reverted[0]?.kind === 'shape' && reverted[0].strokeColor).toBe('#15803D');
    expect(reverted[1]?.kind === 'text' && reverted[1].color).toBe('#111827');

    useDocumentStore.getState().redo();
    const redone = useDocumentStore.getState().getActiveSheet().annotations;
    expect(redone[0]?.kind === 'shape' && redone[0].strokeColor).toBe('#DC2626');
  });

  it('hit-tests unfilled rectangle only on its perimeter so interior stays clickable', () => {
    const store = useDocumentStore.getState();
    const rect = store.addAnnotation({
      kind: 'shape',
      shape: 'rect',
      x1: 100,
      y1: 100,
      x2: 300,
      y2: 240,
      strokeColor: '#111827',
      fillColor: null,
      strokeWidth: 1,
      dashed: true,
    });

    const sheet = useDocumentStore.getState().getActiveSheet();
    // Center of unfilled rect should NOT hit
    expect(hitTestSheet(sheet, { x: 200, y: 170 })).toBeNull();
    // Top border SHOULD hit
    expect(hitTestSheet(sheet, { x: 200, y: 100 })).toEqual({
      kind: 'annotation',
      id: rect.id,
    });

    // Once filled, interior SHOULD hit
    useDocumentStore.getState().updateAnnotation(rect.id, { fillColor: '#2563EB' });
    const filledSheet = useDocumentStore.getState().getActiveSheet();
    expect(hitTestSheet(filledSheet, { x: 200, y: 170 })).toEqual({
      kind: 'annotation',
      id: rect.id,
    });
  });

  it('hit-tests diagonal annotation lines by perpendicular distance', () => {
    const store = useDocumentStore.getState();
    const line = store.addAnnotation({
      kind: 'shape',
      shape: 'line',
      x1: 50,
      y1: 50,
      x2: 150,
      y2: 150,
      strokeColor: '#111827',
      fillColor: null,
      strokeWidth: 1,
      dashed: true,
    });

    const sheet = useDocumentStore.getState().getActiveSheet();
    expect(hitTestSheet(sheet, { x: 100, y: 100 })).toEqual({
      kind: 'annotation',
      id: line.id,
    });
    expect(hitTestSheet(sheet, { x: 100, y: 60 })).toBeNull();
  });
});
