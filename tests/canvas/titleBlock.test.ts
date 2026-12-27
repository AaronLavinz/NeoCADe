import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  getSheetMetrics,
  getTitleBlockRect,
  TITLE_BLOCK_HEIGHT,
  TITLE_BLOCK_WIDTH,
} from '../../src/canvas/sheetMetrics';
import { SheetFrame } from '../../src/canvas/SheetFrame';
import { decodeCircuitFromHash, encodeCircuitToHash } from '../../src/io/urlCodec';
import { isOnGrid } from '../../src/model/grid';
import { TitleBlockSchema } from '../../src/model/schema';
import { GRID_STEP, type SheetFormat, type TitleBlock } from '../../src/model/types';
import { useDocumentStore } from '../../src/store/documentStore';

describe('ISO 7200 / ISO 5457 Fixed Title Block & CADe_SIMU Fields', () => {
  const formats: readonly SheetFormat[] = [
    'A4_PORTRAIT',
    'A4_LANDSCAPE',
    'A3_LANDSCAPE',
  ];

  it('maintains fixed 720x80 (180x20 mm ISO 7200) grid-aligned dimensions anchored at bottom-right across all formats', () => {
    expect(isOnGrid(TITLE_BLOCK_WIDTH, GRID_STEP)).toBe(true);
    expect(isOnGrid(TITLE_BLOCK_HEIGHT, GRID_STEP)).toBe(true);

    for (const format of formats) {
      const metrics = getSheetMetrics(format);
      const rect = getTitleBlockRect(metrics);

      // Fixed size invariant (180 mm × 20 mm at 1 mm = 4 u., no accordion stretching across A4 / A3)
      expect(rect.width).toBe(720);
      expect(rect.height).toBe(80);

      // Integer GRID_STEP alignment
      expect(isOnGrid(rect.x, GRID_STEP)).toBe(true);
      expect(isOnGrid(rect.y, GRID_STEP)).toBe(true);

      // Bottom-right anchor inside the inner IEC frame
      expect(rect.x + rect.width).toBe(metrics.width - metrics.margin);
      expect(rect.y + rect.height).toBe(metrics.height - metrics.margin);
    }

    // Exact expected origins at 1 mm = 4 u. (1 step = 2.5 mm = 10 u.)
    expect(getTitleBlockRect(getSheetMetrics('A4_PORTRAIT'))).toEqual({
      x: 100,
      y: 1090,
      width: 720,
      height: 80,
    });
    expect(getTitleBlockRect(getSheetMetrics('A4_LANDSCAPE'))).toEqual({
      x: 450,
      y: 740,
      width: 720,
      height: 80,
    });
    expect(getTitleBlockRect(getSheetMetrics('A3_LANDSCAPE'))).toEqual({
      x: 940,
      y: 1090,
      width: 720,
      height: 80,
    });
  });

  it('renders identical title block size and both Drawn/Checked rows (date, name, firm) in SVG across A4 and A3', () => {
    const sampleTitleBlock: TitleBlock = {
      drawnBy: 'A. Alumno',
      checkedBy: 'P. Profesor',
      date: '2026-12-20',
      checkedDate: '2026-12-22',
      firm: 'AA',
      checkedFirm: 'PP-OK',
      entity: 'IES Politécnico',
      title: 'Inversión de giro trifásica',
      fileName: 'practica02.ncad',
      sheetNumber: '1 de 2',
    };

    for (const format of formats) {
      const metrics = getSheetMetrics(format);
      const expectedRect = getTitleBlockRect(metrics);
      const innerW = metrics.width - metrics.margin * 2;
      const innerH = metrics.height - metrics.margin * 2;

      const svgMarkup = renderToStaticMarkup(
        createElement(
          'svg',
          null,
          createElement(SheetFrame, {
            format,
            showGrid: true,
            titleBlock: sampleTitleBlock,
            readOnly: false,
            onEditTitleBlock: () => {},
          })
        )
      );

      // Title block backdrop rect keeps exact fixed width=720 height=80 at bottom-right
      expect(svgMarkup).toContain(
        `<rect x="${expectedRect.x}" y="${expectedRect.y}" width="720" height="80" fill="#FAFAFA"`
      );

      // Dot grid covers the full inner frame (leaving bottom-left usable in A4_LANDSCAPE and A3_LANDSCAPE)
      expect(svgMarkup).toContain(
        `width="${innerW}" height="${innerH}" fill="url(#neocade-grid-${format}-dots-thin)"`
      );

      // All Drawn & Checked fields are rendered
      expect(svgMarkup).toContain('A. Alumno');
      expect(svgMarkup).toContain('P. Profesor');
      expect(svgMarkup).toContain('2026-12-20');
      expect(svgMarkup).toContain('2026-12-22');
      expect(svgMarkup).toContain('>AA<');
      expect(svgMarkup).toContain('>PP-OK<');
      expect(svgMarkup).toContain('IES Politécnico');
      expect(svgMarkup).toContain('Inversión de giro trifásica');
      expect(svgMarkup).toContain('practica02.ncad');
      expect(svgMarkup).toContain('1 de 2');
    }
  });

  it('backfills checkedDate and checkedFirm defaults on legacy documents and round-trips via store & URL', async () => {
    const legacyParsed = TitleBlockSchema.parse({
      drawnBy: 'Autor',
      date: '2026-01-10',
      firm: 'AU',
      title: 'Esquema legado',
    });
    expect(legacyParsed.checkedDate).toBe('');
    expect(legacyParsed.checkedFirm).toBe('');
    expect(legacyParsed.checkedBy).toBe('');

    const store = useDocumentStore.getState();
    store.newDocument();
    store.updateTitleBlock({
      drawnBy: 'L. Diseñador',
      date: '2026-12-21',
      firm: 'LD',
      checkedBy: 'M. Revisora',
      checkedDate: '2026-12-22',
      checkedFirm: 'MR',
    });

    const activeTb = useDocumentStore.getState().getActiveSheet().titleBlock;
    expect(activeTb.checkedBy).toBe('M. Revisora');
    expect(activeTb.checkedDate).toBe('2026-12-22');
    expect(activeTb.checkedFirm).toBe('MR');

    const hash = await encodeCircuitToHash(useDocumentStore.getState().document);
    const decoded = await decodeCircuitFromHash(hash);
    expect(decoded.ok).toBe(true);
    if (decoded.ok) {
      expect(decoded.document.sheets[0]?.titleBlock.checkedDate).toBe('2026-12-22');
      expect(decoded.document.sheets[0]?.titleBlock.checkedFirm).toBe('MR');
    }
  });
});
