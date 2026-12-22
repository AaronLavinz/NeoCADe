import type { SheetFormat } from '../model/types';

/**
 * Fixed ISO 7200 / IEC 61082 title block dimensions in integer grid units
 * (multiples of GRID_STEP = 10). Matches the usable inner width of A4_PORTRAIT
 * (~180 mm) and stays anchored to the bottom-right corner across all sheet formats.
 */
export const TITLE_BLOCK_WIDTH = 550;
export const TITLE_BLOCK_HEIGHT = 50;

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
    width: 840,
    height: 590,
    margin: 20,
    titleBlockWidth: TITLE_BLOCK_WIDTH,
    titleBlockHeight: TITLE_BLOCK_HEIGHT,
    columns: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'],
    rows: ['1', '2', '3', '4', '5'],
  },
  A4_PORTRAIT: {
    format: 'A4_PORTRAIT',
    width: 590,
    height: 840,
    margin: 20,
    titleBlockWidth: TITLE_BLOCK_WIDTH,
    titleBlockHeight: TITLE_BLOCK_HEIGHT,
    columns: ['A', 'B', 'C', 'D', 'E', 'F'],
    rows: ['1', '2', '3', '4', '5', '6', '7'],
  },
  A3_LANDSCAPE: {
    format: 'A3_LANDSCAPE',
    width: 1190,
    height: 840,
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
