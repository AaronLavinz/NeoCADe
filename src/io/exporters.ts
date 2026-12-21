import { getSheetMetrics } from '../canvas/sheetMetrics';
import type { SheetFormat } from '../model/types';

function stripBaseExtension(fileName: string): string {
  const cleaned = fileName.trim() || 'esquema';
  return cleaned
    .replace(/\.ncade$/i, '')
    .replace(/\.neocade\.json$/i, '')
    .replace(/\.json$/i, '')
    .replace(/\.svg$/i, '')
    .replace(/\.png$/i, '');
}

/**
 * Find the clean sheet root `<g data-neocade-sheet-root="true">` in the active DOM.
 */
export function findActiveSheetRoot(): SVGGElement | null {
  if (typeof document === 'undefined') {
    return null;
  }
  const el = document.querySelector('g[data-neocade-sheet-root="true"]');
  return el instanceof SVGGElement ? el : null;
}

/**
 * Build a standalone, camera-independent, UI-free SVG element cloned from `sheetRoot`.
 */
export function buildStandaloneSvgElement(
  sheetRoot: SVGGElement,
  format: SheetFormat
): SVGSVGElement {
  const metrics = getSheetMetrics(format);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  svg.setAttribute('viewBox', `0 0 ${metrics.width} ${metrics.height}`);
  svg.setAttribute('width', String(metrics.width));
  svg.setAttribute('height', String(metrics.height));

  // Crisp white sheet background
  const bg = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  bg.setAttribute('x', '0');
  bg.setAttribute('y', '0');
  bg.setAttribute('width', String(metrics.width));
  bg.setAttribute('height', String(metrics.height));
  bg.setAttribute('fill', '#FFFFFF');
  svg.appendChild(bg);

  const clone = sheetRoot.cloneNode(true) as SVGGElement;
  clone
    .querySelectorAll('.neocade-no-print, .neocade-grid, [data-neocade-selection="true"]')
    .forEach((node) => node.remove());

  svg.appendChild(clone);
  return svg;
}

/**
 * Serialize the active sheet to a standalone, clean SVG XML string.
 */
export function buildStandaloneSvg(
  sheetRoot: SVGGElement,
  format: SheetFormat
): string {
  const svg = buildStandaloneSvgElement(sheetRoot, format);
  const serializer = new XMLSerializer();
  return `<?xml version="1.0" encoding="UTF-8"?>\n${serializer.serializeToString(svg)}`;
}

function triggerBlobDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/**
 * Export the clean active sheet as a vector `.svg` file.
 */
export function exportSheetAsSvg(
  sheetRoot: SVGGElement,
  format: SheetFormat,
  baseFileName: string
): string {
  const svgString = buildStandaloneSvg(sheetRoot, format);
  const fileName = `${stripBaseExtension(baseFileName)}.svg`;
  const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  triggerBlobDownload(blob, fileName);
  return fileName;
}

/**
 * Export the clean active sheet as a high-resolution `.png` file (default 3x).
 */
export async function exportSheetAsPng(
  sheetRoot: SVGGElement,
  format: SheetFormat,
  baseFileName: string,
  scale: 2 | 3 = 3
): Promise<string> {
  const metrics = getSheetMetrics(format);
  const svgString = buildStandaloneSvg(sheetRoot, format);
  const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const svgUrl = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Failed to rasterize SVG'));
      image.src = svgUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = metrics.width * scale;
    canvas.height = metrics.height * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize 2D canvas context');
    }

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const pngBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error('Failed to encode PNG'));
        }
      }, 'image/png');
    });

    const fileName = `${stripBaseExtension(baseFileName)}.png`;
    triggerBlobDownload(pngBlob, fileName);
    return fileName;
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}
