import { createElement, isValidElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  getStrokeWeightConfig,
  scaleStroke,
  scaleSvgStrokeWidth,
} from '../../src/canvas/strokeWeight';
import { SheetFrame } from '../../src/canvas/SheetFrame';
import { NeoCadeDocumentSchema } from '../../src/model/schema';
import { useDocumentStore } from '../../src/store/documentStore';
import { decodeCircuitFromHash, encodeCircuitToHash } from '../../src/io/urlCodec';

describe('Document-wide strokeWeight', () => {
  it('defines monotonically increasing stroke configs for extra_thin < thin < normal < thick', () => {
    const extraThin = getStrokeWeightConfig('extra_thin');
    const thin = getStrokeWeightConfig('thin');
    const normal = getStrokeWeightConfig('normal');
    const thick = getStrokeWeightConfig('thick');

    expect(extraThin.strokeScale).toBeLessThan(thin.strokeScale);
    expect(thin.strokeScale).toBeLessThan(normal.strokeScale);
    expect(normal.strokeScale).toBe(1);
    expect(thick.strokeScale).toBeGreaterThan(normal.strokeScale);

    expect(extraThin.junctionRadius).toBeLessThan(thin.junctionRadius);
    expect(thin.junctionRadius).toBeLessThan(normal.junctionRadius);
    expect(thick.junctionRadius).toBeGreaterThan(normal.junctionRadius);

    expect(extraThin.pinRadius).toBeLessThan(thin.pinRadius);
    expect(thin.pinRadius).toBeLessThan(normal.pinRadius);
    expect(thick.pinRadius).toBeGreaterThan(normal.pinRadius);

    expect(extraThin.gridDotRadius).toBeLessThan(thin.gridDotRadius);
    expect(thin.gridDotRadius).toBeLessThan(normal.gridDotRadius);
    expect(thick.gridDotRadius).toBeGreaterThan(normal.gridDotRadius);

    expect(extraThin.gridCrossArm).toBeLessThan(thin.gridCrossArm);
    expect(thin.gridCrossArm).toBeLessThan(normal.gridCrossArm);
    expect(thick.gridCrossArm).toBeGreaterThan(normal.gridCrossArm);
  });

  it('scales numeric SVG strokeWidth recursively while preserving <text> halos', () => {
    const tree = createElement(
      'g',
      { strokeWidth: 1.5 },
      createElement('line', { key: 'l1', x1: 0, y1: 0, x2: 10, y2: 0, strokeWidth: 2 }),
      createElement('text', { key: 't1', stroke: '#FFFFFF', strokeWidth: 2.5 }, '-KM1')
    );

    // Identity when scale === 1
    expect(scaleSvgStrokeWidth(tree, 1)).toBe(tree);

    const thinScale = getStrokeWeightConfig('thin').strokeScale;
    const scaled = scaleSvgStrokeWidth(tree, thinScale);
    expect(isValidElement(scaled)).toBe(true);
    if (!isValidElement(scaled)) {
      return;
    }

    const rootProps = scaled.props as {
      strokeWidth?: number;
      children: readonly unknown[];
    };
    expect(rootProps.strokeWidth).toBe(scaleStroke(1.5, thinScale));

    const [lineEl, textEl] = rootProps.children;
    expect(isValidElement(lineEl)).toBe(true);
    expect(isValidElement(textEl)).toBe(true);
    if (isValidElement(lineEl) && isValidElement(textEl)) {
      expect((lineEl.props as { strokeWidth?: number }).strokeWidth).toBe(
        scaleStroke(2, thinScale)
      );
      // <text> halo must remain untouched
      expect((textEl.props as { strokeWidth?: number }).strokeWidth).toBe(2.5);
    }
  });

  it('defaults strokeWeight to thin in NeoCadeDocumentSchema and validates all 4 levels', () => {
    const base = {
      format: 'neocade',
      app: 'NeoCADe',
      schemaVersion: '1.0.0',
      metadata: {
        id: '11111111-1111-4111-8111-111111111111',
        createdAt: '2026-01-01T10:00:00.000Z',
        updatedAt: '2026-01-01T10:00:00.000Z',
      },
      sheets: [
        {
          id: 'sheet-1',
          name: 'Hoja 1',
          sheetFormat: 'A4_LANDSCAPE',
          showGrid: true,
          titleBlock: { title: 'Test' },
          components: [],
          wires: [],
          junctions: [],
          annotations: [],
        },
      ],
    };

    const parsedDefault = NeoCadeDocumentSchema.parse(base);
    expect(parsedDefault.strokeWeight).toBe('thin');

    expect(
      NeoCadeDocumentSchema.parse({ ...base, strokeWeight: 'extra_thin' }).strokeWeight
    ).toBe('extra_thin');
    expect(
      NeoCadeDocumentSchema.parse({ ...base, strokeWeight: 'normal' }).strokeWeight
    ).toBe('normal');
    expect(
      NeoCadeDocumentSchema.parse({ ...base, strokeWeight: 'thick' }).strokeWeight
    ).toBe('thick');
    expect(
      NeoCadeDocumentSchema.safeParse({ ...base, strokeWeight: 'ultra' }).success
    ).toBe(false);
  });

  it('updates document strokeWeight in documentStore with undo/redo and URL round-trip', async () => {
    const store = useDocumentStore.getState();
    store.newDocument();
    expect(useDocumentStore.getState().document.strokeWeight).toBe('thin');

    useDocumentStore.getState().setStrokeWeight('extra_thin');
    expect(useDocumentStore.getState().document.strokeWeight).toBe('extra_thin');

    // URL codec preserves document strokeWeight
    const hash = await encodeCircuitToHash(useDocumentStore.getState().document);
    const decoded = await decodeCircuitFromHash(hash);
    expect(decoded.ok).toBe(true);
    if (decoded.ok) {
      expect(decoded.document.strokeWeight).toBe('extra_thin');
    }

    // Undo / Redo restores strokeWeight cleanly
    useDocumentStore.getState().undo();
    expect(useDocumentStore.getState().document.strokeWeight).toBe('thin');

    useDocumentStore.getState().redo();
    expect(useDocumentStore.getState().document.strokeWeight).toBe('extra_thin');
  });

  it('scales SheetFrame grid dots, crosses, and lines according to document strokeWeight', () => {
    const titleBlock = {
      drawnBy: '',
      checkedBy: '',
      date: '',
      checkedDate: '',
      firm: '',
      checkedFirm: '',
      entity: 'NeoCADe',
      title: 'Grid Test',
      fileName: 'grid.ncad',
      sheetNumber: '1 de 1',
    };

    const renderFrame = (
      gridStyle: 'dots' | 'cross' | 'lines',
      strokeWeight: 'extra_thin' | 'thin' | 'normal' | 'thick',
      showGrid = true
    ) =>
      renderToStaticMarkup(
        createElement(
          'svg',
          null,
          createElement(SheetFrame, {
            format: 'A4_LANDSCAPE',
            showGrid,
            gridStyle,
            titleBlock,
            readOnly: true,
            onEditTitleBlock: () => undefined,
            strokeWeight,
          })
        )
      );

    // Dots scale their radius across all 4 stroke weights
    const dotsExtraThin = renderFrame('dots', 'extra_thin');
    const dotsThick = renderFrame('dots', 'thick');
    expect(dotsExtraThin).toContain(`r="${getStrokeWeightConfig('extra_thin').gridDotRadius}"`);
    expect(dotsThick).toContain(`r="${getStrokeWeightConfig('thick').gridDotRadius}"`);

    // Cross renders centered + arms scaled by strokeWeight
    const crossNormal = renderFrame('cross', 'normal');
    expect(crossNormal).toContain('neocade-grid-A4_LANDSCAPE-cross-normal');
    expect(crossNormal).toContain('x1="3" y1="5" x2="7" y2="5"');
    expect(crossNormal).toContain('x1="5" y1="3" x2="5" y2="7"');

    // Lines renders full tile lines scaled by strokeWeight
    const linesExtraThin = renderFrame('lines', 'extra_thin');
    const linesThick = renderFrame('lines', 'thick');
    expect(linesExtraThin).toContain('x1="0" y1="5" x2="10" y2="5"');
    expect(linesExtraThin).toContain(
      `stroke-width="${scaleStroke(0.55, getStrokeWeightConfig('extra_thin').strokeScale)}"`
    );
    expect(linesThick).toContain(
      `stroke-width="${scaleStroke(0.55, getStrokeWeightConfig('thick').strokeScale)}"`
    );

    // Hidden grid omits the pattern completely
    const hidden = renderFrame('dots', 'thin', false);
    expect(hidden).not.toContain('neocade-grid');
  });
});
