import { create } from 'zustand';
import {
  NeoCadeDocumentSchema,
  type NeoCadeDocument,
  type SheetDocument,
  type SheetFormat,
  type TitleBlock,
} from '../model/schema';

function createEmptyDocument(): NeoCadeDocument {
  const now = new Date().toISOString();
  const today = now.slice(0, 10);
  return {
    format: 'neocade',
    app: 'NeoCADe',
    schemaVersion: '1.0.0',
    metadata: {
      id: '00000000-0000-4000-8000-000000000001',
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
          firm: '',
          entity: 'NeoCADe',
          title: 'Esquema sin título',
          fileName: 'esquema.neocade.json',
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

interface DocumentStoreState {
  document: NeoCadeDocument;
  activeSheetIndex: number;
  getActiveSheet: () => SheetDocument;
  newDocument: () => void;
  loadDocument: (raw: unknown) => boolean;
  setSheetFormat: (format: SheetFormat) => void;
  toggleGrid: () => void;
  updateTitleBlock: (patch: Partial<TitleBlock>) => void;
}

export const useDocumentStore = create<DocumentStoreState>((set, get) => ({
  document: createEmptyDocument(),
  activeSheetIndex: 0,

  getActiveSheet: () => {
    const state = get();
    const sheet = state.document.sheets[state.activeSheetIndex] ?? state.document.sheets[0];
    if (!sheet) {
      throw new Error('NeoCadeDocument must contain at least one sheet');
    }
    return sheet;
  },

  newDocument: () => {
    set({
      document: createEmptyDocument(),
      activeSheetIndex: 0,
    });
  },

  loadDocument: (raw: unknown) => {
    const parsed = NeoCadeDocumentSchema.safeParse(raw);
    if (!parsed.success) {
      return false;
    }
    set({
      document: parsed.data,
      activeSheetIndex: 0,
    });
    return true;
  },

  setSheetFormat: (format: SheetFormat) => {
    set((state) => {
      const sheets = state.document.sheets.map((sheet, idx) =>
        idx === state.activeSheetIndex ? { ...sheet, sheetFormat: format } : sheet
      );
      return {
        document: {
          ...state.document,
          metadata: {
            ...state.document.metadata,
            updatedAt: new Date().toISOString(),
          },
          sheets,
        },
      };
    });
  },

  toggleGrid: () => {
    set((state) => {
      const sheets = state.document.sheets.map((sheet, idx) =>
        idx === state.activeSheetIndex
          ? { ...sheet, showGrid: !sheet.showGrid }
          : sheet
      );
      return {
        document: {
          ...state.document,
          sheets,
        },
      };
    });
  },

  updateTitleBlock: (patch: Partial<TitleBlock>) => {
    set((state) => {
      const sheets = state.document.sheets.map((sheet, idx) =>
        idx === state.activeSheetIndex
          ? {
              ...sheet,
              titleBlock: {
                ...sheet.titleBlock,
                ...patch,
              },
            }
          : sheet
      );
      return {
        document: {
          ...state.document,
          metadata: {
            ...state.document.metadata,
            updatedAt: new Date().toISOString(),
          },
          sheets,
        },
      };
    });
  },
}));
