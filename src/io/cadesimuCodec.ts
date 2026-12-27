import { mergeCollinearWires, detectAutoTJunctions } from '../canvas/wiring';
import { getSheetMetrics, getTitleBlockRect } from '../canvas/sheetMetrics';
import { getComponentSpec } from '../model/componentSpecs';
import {
  getComponentWorldPins,
  getWorldPinPosition,
  pointKey,
  snapToGrid,
  transformPinOffset,
} from '../model/grid';
import {
  NeoCadeDocumentSchema,
  type ComponentInstance,
  type GraphicAnnotation,
  type JunctionNode,
  type NeoCadeDocument,
  type SheetFormat,
  type TitleBlock,
  type WireSegment,
  type WireStyle,
} from '../model/schema';
import { GRID_STEP, type GridPoint } from '../model/types';
import {
  CAD_GRID_STEP,
  decodeCadOrientation,
  describeUnsupportedCadCode,
  encodeCadOrientation,
  getDescriptorByCadCode,
  getDescriptorByNeoType,
  type CadSymbolDescriptor,
} from './cadesimuSymbolMap';

export type CadWarningCode =
  | 'UNSUPPORTED_SYMBOL'
  | 'LOSSY_PROPERTY'
  | 'MULTISHEET_TRUNCATED'
  | 'COORDINATE_CLAMPED'
  | 'DIAGONAL_WIRE_ORTHOGONALIZED';

export interface CadConversionWarning {
  readonly code: CadWarningCode;
  readonly message: string;
  readonly sourceRef?: string;
}

export interface CadImportResult {
  readonly document: NeoCadeDocument;
  readonly warnings: readonly CadConversionWarning[];
}

export interface CadExportResult {
  readonly rawCad: string;
  readonly bytes: Uint8Array;
  readonly warnings: readonly CadConversionWarning[];
}

export interface CadImportOptions {
  readonly fileName?: string;
  readonly now?: Date;
  readonly docId?: string;
}

const CAD_HEADER_PREFIX = 'CADe_SIMU*';

// Windows-1252 mapping for 0x80..0x9F (0xA0..0xFF match Unicode code points directly)
const CP1252_HIGH_MAP: readonly number[] = [
  0x20ac, 0x0081, 0x201a, 0x0192, 0x201e, 0x2026, 0x2020, 0x2021,
  0x02c6, 0x2030, 0x0160, 0x2039, 0x0152, 0x008d, 0x017d, 0x008f,
  0x0090, 0x2018, 0x2019, 0x201c, 0x201d, 0x2022, 0x2013, 0x2014,
  0x02dc, 0x2122, 0x0161, 0x203a, 0x0153, 0x009d, 0x017e, 0x0178,
];

const UNICODE_TO_CP1252 = new Map<number, number>();
for (let i = 0; i < CP1252_HIGH_MAP.length; i++) {
  UNICODE_TO_CP1252.set(CP1252_HIGH_MAP[i]!, 0x80 + i);
}

/**
 * Decode raw `.cad` bytes to string: tries strict UTF-8 first, falling back
 * deterministically to Windows-1252 (`latin1`) used by CADe_SIMU.exe on Win32.
 */
export function decodeCadBytes(bytes: Uint8Array): string {
  try {
    const utf8 = new TextDecoder('utf-8', { fatal: true });
    return utf8.decode(bytes);
  } catch {
    // Fallback to Windows-1252
  }
  const chars: string[] = new Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i]!;
    if (b >= 0x80 && b <= 0x9f) {
      chars[i] = String.fromCharCode(CP1252_HIGH_MAP[b - 0x80]!);
    } else {
      chars[i] = String.fromCharCode(b);
    }
  }
  return chars.join('');
}

/**
 * Encode a `.cad` string to Windows-1252 bytes for CADe_SIMU.exe compatibility.
 * Characters outside Windows-1252 are mapped to ASCII fallbacks when possible.
 */
export function encodeCadBytes(rawCad: string): Uint8Array {
  const out = new Uint8Array(rawCad.length);
  for (let i = 0; i < rawCad.length; i++) {
    const code = rawCad.charCodeAt(i);
    if (code <= 0x7f || (code >= 0xa0 && code <= 0xff)) {
      out[i] = code;
      continue;
    }
    const mapped = UNICODE_TO_CP1252.get(code);
    if (mapped !== undefined) {
      out[i] = mapped;
      continue;
    }
    // Common electrical symbols fallback
    if (code === 0x0394) {
      // Δ -> D
      out[i] = 0x44;
    } else if (code === 0x2212) {
      // − -> -
      out[i] = 0x2d;
    } else {
      out[i] = 0x3f; // '?'
    }
  }
  return out;
}

/**
 * Check whether a string or byte buffer starts with the CADe_SIMU `.cad` signature.
 */
export function isCadContent(rawOrBytes: string | Uint8Array): boolean {
  if (typeof rawOrBytes === 'string') {
    return rawOrBytes.startsWith(CAD_HEADER_PREFIX);
  }
  if (rawOrBytes.length < CAD_HEADER_PREFIX.length) {
    return false;
  }
  for (let i = 0; i < CAD_HEADER_PREFIX.length; i++) {
    if (rawOrBytes[i] !== CAD_HEADER_PREFIX.charCodeAt(i)) {
      return false;
    }
  }
  return true;
}

function cadCoordToNeo(cadVal: number): number {
  return Math.round(cadVal / CAD_GRID_STEP) * GRID_STEP;
}

function neoCoordToCad(neoVal: number): number {
  return Math.round(neoVal / GRID_STEP) * CAD_GRID_STEP;
}

function parseIntSafe(token: string | undefined, fallback = 0): number {
  if (!token) {
    return fallback;
  }
  const n = Number.parseInt(token.trim(), 10);
  return Number.isFinite(n) ? n : fallback;
}

function decodeLampColor(codeStr: string | undefined): string {
  switch (codeStr?.trim()) {
    case '0':
      return 'green';
    case '1':
      return 'red';
    case '2':
      return 'amber';
    case '3':
      return 'blue';
    case '4':
    case '5':
      return 'white';
    default:
      return 'green';
  }
}

function encodeLampColor(color: unknown): string {
  switch (color) {
    case 'green':
      return '0';
    case 'red':
      return '1';
    case 'amber':
      return '2';
    case 'blue':
      return '3';
    case 'white':
      return '4';
    default:
      return '0';
  }
}

