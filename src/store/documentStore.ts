import { create } from 'zustand';
import {
  NeoCadeDocumentSchema,
  type ClipboardPayload,
  type ComponentInstance,
  type GraphicAnnotation,
  type GridStyle,
  type NeoCadeDocument,
  type Rotation,
  type SheetDocument,
  type SheetFormat,
  type StrokeWeight,
  type TitleBlock,
  type WireSegment,
  type WireStyle,
} from '../model/schema';
import { GRID_STEP, type GridPoint } from '../model/types';
import { getComponentSpec } from '../model/componentSpecs';
import { snapToGrid } from '../model/grid';
import {
  detectAutoTJunctions,
  mergeCollinearWires,
  normalizeWireLine,
  pruneOrphanedJunctions,
  toggleJunctionAt,
  type WireLine,
  type WireTrimPlan,
} from '../canvas/wiring';
import { applyElasticMove, applyElasticRotate } from '../canvas/rubberBand';
import { generateNextTag } from './tagGenerator';
import {
  instantiateClipboardPayload,
  type InstantiateClipboardOptions,
} from './clipboard';

export const MAX_UNDO_HISTORY = 100;

let idCounter = 1;
function createUniqueId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 7);
  idCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${idCounter}-${rand}`;
}

export const DEFAULT_DOCUMENT_TITLE = 'Nuevo circuito';

function createEmptyDocument(): NeoCadeDocument {
  const now = new Date().toISOString();
  const today = now.slice(0, 10);
  return {
    format: 'neocade',
    app: 'NeoCADe',
    schemaVersion: '1.0.0',
    strokeWeight: 'thin',
    metadata: {
      id: '00000000-0000-4000-8000-000000000001',
      title: DEFAULT_DOCUMENT_TITLE,
      createdAt: now,
      updatedAt: now,
    },
    sheets: [
      {
        id: 'sheet-1',
        name: 'Hoja 1',
        sheetFormat: 'A4_LANDSCAPE',
        showGrid: true,
        titleBlock: {
          drawnBy: '',
          checkedBy: '',
          date: today,
          checkedDate: '',
          firm: '',
          checkedFirm: '',
          entity: 'NeoCADe',
          title: 'Esquema sin título',
          fileName: 'esquema.ncad',
          sheetNumber: '1 de 1',
        },
        components: [],
        wires: [],
        junctions: [],
        annotations: [],
      },
    ],
  };
}

function getSheetAt(doc: NeoCadeDocument, index: number): SheetDocument {
  const sheet = doc.sheets[index] ?? doc.sheets[0];
  if (!sheet) {
    throw new Error('NeoCadeDocument must contain at least one sheet');
  }
  return sheet;
}

function mapActiveSheet(
  doc: NeoCadeDocument,
  activeSheetIndex: number,
  updater: (sheet: SheetDocument) => SheetDocument,
  touchTimestamp: boolean = true
): NeoCadeDocument {
  const sheets = doc.sheets.map((sheet, idx) =>
    idx === activeSheetIndex ? updater(sheet) : sheet
  );
  return {
    ...doc,
    metadata: touchTimestamp
      ? { ...doc.metadata, updatedAt: new Date().toISOString() }
      : doc.metadata,
    sheets,
  };
}

function pushToPast(
  past: readonly NeoCadeDocument[],
  snapshot: NeoCadeDocument
): readonly NeoCadeDocument[] {
  const next = [...past, snapshot];
  return next.length > MAX_UNDO_HISTORY
    ? next.slice(next.length - MAX_UNDO_HISTORY)
    : next;
}

function sheetsStructurallyEqual(a: SheetDocument, b: SheetDocument): boolean {
  if (a === b) {
    return true;
  }
  return JSON.stringify(a) === JSON.stringify(b);
}

function defaultPropsForType(
  componentType: string
): Record<string, string | number | boolean> {
  if (componentType === 'coil_ton' || componentType === 'coil_tof') {
    return { delaySec: 5 };
  }
  if (componentType === 'coil_flasher') {
    return { delaySec: 1 };
  }
  if (componentType === 'soft_starter_3p') {
    return { rampSec: 3 };
  }
  if (componentType === 'vfd_3p') {
    return { freqHz: 50, rampSec: 3 };
  }
  if (componentType === 'pilot_lamp') {
    return { color: 'green' };
  }
  return {};
}

export interface ComponentPatch {
  readonly tag?: string;
  readonly rotation?: Rotation;
  readonly mirrorX?: boolean;
  readonly props?: Record<string, string | number | boolean>;
  readonly labelOffset?: { readonly dx: number; readonly dy: number };
}

export type NewGraphicAnnotation =
  | Omit<Extract<GraphicAnnotation, { kind: 'text' }>, 'id'>
  | Omit<Extract<GraphicAnnotation, { kind: 'shape' }>, 'id'>;

export interface AnnotationPatch {
  readonly text?: string;
  readonly fontSize?: number;
  readonly color?: string;
  readonly strokeColor?: string;
  readonly fillColor?: string | null;
  readonly strokeWidth?: number;
  readonly dashed?: boolean;
}

export interface AnnotationStylePatch {
  readonly color?: string;
  readonly strokeColor?: string;
  readonly fillColor?: string | null;
  readonly strokeWidth?: number;
  readonly dashed?: boolean;
}

export interface LoadDocumentOptions {
  readonly markDirty?: boolean;
}

interface DocumentStoreState {
  document: NeoCadeDocument;
  savedDocumentRef: NeoCadeDocument | null;
  documentLoadNonce: number;
  isDirty: boolean;
  activeSheetIndex: number;
  past: readonly NeoCadeDocument[];
  future: readonly NeoCadeDocument[];
  draftSnapshot: NeoCadeDocument | null;

  getActiveSheet: () => SheetDocument;
  newDocument: () => void;
  loadDocument: (raw: unknown, options?: LoadDocumentOptions) => boolean;
  setDocumentTitle: (title: string) => void;
  markClean: () => void;
  setSheetFormat: (format: SheetFormat) => void;
  setStrokeWeight: (strokeWeight: StrokeWeight) => void;
  toggleGrid: () => void;
  setShowGrid: (showGrid: boolean) => void;
  setGridStyle: (gridStyle: GridStyle) => void;
  updateTitleBlock: (patch: Partial<TitleBlock>) => void;

  // Transactional Undo/Redo API
  beginTransaction: () => void;
  commitTransaction: () => void;
  cancelTransaction: () => void;
  undo: () => void;
  redo: () => void;

  // Editing operations
  addComponent: (
    componentType: string,
    position: GridPoint,
    rotation?: Rotation,
    mirrorX?: boolean
  ) => ComponentInstance | null;
  updateComponent: (id: string, patch: ComponentPatch) => void;
  addWires: (
    lines: readonly WireLine[],
    style: WireStyle,
    customColor?: string
  ) => void;
  trimWireFromEndpoint: (plan: WireTrimPlan) => void;
  toggleJunction: (point: GridPoint) => void;
  deleteElements: (ids: readonly string[]) => void;
  moveElements: (
    ids: readonly string[],
    dx: number,
    dy: number,
    options?: { readonly draft?: boolean }
  ) => void;
  moveElementsElastic: (
    ids: readonly string[],
    dx: number,
    dy: number,
    options?: { readonly draft?: boolean; readonly cleanup?: boolean }
  ) => void;
  rotateComponents: (ids: readonly string[], delta: 90 | -90) => void;
  rotateComponentsElastic: (
    ids: readonly string[],
    delta: number,
    options?: { readonly draft?: boolean; readonly cleanup?: boolean }
  ) => void;
  mirrorComponents: (ids: readonly string[]) => void;
  pasteClipboard: (
    payload: ClipboardPayload,
    offset: GridPoint,
    options?: InstantiateClipboardOptions
  ) => string[];
  addAnnotation: (annotation: NewGraphicAnnotation) => GraphicAnnotation;
  updateAnnotation: (id: string, patch: AnnotationPatch) => void;
  updateAnnotationsStyle: (
    ids: readonly string[],
    stylePatch: AnnotationStylePatch
  ) => void;
}

export const useDocumentStore = create<DocumentStoreState>((set, get) => {
  const initialDocument = createEmptyDocument();

  const commitMutation = (updater: (sheet: SheetDocument) => SheetDocument) => {
    set((state) => {
      const currentSheet = getSheetAt(state.document, state.activeSheetIndex);
      const nextSheet = updater(currentSheet);
      if (sheetsStructurallyEqual(currentSheet, nextSheet)) {
        return state;
      }
      const nextDoc = mapActiveSheet(
        state.document,
        state.activeSheetIndex,
        () => nextSheet
      );
      return {
        document: nextDoc,
        isDirty: nextDoc !== state.savedDocumentRef,
        past: pushToPast(state.past, state.document),
        future: [],
        draftSnapshot: null,
      };
    });
  };

  return {
    document: initialDocument,
    savedDocumentRef: initialDocument,
    documentLoadNonce: 0,
    isDirty: false,
    activeSheetIndex: 0,
    past: [],
    future: [],
    draftSnapshot: null,

    getActiveSheet: () => {
      const state = get();
      return getSheetAt(state.document, state.activeSheetIndex);
    },

    newDocument: () => {
      const freshDoc = createEmptyDocument();
      set((state) => ({
        document: freshDoc,
        savedDocumentRef: freshDoc,
        documentLoadNonce: state.documentLoadNonce + 1,
        isDirty: false,
        activeSheetIndex: 0,
        past: [],
        future: [],
        draftSnapshot: null,
      }));
    },

    loadDocument: (raw: unknown, options?: LoadDocumentOptions) => {
      const parsed = NeoCadeDocumentSchema.safeParse(raw);
      if (!parsed.success) {
        return false;
      }
      const dirty = options?.markDirty === true;
      set((state) => ({
        document: parsed.data,
        savedDocumentRef: dirty ? null : parsed.data,
        documentLoadNonce: state.documentLoadNonce + 1,
        isDirty: dirty,
        activeSheetIndex: 0,
        past: [],
        future: [],
        draftSnapshot: null,
      }));
      return true;
    },

    setDocumentTitle: (rawTitle: string) => {
      const trimmed = rawTitle.trim().slice(0, 160);
      const nextTitle = trimmed.length > 0 ? trimmed : DEFAULT_DOCUMENT_TITLE;
      set((state) => {
        if (state.document.metadata.title === nextTitle) {
          return state;
        }
        const nextDoc: NeoCadeDocument = {
          ...state.document,
          metadata: {
            ...state.document.metadata,
            title: nextTitle,
            updatedAt: new Date().toISOString(),
          },
        };
        return {
          document: nextDoc,
          isDirty: nextDoc !== state.savedDocumentRef,
          past: pushToPast(state.past, state.document),
          future: [],
          draftSnapshot: null,
        };
      });
    },

    markClean: () => {
      set((state) => ({
        savedDocumentRef: state.document,
        isDirty: false,
      }));
    },

    setSheetFormat: (format: SheetFormat) => {
      commitMutation((sheet) =>
        sheet.sheetFormat === format ? sheet : { ...sheet, sheetFormat: format }
      );
    },

    setStrokeWeight: (strokeWeight: StrokeWeight) => {
      set((state) => {
        if (state.document.strokeWeight === strokeWeight) {
          return state;
        }
        const nextDoc: NeoCadeDocument = {
          ...state.document,
          strokeWeight,
          metadata: {
            ...state.document.metadata,
            updatedAt: new Date().toISOString(),
          },
        };
        return {
          document: nextDoc,
          isDirty: nextDoc !== state.savedDocumentRef,
          past: pushToPast(state.past, state.document),
          future: [],
          draftSnapshot: null,
        };
      });
    },

    toggleGrid: () => {
      set((state) => ({
        document: mapActiveSheet(
          state.document,
          state.activeSheetIndex,
          (sheet) => {
            if (!sheet.showGrid) {
              return { ...sheet, showGrid: true, gridStyle: 'dots' };
            }
            const current: GridStyle = sheet.gridStyle ?? 'dots';
            if (current === 'dots') {
              return { ...sheet, showGrid: true, gridStyle: 'cross' };
            }
            if (current === 'cross') {
              return { ...sheet, showGrid: true, gridStyle: 'lines' };
            }
            return { ...sheet, showGrid: false };
          },
          false
        ),
      }));
    },

    setShowGrid: (showGrid: boolean) => {
      set((state) => {
        const currentSheet = state.document.sheets[state.activeSheetIndex];
        if (!currentSheet || currentSheet.showGrid === showGrid) {
          return state;
        }
        return {
          document: mapActiveSheet(
            state.document,
            state.activeSheetIndex,
            (sheet) => ({ ...sheet, showGrid }),
            false
          ),
        };
      });
    },

    setGridStyle: (gridStyle: GridStyle) => {
      set((state) => {
        const currentSheet = state.document.sheets[state.activeSheetIndex];
        if (
          !currentSheet ||
          (currentSheet.showGrid && (currentSheet.gridStyle ?? 'dots') === gridStyle)
        ) {
          return state;
        }
        return {
          document: mapActiveSheet(
            state.document,
            state.activeSheetIndex,
            (sheet) => ({ ...sheet, showGrid: true, gridStyle }),
            false
          ),
        };
      });
    },

    updateTitleBlock: (patch: Partial<TitleBlock>) => {
      commitMutation((sheet) => ({
        ...sheet,
        titleBlock: {
          ...sheet.titleBlock,
          ...patch,
        },
      }));
    },

    beginTransaction: () => {
      set((state) => {
        if (state.draftSnapshot !== null) {
          return state;
        }
        return { draftSnapshot: state.document };
      });
    },

    commitTransaction: () => {
      set((state) => {
        const draft = state.draftSnapshot;
        if (!draft) {
          return state;
        }
        const beforeSheet = getSheetAt(draft, state.activeSheetIndex);
        const afterSheet = getSheetAt(state.document, state.activeSheetIndex);
        if (sheetsStructurallyEqual(beforeSheet, afterSheet)) {
          return { draftSnapshot: null };
        }
        return {
          past: pushToPast(state.past, draft),
          future: [],
          draftSnapshot: null,
          isDirty: state.document !== state.savedDocumentRef,
        };
      });
    },

    cancelTransaction: () => {
      set((state) => {
        if (!state.draftSnapshot) {
          return state;
        }
        return {
          document: state.draftSnapshot,
          isDirty: state.draftSnapshot !== state.savedDocumentRef,
          draftSnapshot: null,
        };
      });
    },

    undo: () => {
      set((state) => {
        // If a transaction is in flight, cancel it first
        if (state.draftSnapshot) {
          return {
            document: state.draftSnapshot,
            isDirty: state.draftSnapshot !== state.savedDocumentRef,
            draftSnapshot: null,
          };
        }
        if (state.past.length === 0) {
          return state;
        }
        const previous = state.past[state.past.length - 1]!;
        return {
          document: previous,
          isDirty: previous !== state.savedDocumentRef,
          past: state.past.slice(0, -1),
          future: [state.document, ...state.future].slice(0, MAX_UNDO_HISTORY),
        };
      });
    },

    redo: () => {
      set((state) => {
        if (state.future.length === 0) {
          return state;
        }
        const next = state.future[0]!;
        return {
          document: next,
          isDirty: next !== state.savedDocumentRef,
          past: pushToPast(state.past, state.document),
          future: state.future.slice(1),
          draftSnapshot: null,
        };
      });
    },

    addComponent: (
      componentType: string,
      position: GridPoint,
      rotation: Rotation = 0,
      mirrorX: boolean = false
    ) => {
      const spec = getComponentSpec(componentType);
      if (!spec) {
        return null;
      }

      const activeSheet = get().getActiveSheet();
      const tag = generateNextTag(componentType, activeSheet.components);
      const instance: ComponentInstance = {
        id: createUniqueId('cmp'),
        type: componentType,
        tag,
        position: {
          x: snapToGrid(position.x, GRID_STEP),
          y: snapToGrid(position.y, GRID_STEP),
        },
        rotation,
        mirrorX,
        props: defaultPropsForType(componentType),
      };

      commitMutation((sheet) => ({
        ...sheet,
        components: [...sheet.components, instance],
      }));

      return instance;
    },

    updateComponent: (id: string, patch: ComponentPatch) => {
      commitMutation((sheet) => ({
        ...sheet,
        components: sheet.components.map((comp) => {
          if (comp.id !== id) {
            return comp;
          }
          const next: ComponentInstance = {
            ...comp,
            ...(patch.tag !== undefined ? { tag: patch.tag } : {}),
            ...(patch.rotation !== undefined ? { rotation: patch.rotation } : {}),
            ...(patch.mirrorX !== undefined ? { mirrorX: patch.mirrorX } : {}),
            ...(patch.props !== undefined
              ? { props: { ...comp.props, ...patch.props } }
              : {}),
            ...(patch.labelOffset !== undefined
              ? { labelOffset: { ...patch.labelOffset } }
              : {}),
          };
          return next;
        }),
      }));
    },

    addWires: (
      lines: readonly WireLine[],
      style: WireStyle,
      customColor?: string
    ) => {
      const validLines: WireLine[] = [];
      for (const line of lines) {
        const norm = normalizeWireLine(line);
        if (norm) {
          validLines.push(norm);
        }
      }
      if (validLines.length === 0) {
        return;
      }

      commitMutation((sheet) => {
        const newSegments: WireSegment[] = validLines.map((line) =>
          customColor !== undefined
            ? {
                id: createUniqueId('w'),
                x1: line.x1,
                y1: line.y1,
                x2: line.x2,
                y2: line.y2,
                style,
                customColor,
              }
            : {
                id: createUniqueId('w'),
                x1: line.x1,
                y1: line.y1,
                x2: line.x2,
                y2: line.y2,
                style,
              }
        );

        const nextJunctions = detectAutoTJunctions(
          sheet.wires,
          validLines,
          sheet.junctions,
          () => createUniqueId('j')
        );
        const mergedWires = mergeCollinearWires([
          ...sheet.wires,
          ...newSegments,
        ]);

        return {
          ...sheet,
          wires: mergedWires,
          junctions: nextJunctions,
        };
      });
    },

    trimWireFromEndpoint: (plan: WireTrimPlan) => {
      commitMutation((sheet) => {
        const nextWires: WireSegment[] = plan.removedEntireSegment
          ? sheet.wires.filter((w) => w.id !== plan.wireId)
          : sheet.wires.map((w) => {
              if (w.id !== plan.wireId || !plan.remainingWire) {
                return w;
              }
              return {
                ...w,
                x1: plan.remainingWire.x1,
                y1: plan.remainingWire.y1,
                x2: plan.remainingWire.x2,
                y2: plan.remainingWire.y2,
              };
            });

        const nextJunctions = pruneOrphanedJunctions(
          nextWires,
          sheet.junctions
        );

        return {
          ...sheet,
          wires: nextWires,
          junctions: nextJunctions,
        };
      });
    },

    toggleJunction: (point: GridPoint) => {
      commitMutation((sheet) => ({
        ...sheet,
        junctions: toggleJunctionAt(sheet.junctions, point, () =>
          createUniqueId('j')
        ),
      }));
    },

    deleteElements: (ids: readonly string[]) => {
      if (ids.length === 0) {
        return;
      }
      const idSet = new Set(ids);
      commitMutation((sheet) => ({
        ...sheet,
        components: sheet.components.filter((c) => !idSet.has(c.id)),
        wires: sheet.wires.filter((w) => !idSet.has(w.id)),
        junctions: sheet.junctions.filter((j) => !idSet.has(j.id)),
        annotations: sheet.annotations.filter((a) => !idSet.has(a.id)),
      }));
    },

    moveElements: (
      ids: readonly string[],
      dx: number,
      dy: number,
      options?: { readonly draft?: boolean }
    ) => {
      const sdx = snapToGrid(dx, GRID_STEP);
      const sdy = snapToGrid(dy, GRID_STEP);
      if (ids.length === 0 || (sdx === 0 && sdy === 0)) {
        return;
      }

      const idSet = new Set(ids);
      const applyMove = (sheet: SheetDocument): SheetDocument => ({
        ...sheet,
        components: sheet.components.map((c) =>
          idSet.has(c.id)
            ? {
                ...c,
                position: {
                  x: c.position.x + sdx,
                  y: c.position.y + sdy,
                },
              }
            : c
        ),
        wires: sheet.wires.map((w) =>
          idSet.has(w.id)
            ? {
                ...w,
                x1: w.x1 + sdx,
                y1: w.y1 + sdy,
                x2: w.x2 + sdx,
                y2: w.y2 + sdy,
              }
            : w
        ),
        junctions: sheet.junctions.map((j) =>
          idSet.has(j.id) ? { ...j, x: j.x + sdx, y: j.y + sdy } : j
        ),
        annotations: sheet.annotations.map((a) => {
          if (!idSet.has(a.id)) {
            return a;
          }
          if (a.kind === 'text') {
            return { ...a, x: a.x + sdx, y: a.y + sdy };
          }
          return {
            ...a,
            x1: a.x1 + sdx,
            y1: a.y1 + sdy,
            x2: a.x2 + sdx,
            y2: a.y2 + sdy,
          };
        }),
      });

      if (options?.draft) {
        set((state) => ({
          document: mapActiveSheet(
            state.document,
            state.activeSheetIndex,
            applyMove,
            false
          ),
        }));
      } else {
        commitMutation(applyMove);
      }
    },

    moveElementsElastic: (
      ids: readonly string[],
      dx: number,
      dy: number,
      options?: { readonly draft?: boolean; readonly cleanup?: boolean }
    ) => {
      if (ids.length === 0) {
        return;
      }
      const sdx = snapToGrid(dx, GRID_STEP);
      const sdy = snapToGrid(dy, GRID_STEP);

      if (options?.draft) {
        set((state) => {
          const sourceDoc = state.draftSnapshot ?? state.document;
          const baseSheet = getSheetAt(sourceDoc, state.activeSheetIndex);
          const nextSheet =
            sdx === 0 && sdy === 0
              ? baseSheet
              : applyElasticMove(
                  baseSheet,
                  ids,
                  sdx,
                  sdy,
                  () => createUniqueId('w'),
                  { cleanup: options.cleanup ?? false }
                );
          return {
            document: mapActiveSheet(
              state.document,
              state.activeSheetIndex,
              () => nextSheet,
              false
            ),
          };
        });
        return;
      }

      if (sdx === 0 && sdy === 0) {
        return;
      }

      commitMutation((sheet) =>
        applyElasticMove(sheet, ids, sdx, sdy, () => createUniqueId('w'), {
          cleanup: options?.cleanup ?? true,
        })
      );
    },

    rotateComponents: (ids: readonly string[], delta: 90 | -90) => {
      if (ids.length === 0) {
        return;
      }
      const idSet = new Set(ids);
      commitMutation((sheet) => ({
        ...sheet,
        components: sheet.components.map((c) => {
          if (!idSet.has(c.id)) {
            return c;
          }
          const nextRotation = (((c.rotation + delta) % 360) + 360) % 360;
          return {
            ...c,
            rotation: nextRotation as Rotation,
          };
        }),
      }));
    },

    rotateComponentsElastic: (
      ids: readonly string[],
      delta: number,
      options?: { readonly draft?: boolean; readonly cleanup?: boolean }
    ) => {
      if (ids.length === 0) {
        return;
      }
      const normDelta = ((delta % 360) + 360) % 360;

      if (options?.draft) {
        set((state) => {
          const sourceDoc = state.draftSnapshot ?? state.document;
          const baseSheet = getSheetAt(sourceDoc, state.activeSheetIndex);
          const nextSheet =
            normDelta === 0
              ? baseSheet
              : applyElasticRotate(
                  baseSheet,
                  ids,
                  normDelta,
                  () => createUniqueId('w'),
                  { cleanup: options.cleanup ?? false }
                );
          return {
            document: mapActiveSheet(
              state.document,
              state.activeSheetIndex,
              () => nextSheet,
              false
            ),
          };
        });
        return;
      }

      if (normDelta === 0) {
        return;
      }

      commitMutation((sheet) =>
        applyElasticRotate(sheet, ids, normDelta, () => createUniqueId('w'), {
          cleanup: options?.cleanup ?? true,
        })
      );
    },

    mirrorComponents: (ids: readonly string[]) => {
      if (ids.length === 0) {
        return;
      }
      const idSet = new Set(ids);
      commitMutation((sheet) => ({
        ...sheet,
        components: sheet.components.map((c) =>
          idSet.has(c.id) ? { ...c, mirrorX: !c.mirrorX } : c
        ),
      }));
    },

    pasteClipboard: (
      payload: ClipboardPayload,
      offset: GridPoint,
      options?: InstantiateClipboardOptions
    ) => {
      const sheet = get().getActiveSheet();
      const block = instantiateClipboardPayload(
        payload,
        sheet.components,
        offset,
        createUniqueId,
        options
      );
      if (block.newIds.length === 0) {
        return [];
      }

      commitMutation((currentSheet) => ({
        ...currentSheet,
        components: [...currentSheet.components, ...block.components],
        wires: [...currentSheet.wires, ...block.wires],
        junctions: [...currentSheet.junctions, ...block.junctions],
        annotations: [...currentSheet.annotations, ...block.annotations],
      }));

      return block.newIds;
    },

    addAnnotation: (annotation: NewGraphicAnnotation) => {
      const id = createUniqueId('ann');
      const created: GraphicAnnotation = { ...annotation, id } as GraphicAnnotation;
      commitMutation((currentSheet) => ({
        ...currentSheet,
        annotations: [...currentSheet.annotations, created],
      }));
      return created;
    },

    updateAnnotation: (id: string, patch: AnnotationPatch) => {
      commitMutation((currentSheet) => {
        let changed = false;
        const annotations = currentSheet.annotations.map((ann) => {
          if (ann.id !== id) {
            return ann;
          }
          if (ann.kind === 'text') {
            const nextText = patch.text !== undefined ? patch.text : ann.text;
            const nextFontSize =
              patch.fontSize !== undefined
                ? Math.min(72, Math.max(6, patch.fontSize))
                : ann.fontSize;
            const nextColor = patch.color !== undefined ? patch.color : ann.color;
            if (
              nextText === ann.text &&
              nextFontSize === ann.fontSize &&
              nextColor === ann.color
            ) {
              return ann;
            }
            changed = true;
            return {
              ...ann,
              text: nextText,
              fontSize: nextFontSize,
              color: nextColor,
            };
          }

          const nextStrokeColor =
            patch.strokeColor !== undefined ? patch.strokeColor : ann.strokeColor;
          const nextFillColor =
            patch.fillColor !== undefined ? patch.fillColor : ann.fillColor;
          const nextStrokeWidth =
            patch.strokeWidth !== undefined
              ? Math.min(8, Math.max(1, patch.strokeWidth))
              : ann.strokeWidth;
          const nextDashed =
            patch.dashed !== undefined ? patch.dashed : ann.dashed;
          if (
            nextStrokeColor === ann.strokeColor &&
            nextFillColor === ann.fillColor &&
            nextStrokeWidth === ann.strokeWidth &&
            nextDashed === ann.dashed
          ) {
            return ann;
          }
          changed = true;
          return {
            ...ann,
            strokeColor: nextStrokeColor,
            fillColor: nextFillColor,
            strokeWidth: nextStrokeWidth,
            dashed: nextDashed,
          };
        });
        return changed ? { ...currentSheet, annotations } : currentSheet;
      });
    },

    updateAnnotationsStyle: (
      ids: readonly string[],
      stylePatch: AnnotationStylePatch
    ) => {
      if (ids.length === 0) {
        return;
      }
      const idSet = new Set(ids);
      commitMutation((currentSheet) => {
        let changed = false;
        const annotations = currentSheet.annotations.map((ann) => {
          if (!idSet.has(ann.id)) {
            return ann;
          }
          if (ann.kind === 'text') {
            if (stylePatch.color === undefined || stylePatch.color === ann.color) {
              return ann;
            }
            changed = true;
            return { ...ann, color: stylePatch.color };
          }
          const nextStrokeColor =
            stylePatch.strokeColor !== undefined
              ? stylePatch.strokeColor
              : ann.strokeColor;
          const nextFillColor =
            stylePatch.fillColor !== undefined
              ? stylePatch.fillColor
              : ann.fillColor;
          const nextStrokeWidth =
            stylePatch.strokeWidth !== undefined
              ? Math.min(8, Math.max(1, stylePatch.strokeWidth))
              : ann.strokeWidth;
          const nextDashed =
            stylePatch.dashed !== undefined ? stylePatch.dashed : ann.dashed;
          if (
            nextStrokeColor === ann.strokeColor &&
            nextFillColor === ann.fillColor &&
            nextStrokeWidth === ann.strokeWidth &&
            nextDashed === ann.dashed
          ) {
            return ann;
          }
          changed = true;
          return {
            ...ann,
            strokeColor: nextStrokeColor,
            fillColor: nextFillColor,
            strokeWidth: nextStrokeWidth,
            dashed: nextDashed,
          };
        });
        return changed ? { ...currentSheet, annotations } : currentSheet;
      });
    },
  };
});
