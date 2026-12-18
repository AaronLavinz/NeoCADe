import type { SheetFormat } from '../model/types';
import { buildStandaloneSvgElement } from './exporters';

const PRINT_STYLE_ID = 'neocade-print-page-style';
const PRINT_HOST_ID = 'neocade-print-host';

function getPageSizeCss(format: SheetFormat): string {
  switch (format) {
    case 'A4_PORTRAIT':
      return 'A4 portrait';
    case 'A3_LANDSCAPE':
      return 'A3 landscape';
    case 'A4_LANDSCAPE':
    default:
      return 'A4 landscape';
  }
}

/**
 * Mount a clean vector SVG copy of the active sheet into `#neocade-print-host`,
 * configure `@page` orientation/size, and trigger `window.print()`.
 */
export function printSheetVector(
  sheetRoot: SVGGElement,
  format: SheetFormat
): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return;
  }

  let styleEl = document.getElementById(PRINT_STYLE_ID) as HTMLStyleElement | null;
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = PRINT_STYLE_ID;
    document.head.appendChild(styleEl);
  }
  styleEl.textContent = `@media print { @page { size: ${getPageSizeCss(format)}; margin: 5mm; } }`;

  const existingHost = document.getElementById(PRINT_HOST_ID);
  if (existingHost) {
    existingHost.remove();
  }

  const host = document.createElement('div');
  host.id = PRINT_HOST_ID;
  const svg = buildStandaloneSvgElement(sheetRoot, format);
  svg.style.width = '100%';
  svg.style.height = '100%';
  svg.style.display = 'block';
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  host.appendChild(svg);
  document.body.appendChild(host);
  document.body.classList.add('neocade-printing');

  const cleanup = () => {
    window.removeEventListener('afterprint', cleanup);
    document.body.classList.remove('neocade-printing');
    host.remove();
  };

  window.addEventListener('afterprint', cleanup);
  try {
    window.print();
  } catch {
    cleanup();
  }
}