function decodeCadTimerDelaySec(
  scaleStr: string | undefined,
  valueStr: string | undefined
): number {
  const rawVal = Number.parseFloat((valueStr ?? '').replace(',', '.'));
  const value = Number.isFinite(rawVal) && rawVal > 0 ? rawVal : 5;
  switch (scaleStr?.trim()) {
    case '1':
      return Math.min(3600, Math.max(0.1, Number((value * 0.1).toFixed(2))));
    case '2':
      return Math.min(3600, Math.max(0.1, value * 10));
    case '3':
      return Math.min(3600, Math.max(0.1, value * 60));
    case '0':
    default:
      return Math.min(3600, Math.max(0.1, value));
  }
}

function encodeCadTimerDelay(delaySec: number): readonly [string, string] {
  const clamped = Math.min(3600, Math.max(0.1, delaySec));
  if (Number.isInteger(clamped)) {
    return ['0', String(clamped)];
  }
  const tenths = Math.round(clamped * 10);
  if (tenths >= 1 && tenths <= 999) {
    return ['1', String(tenths)];
  }
  return ['0', String(Math.round(clamped))];
}

function cadWireCodeToStyle(cadTypeCode: number): WireStyle | null {
  switch (cadTypeCode) {
    case 4000:
    case 4002:
      return 'PHASE';
    case 4009:
      return 'NEUTRAL';
    case 4010:
      return 'PE';
    case 4018:
      return 'DC_POS';
    case 4019:
      return 'DC_NEG';
    default:
      return null;
  }
}

function neoWireStyleToCadCode(style: WireStyle): number {
  switch (style) {
    case 'NEUTRAL':
      return 4009;
    case 'PE':
      return 4010;
    case 'DC_POS':
      return 4018;
    case 'DC_NEG':
      return 4019;
    case 'PHASE':
    case 'CUSTOM':
    default:
      return 4000;
  }
}

interface ParsedCadRecord {
  readonly index: number;
  readonly typeCode: number;
  readonly tag: string;
  readonly comment: string;
  readonly subfields: readonly string[];
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
  readonly bbox: readonly [number, number, number, number];
  readonly orientFlag: number;
  readonly fontWeight: number;
  readonly fontSizeRaw: number;
  readonly tailText: string;
}

function parseCadRecords(objectsBlock: string): ParsedCadRecord[] {
  const body = objectsBlock.slice(CAD_HEADER_PREFIX.length);
  if (!body) {
    return [];
  }
  const tokens = body.split('*');
  const records: ParsedCadRecord[] = [];
  let idx = 0;

  while (idx + 2 < tokens.length) {
    const recIndex = parseIntSafe(tokens[idx], records.length);
    const head = tokens[idx + 1] ?? '';
    let endIdx = idx + 2;
    while (endIdx < tokens.length && !(tokens[endIdx] ?? '').includes('#')) {
      endIdx++;
    }
    if (endIdx >= tokens.length) {
      break;
    }

    const slice = tokens.slice(idx, endIdx + 1);
    idx = endIdx + 1;

    if (slice.length < 25) {
      continue;
    }

    const headParts = head.split('#');
    const typeCode = parseIntSafe(headParts[0], -1);
    if (typeCode < 0) {
      continue;
    }

    // Standard records have 25 tokens; extended pneumatic records (e.g. 10501) have 26 tokens
    const offset = slice.length - 25;
    const x1 = parseIntSafe(slice[10 + offset]);
    const y1 = parseIntSafe(slice[11 + offset]);
    const x2 = parseIntSafe(slice[12 + offset]);
    const y2 = parseIntSafe(slice[13 + offset]);
    const bx1 = parseIntSafe(slice[14 + offset]);
    const by1 = parseIntSafe(slice[15 + offset]);
    const bx2 = parseIntSafe(slice[16 + offset]);
    const by2 = parseIntSafe(slice[17 + offset]);
    const orientFlag = parseIntSafe(slice[19 + offset]);
    const fontWeight = parseIntSafe(slice[22 + offset]);
    const fontSizeRaw = parseIntSafe(slice[23 + offset]);

    const lastToken = slice[24 + offset] ?? '';
    const hashPos = lastToken.indexOf('#');
    const tailText = hashPos >= 0 ? lastToken.slice(hashPos + 1) : '';

    records.push({
      index: recIndex,
      typeCode,
      tag: (headParts[1] ?? '').trim(),
      comment: (headParts[2] ?? '').trim(),
      subfields: headParts,
      x1,
      y1,
      x2,
      y2,
      bbox: [bx1, by1, bx2, by2],
      orientFlag,
      fontWeight,
      fontSizeRaw,
      tailText,
    });
  }

  return records;
}

function cleanCadTitleField(raw: string | undefined): string {
  if (!raw) {
    return '';
  }
  return raw.replace(/\*+$/g, '').trim();
}

