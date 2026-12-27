import type { SheetFormat } from '../model/types';

/**
 * Official ISO 5457 / ISO 7200 / IEC 60617 sheet metrics at 1 mm = 4 u.
 * (1 grid step = GRID_STEP = 10 u. = 2.5 mm, matching the IEC 60617 module M = 2.5 mm
 * and CADe_SIMU's A4/A3 grid density 1:1).
 *
 * - Reference grid border (letters/numbers): 5 mm = 20 u. (+ 5 mm @page print margin = 10 mm ISO 5457).
 * - Fixed ISO 7200 title block: 180 mm × 20 mm = 720 × 80 u., anchored to bottom-right across all formats.
 */
export const TITLE_BLOCK_WIDTH = 720;
export const TITLE_BLOCK_HEIGHT = 80;

export interface SheetMetrics {
  readonly format: SheetFormat;
  readonly width: number;
  readonly height: number;
  readonly margin: number;
  readonly titleBlockWidth: number;
  readonly titleBlockHeight: number;
  readonly columns: readonly string[];
  readonly rows: readonly string[];
}

export interface TitleBlockRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

const SHEET_METRICS: Readonly<Record<SheetFormat, SheetMetrics>> = {
  A4_LANDSCAPE: {
    format: 'A4_LANDSCAPE',
    width: 1190,
    height: 840,
    margin: 20,
    titleBlockWidth: TITLE_BLOCK_WIDTH,
    titleBlockHeight: TITLE_BLOCK_HEIGHT,
    columns: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'],
    rows: ['1', '2', '3', '4', '5'],
  },
  A4_PORTRAIT: {
    format: 'A4_PORTRAIT',
    width: 840,
    height: 1190,
    margin: 20,
    titleBlockWidth: TITLE_BLOCK_WIDTH,
    titleBlockHeight: TITLE_BLOCK_HEIGHT,
    columns: ['A', 'B', 'C', 'D', 'E', 'F'],
    rows: ['1', '2', '3', '4', '5', '6', '7'],
  },
  A3_LANDSCAPE: {
    format: 'A3_LANDSCAPE',
    width: 1680,
    height: 1190,
    margin: 20,
    titleBlockWidth: TITLE_BLOCK_WIDTH,
    titleBlockHeight: TITLE_BLOCK_HEIGHT,
    columns: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L'],
    rows: ['1', '2', '3', '4', '5', '6', '7'],
  },
};

export function getSheetMetrics(format: SheetFormat): SheetMetrics {
  return SHEET_METRICS[format];
}

/**
 * Compute the bottom-right anchored ISO 7200 / ISO 5457 title block bounding box
 * inside the sheet's inner IEC frame.
 */
export function getTitleBlockRect(metrics: SheetMetrics): TitleBlockRect {
  const innerX = metrics.margin;
  const innerY = metrics.margin;
  const innerW = metrics.width - metrics.margin * 2;
  const innerH = metrics.height - metrics.margin * 2;
  const width = Math.min(metrics.titleBlockWidth, innerW);
  const height = Math.min(metrics.titleBlockHeight, innerH);
  return {
    x: innerX + innerW - width,
    y: innerY + innerH - height,
    width,
    height,
  };
}
