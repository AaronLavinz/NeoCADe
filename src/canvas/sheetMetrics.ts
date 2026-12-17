import type { SheetFormat } from '../model/types';

export interface SheetMetrics {
  readonly format: SheetFormat;
  readonly width: number;
  readonly height: number;
  readonly margin: number;
  readonly titleBlockHeight: number;
  readonly columns: readonly string[];
  readonly rows: readonly string[];
}

const SHEET_METRICS: Readonly<Record<SheetFormat, SheetMetrics>> = {
  A4_LANDSCAPE: {
    format: 'A4_LANDSCAPE',
    width: 840,
    height: 590,
    margin: 20,
    titleBlockHeight: 56,
    columns: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'],
    rows: ['1', '2', '3', '4', '5'],
  },
  A4_PORTRAIT: {
    format: 'A4_PORTRAIT',
    width: 590,
    height: 840,
    margin: 20,
    titleBlockHeight: 56,
    columns: ['A', 'B', 'C', 'D', 'E', 'F'],
    rows: ['1', '2', '3', '4', '5', '6', '7'],
  },
  A3_LANDSCAPE: {
    format: 'A3_LANDSCAPE',
    width: 1190,
    height: 840,
    margin: 20,
    titleBlockHeight: 56,
    columns: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L'],
    rows: ['1', '2', '3', '4', '5', '6', '7'],
  },
};

export function getSheetMetrics(format: SheetFormat): SheetMetrics {
  return SHEET_METRICS[format];
}