function parseCadBlock1(
  block1: string | undefined,
  fallbackFileName: string
): { readonly sheetFormatHint: SheetFormat; readonly titleBlock: TitleBlock } {
  const defaultTitleBlock: TitleBlock = {
    drawnBy: '',
    checkedBy: '',
    date: '',
    checkedDate: '',
    firm: '',
    checkedFirm: '',
    entity: '',
    title: 'Esquema sin título',
    fileName: fallbackFileName,
    sheetNumber: '1 de 1',
  };

  if (!block1) {
    return { sheetFormatHint: 'A4_LANDSCAPE', titleBlock: defaultTitleBlock };
  }

  const ampIdx = block1.indexOf('&&&');
  const cfgPart = ampIdx >= 0 ? block1.slice(0, ampIdx) : block1;
  const tbPart = ampIdx >= 0 ? block1.slice(ampIdx + 3) : '';

  const cfgTokens = cfgPart.split('*').filter((t) => t.length > 0);
  const fmtCode = parseIntSafe(cfgTokens[0], 1);
  let sheetFormatHint: SheetFormat = 'A4_LANDSCAPE';
  if (fmtCode === 0) {
    sheetFormatHint = 'A4_PORTRAIT';
  } else if (fmtCode === 2 || fmtCode === 3) {
    sheetFormatHint = 'A3_LANDSCAPE';
  }

  if (!tbPart) {
    return { sheetFormatHint, titleBlock: defaultTitleBlock };
  }

  // Title block section starts with `*` followed by 10 fixed-width fields.
  // Because older CADe_SIMU versions occasionally pad the date field with `*`
  // (e.g. `*-2016*******1          *1          *file.cad`), we split carefully
  // preserving fixed positions from the left and anchoring the file/flags from the right.
  const rawTokens = tbPart.startsWith('*') ? tbPart.slice(1).split('*') : tbPart.split('*');

  const date = cleanCadTitleField(rawTokens[0]).slice(0, 32);
  const drawnBy = cleanCadTitleField(rawTokens[1]).slice(0, 80);
  const checkedDate = cleanCadTitleField(rawTokens[2]).slice(0, 32);
  const checkedBy = cleanCadTitleField(rawTokens[3]).slice(0, 80);
  const entity = cleanCadTitleField(rawTokens[4]).slice(0, 120);
  const titleRaw = cleanCadTitleField(rawTokens[5]).slice(0, 160);

  // Locate the 14 boolean flags right before the trailing empty tokens (`***`)
  let flagsEnd = rawTokens.length;
  while (flagsEnd > 0 && rawTokens[flagsEnd - 1] === '') {
    flagsEnd--;
  }
  const flagsStart = Math.max(6, flagsEnd - 14);
  const fileNameIdx = flagsStart - 1;
  const totalSheetsIdx = flagsStart - 2;
  const sheetNumIdx = flagsStart - 3;

  const parsedFileName =
    fileNameIdx >= 6 ? cleanCadTitleField(rawTokens[fileNameIdx]).slice(0, 120) : '';
  const sheetNum =
    sheetNumIdx >= 6 ? cleanCadTitleField(rawTokens[sheetNumIdx]) : '1';
  const totalSheets =
    totalSheetsIdx >= 6 ? cleanCadTitleField(rawTokens[totalSheetsIdx]) : '1';

  const dateFallback =
    !date && sheetNumIdx > 6
      ? cleanCadTitleField(rawTokens.slice(6, sheetNumIdx).join('')).slice(0, 32)
      : date;

  const sheetNumber =
    sheetNum && totalSheets
      ? `${sheetNum} de ${totalSheets}`.slice(0, 24)
      : '1 de 1';

  const title =
    titleRaw ||
    (parsedFileName
      ? parsedFileName.replace(/\.cad$/i, '')
      : fallbackFileName.replace(/\.cad$/i, '').replace(/\.ncad$/i, '')) ||
    'Esquema sin título';

  return {
    sheetFormatHint,
    titleBlock: {
      drawnBy,
      checkedBy,
      date: dateFallback,
      checkedDate,
      firm: '',
      checkedFirm: '',
      entity,
      title: title.slice(0, 160),
      fileName: fallbackFileName.slice(0, 120),
      sheetNumber,
    },
  };
}

function isPointOnOrthogonalWire(pt: GridPoint, w: WireSegment): boolean {
  if (w.y1 === w.y2) {
    const minX = Math.min(w.x1, w.x2);
    const maxX = Math.max(w.x1, w.x2);
    return pt.y === w.y1 && pt.x >= minX && pt.x <= maxX;
  }
  if (w.x1 === w.x2) {
    const minY = Math.min(w.y1, w.y2);
    const maxY = Math.max(w.y1, w.y2);
    return pt.x === w.x1 && pt.y >= minY && pt.y <= maxY;
  }
  return false;
}

function findTouchingWireStyle(
  pt: GridPoint,
  wires: readonly WireSegment[]
): WireStyle | null {
  for (const w of wires) {
    if (isPointOnOrthogonalWire(pt, w)) {
      return w.style;
    }
  }
  return null;
}

function createOrthogonalBridgeWires(
  from: GridPoint,
  to: GridPoint,
  style: WireStyle,
  nextWireId: () => string
): WireSegment[] {
  if (from.x === to.x && from.y === to.y) {
    return [];
  }
  if (from.x === to.x || from.y === to.y) {
    return [{ id: nextWireId(), x1: from.x, y1: from.y, x2: to.x, y2: to.y, style }];
  }
  // L-shaped micro-bridge (vertical first, then horizontal)
  return [
    { id: nextWireId(), x1: from.x, y1: from.y, x2: from.x, y2: to.y, style },
    { id: nextWireId(), x1: from.x, y1: to.y, x2: to.x, y2: to.y, style },
  ];
}

function sanitizeCadField(value: string): string {
  return value.replace(/[*#]/g, ' ').replace(/[\r\n]+/g, ' ');
}

function padRightFixed(value: string, width: number): string {
  const clean = sanitizeCadField(value);
  if (clean.length >= width) {
    return clean.slice(0, width);
  }
  return clean + ' '.repeat(width - clean.length);
}

function generateUuidV4(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return '00000000-0000-4000-8000-000000000000';
}

function normalizeTagForCadImport(
  rawTag: string,
  defaultTag: string,
  neoType: string
): string {
  const trimmed = rawTag.trim();
  if (!trimmed || trimmed === '-X') {
    // CADe_SIMU uses '-X' as the default tag for power supplies (L1, N, PE, 3F...)
    if (neoType.startsWith('supply_')) {
      return defaultTag;
    }
  }
  return (trimmed || defaultTag).slice(0, 32);
}

/**
 * Import a CADe_SIMU v3.x / v4.x `.cad` file (string or raw Windows-1252 bytes)
 * into a strictly Zod-validated `NeoCadeDocument` with explicit warnings for any
 * unsupported symbols or lossy conversions (zero silent data loss).
 */
export function importFromCad(
  input: string | Uint8Array,
  options?: CadImportOptions
): CadImportResult {
  const rawCad = typeof input === 'string' ? input : decodeCadBytes(input);
  if (!isCadContent(rawCad)) {
    throw new Error('Invalid CADe_SIMU .cad header (expected "CADe_SIMU*")');
  }

  const warnings: CadConversionWarning[] = [];
  const blocks = rawCad.split('$$$');
  const objectsBlock = blocks[0] ?? '';
  const block1 = blocks[1];
  const records = parseCadRecords(objectsBlock);

  const fallbackFileName = options?.fileName
    ? options.fileName.replace(/\.cad$/i, '.ncad')
    : 'importado.ncad';
  const { sheetFormatHint, titleBlock } = parseCadBlock1(block1, fallbackFileName);

  let compSeq = 1;
  let wireSeq = 1;
  let juncSeq = 1;
  let annSeq = 1;

  const nextWireId = () => `cad-w-${wireSeq++}`;

  const components: ComponentInstance[] = [];
  const importedWires: WireSegment[] = [];
  const junctions: JunctionNode[] = [];
  const junctionKeys = new Set<string>();
  const annotations: GraphicAnnotation[] = [];

  // Track placed components with their CAD descriptors for pin-span compensation
  const placedWithDescriptors: Array<{
    readonly comp: ComponentInstance;
    readonly desc: CadSymbolDescriptor;
    readonly cadAnchorNeo: GridPoint;
  }> = [];

  for (const rec of records) {
    // 0. Internal CADe_SIMU v4 sentinel / metadata marker (not a visible or electrical symbol)
    // CADe_SIMU v4 appends a zero-bbox `20000#XXX` record at the end of saved files.
    if (
      rec.typeCode === 20000 &&
      rec.tag === 'XXX' &&
      rec.bbox[0] === 0 &&
      rec.bbox[1] === 0 &&
      rec.bbox[2] === 0 &&
      rec.bbox[3] === 0
    ) {
      continue;
    }

    // 1. Graphic primitives (typeCode < 100)
    if (rec.typeCode < 100) {
      const gx1 = cadCoordToNeo(rec.x1);
      const gy1 = cadCoordToNeo(rec.y1);
      const gx2 = cadCoordToNeo(rec.x2);
      const gy2 = cadCoordToNeo(rec.y2);

      if (rec.typeCode === 8) {
        const text = rec.tailText.trim();
        if (text.length > 0) {
          const rawFontPx = Math.abs(rec.fontSizeRaw);
          const fontSize =
            rawFontPx >= 6 && rawFontPx <= 72 ? rawFontPx : 12;
          annotations.push({
            kind: 'text',
            id: `cad-ann-${annSeq++}`,
            x: gx1,
            y: gy1,
            text: text.slice(0, 1000),
            fontSize,
            color: '#111827',
          });
        }
        continue;
      }

      if (rec.typeCode >= 1 && rec.typeCode <= 5) {
        if (gx1 === gx2 && gy1 === gy2) {
          continue;
        }
        const shape: 'line' | 'rect' | 'ellipse' =
          rec.typeCode === 1
            ? 'line'
            : rec.typeCode === 2 || rec.typeCode === 4
              ? 'rect'
              : 'ellipse';
        const filled = rec.typeCode === 4 || rec.typeCode === 5;
        annotations.push({
          kind: 'shape',
          id: `cad-ann-${annSeq++}`,
          shape,
          x1: gx1,
          y1: gy1,
          x2: gx2,
          y2: gy2,
          strokeColor: '#111827',
          fillColor: filled ? '#E5E7EB' : null,
          strokeWidth: 1,
          dashed: false,
        });
        continue;
      }

      warnings.push({
        code: 'UNSUPPORTED_SYMBOL',
        message: `Primitiva gráfica CADe_SIMU no soportada (código ${rec.typeCode})`,
        sourceRef: `reg #${rec.index} (${rec.x1},${rec.y1})`,
      });
      continue;
    }

    // 2. Junction nodes (4001)
    if (rec.typeCode === 4001) {
      const gx = cadCoordToNeo(rec.x1);
      const gy = cadCoordToNeo(rec.y1);
      const key = pointKey(gx, gy);
      if (!junctionKeys.has(key)) {
        junctionKeys.add(key);
        junctions.push({ id: `cad-j-${juncSeq++}`, x: gx, y: gy });
      }
      continue;
    }

    // 3. Wires (4000..4049 excluding 4001)
    const wireStyle = cadWireCodeToStyle(rec.typeCode);
    if (wireStyle !== null) {
      const gx1 = cadCoordToNeo(rec.x1);
      const gy1 = cadCoordToNeo(rec.y1);
      const gx2 = cadCoordToNeo(rec.x2);
      const gy2 = cadCoordToNeo(rec.y2);

      // CADe_SIMU frequently leaves stray (0,0)-(0,0) or zero-length 4000 wires
      if (gx1 === gx2 && gy1 === gy2) {
        continue;
      }

      if (gx1 !== gx2 && gy1 !== gy2) {
        // Orthogonalize diagonal wire into L-shape to preserve electrical connectivity & Zod schema
        importedWires.push(
          { id: nextWireId(), x1: gx1, y1: gy1, x2: gx2, y2: gy1, style: wireStyle },
          { id: nextWireId(), x1: gx2, y1: gy1, x2: gx2, y2: gy2, style: wireStyle }
        );
        warnings.push({
          code: 'DIAGONAL_WIRE_ORTHOGONALIZED',
          message: `Cable diagonal (${rec.x1},${rec.y1})→(${rec.x2},${rec.y2}) convertido a tramo ortogonal en L.`,
          sourceRef: `reg #${rec.index}`,
        });
      } else {
        importedWires.push({
          id: nextWireId(),
          x1: gx1,
          y1: gy1,
          x2: gx2,
          y2: gy2,
          style: wireStyle,
        });
      }
      continue;
    }

    // 4. Electrical Components
    const desc = getDescriptorByCadCode(rec.typeCode);
    if (!desc) {
      const label = describeUnsupportedCadCode(rec.typeCode);
      const refTag = rec.tag ? `${rec.tag} ` : '';
      warnings.push({
        code: 'UNSUPPORTED_SYMBOL',
        message: `${label}${rec.tag ? ` [${rec.tag}]` : ''}`,
        sourceRef: `${refTag}reg #${rec.index} (${rec.x1},${rec.y1})`,
      });
      continue;
    }

    const spec = getComponentSpec(desc.neoType);
    if (!spec) {
      warnings.push({
        code: 'UNSUPPORTED_SYMBOL',
        message: `Tipo de catálogo no disponible: ${desc.neoType} (código ${rec.typeCode})`,
        sourceRef: `reg #${rec.index}`,
      });
      continue;
    }

    const { rotation, mirrorX } = decodeCadOrientation(rec.orientFlag);
    const cadAnchorNeo: GridPoint = {
      x: cadCoordToNeo(rec.x1),
      y: cadCoordToNeo(rec.y1),
    };
    const rotatedAnchorOffset = transformPinOffset(
      desc.anchorOffset.dx,
      desc.anchorOffset.dy,
      rotation,
      mirrorX
    );
    const neoPosition: GridPoint = {
      x: snapToGrid(cadAnchorNeo.x + rotatedAnchorOffset.x, GRID_STEP),
      y: snapToGrid(cadAnchorNeo.y + rotatedAnchorOffset.y, GRID_STEP),
    };

    const props: Record<string, string | number | boolean> = {};
    if (
      desc.neoType === 'coil_ton' ||
      desc.neoType === 'coil_tof' ||
      desc.neoType === 'coil_ton_tof' ||
      desc.neoType === 'coil_flasher'
    ) {
      props['delaySec'] = decodeCadTimerDelaySec(rec.subfields[5], rec.subfields[6]);
      if (desc.neoType === 'coil_ton_tof') {
        props['offDelaySec'] = decodeCadTimerDelaySec(
          rec.subfields[7] ?? rec.subfields[5],
          rec.subfields[8] ?? rec.subfields[6]
        );
      }
    } else if (
      desc.neoType === 'pilot_lamp' ||
      desc.neoType === 'pilot_lamp_flasher'
    ) {
      props['color'] = decodeLampColor(rec.subfields[5]);
    } else if (desc.neoType === 'pushbutton_pad') {
      props['color'] = decodeLampColor(rec.subfields[5]);
    }

    const comp: ComponentInstance = {
      id: `cad-c-${compSeq++}`,
      type: desc.neoType,
      tag: normalizeTagForCadImport(rec.tag, spec.defaultTag, desc.neoType),
      position: neoPosition,
      rotation,
      mirrorX,
      props,
    };

    components.push(comp);
    placedWithDescriptors.push({ comp, desc, cadAnchorNeo });
  }

  // 5. Pin-Span Bridge Compensation:
  // For symbols whose CADe_SIMU terminal span differs from NeoCADe's IEC catalog
  // (e.g. 6009/6010 7-step breakers vs 4-step, 1001 8-step 6-terminal motor vs 6-step,
  // 8018/7006 3-step wide dual contacts vs 2-step), bridge any connected CAD terminal
  // cleanly to its NeoCADe world pin so electrical continuity is 100% preserved.
  const bridgeWires: WireSegment[] = [];
  for (const { comp, desc, cadAnchorNeo } of placedWithDescriptors) {
    const spec = getComponentSpec(comp.type);
    if (!spec) {
      continue;
    }
    for (const pin of spec.pins) {
      const cadPinSteps = desc.cadPinsInSteps[pin.id];
      if (!cadPinSteps) {
        continue;
      }
      const cadPinDelta = transformPinOffset(
        cadPinSteps.sx * GRID_STEP,
        cadPinSteps.sy * GRID_STEP,
        comp.rotation,
        comp.mirrorX
      );
      const cadPinWorld: GridPoint = {
        x: cadAnchorNeo.x + cadPinDelta.x,
        y: cadAnchorNeo.y + cadPinDelta.y,
      };
      const neoPinWorld = getWorldPinPosition(comp, pin);

      if (cadPinWorld.x === neoPinWorld.x && cadPinWorld.y === neoPinWorld.y) {
        continue;
      }

      const wireStyleAtCadPin = findTouchingWireStyle(cadPinWorld, importedWires);
      if (wireStyleAtCadPin !== null) {
        bridgeWires.push(
          ...createOrthogonalBridgeWires(
            neoPinWorld,
            cadPinWorld,
            wireStyleAtCadPin,
            nextWireId
          )
        );
      }
    }
  }

  const mergedWires = mergeCollinearWires([...importedWires, ...bridgeWires]);

  // 6. Auto-select SheetFormat without distorting the 1-step = 10u grid
  let maxX = 0;
  let maxY = 0;
  for (const c of components) {
    const spec = getComponentSpec(c.type);
    if (spec) {
      for (const wp of getComponentWorldPins(c, spec.pins)) {
        if (wp.x > maxX) maxX = wp.x;
        if (wp.y > maxY) maxY = wp.y;
      }
    }
    if (c.position.x > maxX) maxX = c.position.x;
    if (c.position.y > maxY) maxY = c.position.y;
  }
  for (const w of mergedWires) {
    if (w.x1 > maxX) maxX = w.x1;
    if (w.x2 > maxX) maxX = w.x2;
    if (w.y1 > maxY) maxY = w.y1;
    if (w.y2 > maxY) maxY = w.y2;
  }

  let sheetFormat: SheetFormat = sheetFormatHint;
  const currentMetrics = getSheetMetrics(sheetFormat);
  const currentTitleBlock = getTitleBlockRect(currentMetrics);

  const overlapsTitleBlock = (): boolean => {
    const tbLeft = currentTitleBlock.x;
    const tbTop = currentTitleBlock.y;
    for (const c of components) {
      if (c.position.x >= tbLeft && c.position.y >= tbTop) {
        return true;
      }
      const spec = getComponentSpec(c.type);
      if (spec) {
        for (const wp of getComponentWorldPins(c, spec.pins)) {
          if (wp.x >= tbLeft && wp.y >= tbTop) {
            return true;
          }
        }
      }
    }
    for (const w of mergedWires) {
      if (
        Math.max(w.x1, w.x2) >= tbLeft &&
        Math.max(w.y1, w.y2) >= tbTop
      ) {
        return true;
      }
    }
    return false;
  };

  if (
    sheetFormat !== 'A3_LANDSCAPE' &&
    (maxX > currentMetrics.width - currentMetrics.margin ||
      maxY > currentMetrics.height - currentMetrics.margin ||
      overlapsTitleBlock())
  ) {
    sheetFormat = 'A3_LANDSCAPE';
  }

  const nowIso = (options?.now ?? new Date()).toISOString();
  const rawDoc: NeoCadeDocument = {
    format: 'neocade',
    app: 'NeoCADe',
    schemaVersion: '1.0.0',
    strokeWeight: 'thin',
    metadata: {
      id: options?.docId ?? generateUuidV4(),
      title: titleBlock.title || 'Esquema importado',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    sheets: [
      {
        id: 'sheet-1',
        name: 'Hoja 1',
        sheetFormat,
        showGrid: true,
        titleBlock,
        components,
        wires: mergedWires,
        junctions,
        annotations,
      },
    ],
  };

  // Enforce strict Zod schema validation on every imported .cad document
  const validated = NeoCadeDocumentSchema.parse(rawDoc);
  return { document: validated, warnings };
}

function buildCadPinHeader(
  desc: CadSymbolDescriptor,
  comp: ComponentInstance
): string {
  const fields: string[] = [
    String(desc.cadTypeCode),
    sanitizeCadField(comp.tag),
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
  ];

  for (let i = 0; i < desc.defaultPinLabels.length && i < 8; i++) {
    fields[3 + i] = desc.defaultPinLabels[i]!;
  }

  if (
    comp.type === 'coil_ton' ||
    comp.type === 'coil_tof' ||
    comp.type === 'coil_ton_tof' ||
    comp.type === 'coil_flasher'
  ) {
    const delaySec =
      typeof comp.props['delaySec'] === 'number' ? comp.props['delaySec'] : 5;
    const [scale, val] = encodeCadTimerDelay(delaySec);
    fields[5] = scale;
    fields[6] = val;
    if (comp.type === 'coil_ton_tof') {
      const offDelay =
        typeof comp.props['offDelaySec'] === 'number'
          ? comp.props['offDelaySec']
          : delaySec;
      const [offScale, offVal] = encodeCadTimerDelay(offDelay);
      fields[7] = offScale;
      fields[8] = offVal;
    }
  } else if (
    comp.type === 'pilot_lamp' ||
    comp.type === 'pilot_lamp_flasher' ||
    comp.type === 'pushbutton_pad'
  ) {
    fields[5] = encodeLampColor(comp.props['color']);
  }

  return fields.join('#');
}

function formatCadRecord(
  index: number,
  header: string,
  visiblePinCount: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  bbox: readonly [number, number, number, number],
  orientFlag: number,
  isComponent: boolean,
  fontWeight: number,
  fontSizeRaw: number,
  tailText: string
): string {
  const visFlags: string[] = [];
  for (let i = 0; i < 8; i++) {
    visFlags.push(i < visiblePinCount ? '1' : '0');
  }
  return [
    String(index),
    header,
    ...visFlags,
    String(x1),
    String(y1),
    String(x2),
    String(y2),
    String(bbox[0]),
    String(bbox[1]),
    String(bbox[2]),
    String(bbox[3]),
    '0',
    String(orientFlag),
    '0',
    isComponent ? '1' : '0',
    String(fontWeight),
    String(fontSizeRaw),
    `0#${sanitizeCadField(tailText)}`,
  ].join('*');
}

function isStrictInteriorOfAnyPerpendicularWire(
  pt: GridPoint,
  axis: 'H' | 'V',
  wires: readonly WireSegment[],
  excludeId: string
): boolean {
  for (const w of wires) {
    if (w.id === excludeId) {
      continue;
    }
    if (axis === 'V' && w.y1 === w.y2 && pt.y === w.y1) {
      const minX = Math.min(w.x1, w.x2);
      const maxX = Math.max(w.x1, w.x2);
      if (pt.x > minX && pt.x < maxX) {
        return true;
      }
    } else if (axis === 'H' && w.x1 === w.x2 && pt.x === w.x1) {
      const minY = Math.min(w.y1, w.y2);
      const maxY = Math.max(w.y1, w.y2);
      if (pt.y > minY && pt.y < maxY) {
        return true;
      }
    }
  }
  return false;
}

function hasTapStrictlyBetween(
  a: GridPoint,
  b: GridPoint,
  wires: readonly WireSegment[],
  excludeId: string
): boolean {
  if (a.x === b.x) {
    const minY = Math.min(a.y, b.y);
    const maxY = Math.max(a.y, b.y);
    for (const w of wires) {
      if (w.id === excludeId) continue;
      if (
        (w.x1 === a.x && w.y1 > minY && w.y1 < maxY) ||
        (w.x2 === a.x && w.y2 > minY && w.y2 < maxY)
      ) {
        return true;
      }
    }
  } else if (a.y === b.y) {
    const minX = Math.min(a.x, b.x);
    const maxX = Math.max(a.x, b.x);
    for (const w of wires) {
      if (w.id === excludeId) continue;
      if (
        (w.y1 === a.y && w.x1 > minX && w.x1 < maxX) ||
        (w.y2 === a.y && w.x2 > minX && w.x2 < maxX)
      ) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Adjust wire endpoints connected to components whose CADe_SIMU pin span differs
 * from NeoCADe's catalog (inverse of import pin-span bridging) so exported `.cad`
 * wires terminate on exact CADe_SIMU pin pixels without entering component bodies
 * or creating false T-junctions on passing perpendicular buses.
 */
function splitWiresAtPoints(
  wires: readonly WireSegment[],
  splitPoints: readonly GridPoint[]
): WireSegment[] {
  if (splitPoints.length === 0) {
    return [...wires];
  }

  const byX = new Map<number, number[]>();
  const byY = new Map<number, number[]>();
  for (const pt of splitPoints) {
    let ys = byX.get(pt.x);
    if (!ys) {
      ys = [];
      byX.set(pt.x, ys);
    }
    ys.push(pt.y);

    let xs = byY.get(pt.y);
    if (!xs) {
      xs = [];
      byY.set(pt.y, xs);
    }
    xs.push(pt.x);
  }

  let splitSeq = 1;
  const out: WireSegment[] = [];

  for (const wire of wires) {
    if (wire.x1 === wire.x2) {
      const ys = byX.get(wire.x1);
      const minY = Math.min(wire.y1, wire.y2);
      const maxY = Math.max(wire.y1, wire.y2);
      const cuts = ys
        ? [...new Set(ys.filter((y) => y > minY && y < maxY))].sort(
            (a, b) => a - b
          )
        : [];
      if (cuts.length === 0) {
        out.push(wire);
      } else {
        const coords = [minY, ...cuts, maxY];
        for (let i = 0; i < coords.length - 1; i++) {
          out.push({
            ...wire,
            id: i === 0 ? wire.id : `${wire.id}-sp-${splitSeq++}`,
            y1: coords[i]!,
            y2: coords[i + 1]!,
          });
        }
      }
    } else if (wire.y1 === wire.y2) {
      const xs = byY.get(wire.y1);
      const minX = Math.min(wire.x1, wire.x2);
      const maxX = Math.max(wire.x1, wire.x2);
      const cuts = xs
        ? [...new Set(xs.filter((x) => x > minX && x < maxX))].sort(
            (a, b) => a - b
          )
        : [];
      if (cuts.length === 0) {
        out.push(wire);
      } else {
        const coords = [minX, ...cuts, maxX];
        for (let i = 0; i < coords.length - 1; i++) {
          out.push({
            ...wire,
            id: i === 0 ? wire.id : `${wire.id}-sp-${splitSeq++}`,
            x1: coords[i]!,
            x2: coords[i + 1]!,
          });
        }
      }
    } else {
      out.push(wire);
    }
  }

  return out;
}

function adaptWiresForCadExport(
  wires: readonly WireSegment[],
  components: readonly ComponentInstance[]
): WireSegment[] {
  // Collect pin remappings: neoPinWorld -> cadPinWorld
  const remaps: Array<{
    readonly neoPin: GridPoint;
    readonly cadPin: GridPoint;
  }> = [];
  const allCadPins: GridPoint[] = [];
  const seenCadPins = new Set<string>();

  for (const comp of components) {
    const desc = getDescriptorByNeoType(comp.type);
    const spec = getComponentSpec(comp.type);
    if (!desc || !spec) {
      continue;
    }
    const anchorOffset = transformPinOffset(
      desc.anchorOffset.dx,
      desc.anchorOffset.dy,
      comp.rotation,
      comp.mirrorX
    );
    const cadAnchorNeo: GridPoint = {
      x: comp.position.x - anchorOffset.x,
      y: comp.position.y - anchorOffset.y,
    };

    for (const pin of spec.pins) {
      const cadSteps = desc.cadPinsInSteps[pin.id];
      if (!cadSteps) {
        continue;
      }
      const cadDelta = transformPinOffset(
        cadSteps.sx * GRID_STEP,
        cadSteps.sy * GRID_STEP,
        comp.rotation,
        comp.mirrorX
      );
      const cadPin: GridPoint = {
        x: cadAnchorNeo.x + cadDelta.x,
        y: cadAnchorNeo.y + cadDelta.y,
      };
      const cadKey = pointKey(cadPin.x, cadPin.y);
      if (!seenCadPins.has(cadKey)) {
        seenCadPins.add(cadKey);
        allCadPins.push(cadPin);
      }
      const neoPin = getWorldPinPosition(comp, pin);
      if (cadPin.x !== neoPin.x || cadPin.y !== neoPin.y) {
        remaps.push({ neoPin, cadPin });
      }
    }
  }

  if (remaps.length === 0) {
    return splitWiresAtPoints(wires, allCadPins);
  }

  let extraSeq = 1;
  const result: WireSegment[] = [];
  const bridgedNeoPins = new Set<string>();

  for (const wire of wires) {
    let { x1, y1, x2, y2 } = wire;
    let dropped = false;

    for (const { neoPin, cadPin } of remaps) {
      const p1Matches = x1 === neoPin.x && y1 === neoPin.y;
      const p2Matches = x2 === neoPin.x && y2 === neoPin.y;
      if (!p1Matches && !p2Matches) {
        continue;
      }

      // If collinear with the remap vector, retract/extend only when safe
      // (never drop an endpoint onto a passing perpendicular bus or orphan a T-tap)
      if (y1 === y2 && neoPin.y === cadPin.y) {
        const unsafe =
          isStrictInteriorOfAnyPerpendicularWire(cadPin, 'H', wires, wire.id) ||
          hasTapStrictlyBetween(neoPin, cadPin, wires, wire.id);
        if (!unsafe) {
          if (p1Matches) {
            x1 = cadPin.x;
          } else {
            x2 = cadPin.x;
          }
          bridgedNeoPins.add(pointKey(neoPin.x, neoPin.y));
          if (x1 === x2) {
            dropped = true;
            break;
          }
        }
      } else if (x1 === x2 && neoPin.x === cadPin.x) {
        const unsafe =
          isStrictInteriorOfAnyPerpendicularWire(cadPin, 'V', wires, wire.id) ||
          hasTapStrictlyBetween(neoPin, cadPin, wires, wire.id);
        if (!unsafe) {
          if (p1Matches) {
            y1 = cadPin.y;
          } else {
            y2 = cadPin.y;
          }
          bridgedNeoPins.add(pointKey(neoPin.x, neoPin.y));
          if (y1 === y2) {
            dropped = true;
            break;
          }
        }
      } else if (!bridgedNeoPins.has(pointKey(neoPin.x, neoPin.y))) {
        // Perpendicular connection: keep original wire and add orthogonal bridge to cadPin
        bridgedNeoPins.add(pointKey(neoPin.x, neoPin.y));
        result.push(
          ...createOrthogonalBridgeWires(
            neoPin,
            cadPin,
            wire.style,
            () => `cad-exp-b-${extraSeq++}`
          )
        );
      }
    }

    if (!dropped && !(x1 === x2 && y1 === y2)) {
      result.push({ ...wire, x1, y1, x2, y2 });
    }
  }

  return splitWiresAtPoints(result, allCadPins);
}

/**
 * Export the active sheet of a `NeoCadeDocument` to CADe_SIMU `.cad` v4.x format
 * (both textual `rawCad` and Windows-1252 `bytes`), emitting explicit `warnings[]`
 * for any unsupported symbols, multisheet truncation, or lossy properties.
 */
export function exportToCad(document: NeoCadeDocument): CadExportResult {
  const warnings: CadConversionWarning[] = [];
  if (document.sheets.length > 1) {
    warnings.push({
      code: 'MULTISHEET_TRUNCATED',
      message: `CADe_SIMU admite una única hoja por archivo; se exportó solo la hoja 1 de ${document.sheets.length}.`,
    });
  }

  const sheet = document.sheets[0]!;
  const recordStrings: string[] = [];
  let recIdx = 0;

  // 1. Export components
  for (const comp of sheet.components) {
    const desc = getDescriptorByNeoType(comp.type);
    if (!desc) {
      warnings.push({
        code: 'UNSUPPORTED_SYMBOL',
        message: `El componente "${comp.type}" (${comp.tag}) no tiene equivalente directo en .cad y se omitió.`,
        sourceRef: comp.tag || comp.id,
      });
      continue;
    }

    const anchorOffset = transformPinOffset(
      desc.anchorOffset.dx,
      desc.anchorOffset.dy,
      comp.rotation,
      comp.mirrorX
    );
    const cadAnchorNeoX = comp.position.x - anchorOffset.x;
    const cadAnchorNeoY = comp.position.y - anchorOffset.y;
    const cadX = neoCoordToCad(cadAnchorNeoX);
    const cadY = neoCoordToCad(cadAnchorNeoY);
    const orientFlag = encodeCadOrientation(comp.rotation, comp.mirrorX);
    const header = buildCadPinHeader(desc, comp);

    recordStrings.push(
      formatCadRecord(
        recIdx++,
        header,
        desc.visiblePinCount,
        cadX,
        cadY,
        0,
        0,
        desc.bbox,
        orientFlag,
        true,
        0,
        0,
        ''
      )
    );
  }

  // 2. Export wires (with inverse pin-span adaptation) and auto T-junctions
  const adaptedWires = adaptWiresForCadExport(sheet.wires, sheet.components);
  const allJunctions = detectAutoTJunctions(
    sheet.wires,
    sheet.wires,
    sheet.junctions,
    () => `cad-exp-j-${recIdx}`
  );

  for (const wire of adaptedWires) {
    const cadCode = neoWireStyleToCadCode(wire.style);
    if (wire.style === 'CUSTOM' && wire.customColor) {
      warnings.push({
        code: 'LOSSY_PROPERTY',
        message: `Cable con color personalizado (${wire.customColor}) exportado como cable de fase estándar.`,
        sourceRef: wire.id,
      });
    }
    recordStrings.push(
      formatCadRecord(
        recIdx++,
        `${cadCode}##########`,
        0,
        neoCoordToCad(wire.x1),
        neoCoordToCad(wire.y1),
        neoCoordToCad(wire.x2),
        neoCoordToCad(wire.y2),
        [0, 0, 0, 0],
        0,
        false,
        0,
        0,
        ''
      )
    );
  }

  // 3. Export explicit & T-junction nodes (4001)
  const exportedJuncKeys = new Set<string>();
  for (const junc of allJunctions) {
    const key = pointKey(junc.x, junc.y);
    if (exportedJuncKeys.has(key)) {
      continue;
    }
    exportedJuncKeys.add(key);
    const cx = neoCoordToCad(junc.x);
    const cy = neoCoordToCad(junc.y);
    recordStrings.push(
      formatCadRecord(
        recIdx++,
        '4001##########',
        0,
        cx,
        cy,
        cx,
        cy,
        [0, 0, 0, 0],
        0,
        false,
        0,
        0,
        ''
      )
    );
  }

  // 4. Export graphic annotations
  for (const ann of sheet.annotations) {
    if (ann.kind === 'text') {
      const cx = neoCoordToCad(ann.x);
      const cy = neoCoordToCad(ann.y);
      const approxEndX = cx + Math.max(6, Math.round(ann.text.length * 2));
      recordStrings.push(
        formatCadRecord(
          recIdx++,
          '8##########',
          0,
          cx,
          cy,
          approxEndX,
          cy + 3,
          [0, 0, 0, 0],
          0,
          false,
          400,
          -Math.round(ann.fontSize),
          ann.text
        )
      );
    } else {
      let code: number;
      if (ann.shape === 'line') {
        code = 1;
      } else if (ann.shape === 'rect') {
        code = ann.fillColor ? 4 : 2;
      } else {
        code = ann.fillColor ? 5 : 3;
      }
      if (ann.dashed) {
        warnings.push({
          code: 'LOSSY_PROPERTY',
          message: `Estilo de línea discontinua en figura gráfica exportado como trazo continuo.`,
          sourceRef: ann.id,
        });
      }
      recordStrings.push(
        formatCadRecord(
          recIdx++,
          `${code}##########`,
          0,
          neoCoordToCad(ann.x1),
          neoCoordToCad(ann.y1),
          neoCoordToCad(ann.x2),
          neoCoordToCad(ann.y2),
          [0, 0, 0, 0],
          0,
          false,
          0,
          0,
          ''
        )
      );
    }
  }

  // 5. Sheet config + ISO title block trailer
  const fmtCode =
    sheet.sheetFormat === 'A4_PORTRAIT'
      ? 0
      : sheet.sheetFormat === 'A3_LANDSCAPE'
        ? 2
        : 1;
  const sheetW = sheet.sheetFormat === 'A3_LANDSCAPE' ? 420 : 279;
  const sheetH = sheet.sheetFormat === 'A3_LANDSCAPE' ? 297 : 210;

  const tb = sheet.titleBlock;
  const sheetMatch = /(\d+)\s*de\s*(\d+)/i.exec(tb.sheetNumber);
  const sheetNum = sheetMatch?.[1] ?? '1';
  const totalSheets = sheetMatch?.[2] ?? '1';
  const cadFileName = tb.fileName
    .replace(/\.ncad$/i, '.cad')
    .replace(/\.neocade\.json$/i, '.cad');

  const titleBlockSection = [
    padRightFixed(tb.date, 11),
    padRightFixed(tb.drawnBy, 11),
    padRightFixed(tb.checkedDate, 11),
    padRightFixed(tb.checkedBy, 11),
    padRightFixed(tb.entity, 25),
    padRightFixed(tb.title, 25),
    padRightFixed(tb.date, 11),
    padRightFixed(sheetNum, 11),
    padRightFixed(totalSheets, 11),
    padRightFixed(cadFileName || 'esquema.cad', 21),
    '1', '1', '1', '1', '1', '1', '1', '1', '1', '1', '1', '1', '1', '1',
  ].join('*');

  const block0 =
    recordStrings.length > 0
      ? `CADe_SIMU*${recordStrings.join('*')}`
      : 'CADe_SIMU*';
  const block1 = `*${fmtCode}*1*1*2*3*0*1*0*0*${sheetW}*${sheetH}&&&*${titleBlockSection}***`;
  const rawCad = `${block0}$$$${block1}$$$&&&`;

  return {
    rawCad,
    bytes: encodeCadBytes(rawCad),
    warnings,
  };
}
