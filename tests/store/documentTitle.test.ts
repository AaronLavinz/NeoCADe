import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_DOCUMENT_TITLE,
  useDocumentStore,
} from '../../src/store/documentStore';
import {
  createNewDocumentAction,
  resetActiveFileHandle,
  saveDocumentAction,
  saveDocumentAsAction,
} from '../../src/store/fileActions';
import type { FileStorageAdapter } from '../../src/io/fileAdapter';
import { decodeCircuitFromHash, encodeCircuitToHash } from '../../src/io/urlCodec';

describe('Document title, dirty state, and Save As', () => {
  beforeEach(() => {
    resetActiveFileHandle();
    useDocumentStore.getState().newDocument();
  });

  it('defaults to "Nuevo circuito" and tracks isDirty across edits, undo, and markClean', () => {
    const store = useDocumentStore.getState();
    expect(store.document.metadata.title).toBe(DEFAULT_DOCUMENT_TITLE);
    expect(store.isDirty).toBe(false);

    store.setDocumentTitle('  Arranque bomba pozo  ');
    expect(useDocumentStore.getState().document.metadata.title).toBe(
      'Arranque bomba pozo'
    );
    expect(useDocumentStore.getState().isDirty).toBe(true);

    // Empty title falls back to default
    useDocumentStore.getState().setDocumentTitle('   ');
    expect(useDocumentStore.getState().document.metadata.title).toBe(
      DEFAULT_DOCUMENT_TITLE
    );

    // Undo back to saved snapshot clears isDirty automatically
    useDocumentStore.getState().undo();
    expect(useDocumentStore.getState().document.metadata.title).toBe(
      'Arranque bomba pozo'
    );
    expect(useDocumentStore.getState().isDirty).toBe(true);

    useDocumentStore.getState().undo();
    expect(useDocumentStore.getState().document.metadata.title).toBe(
      DEFAULT_DOCUMENT_TITLE
    );
    expect(useDocumentStore.getState().isDirty).toBe(false);

    // Redo makes it dirty again; markClean clears it
    useDocumentStore.getState().redo();
    expect(useDocumentStore.getState().isDirty).toBe(true);
    useDocumentStore.getState().markClean();
    expect(useDocumentStore.getState().isDirty).toBe(false);
  });

  it('supports markDirty option when loading autosaved documents', () => {
    const doc = useDocumentStore.getState().document;
    useDocumentStore.getState().loadDocument(doc, { markDirty: true });
    expect(useDocumentStore.getState().isDirty).toBe(true);

    useDocumentStore.getState().loadDocument(doc);
    expect(useDocumentStore.getState().isDirty).toBe(false);
  });

  it('preserves metadata.title in URL share hash round-trip', async () => {
    useDocumentStore.getState().setDocumentTitle('Bomba Trifásica 15 kW');
    const hash = await encodeCircuitToHash(useDocumentStore.getState().document);
    const decoded = await decodeCircuitFromHash(hash);
    expect(decoded.ok).toBe(true);
    if (decoded.ok) {
      expect(decoded.document.metadata.title).toBe('Bomba Trifásica 15 kW');
    }
  });

  it('suggests a slugged filename on first save and ignores existing handle on Save As', async () => {
    const handle1 = { id: 'handle-1' };
    const handle2 = { id: 'handle-2' };
    const saveDocument = vi
      .fn<FileStorageAdapter['saveDocument']>()
      .mockResolvedValueOnce({ fileName: 'arranque-pozo.ncad', handle: handle1 })
      .mockResolvedValueOnce({ fileName: 'copia_v2.ncad', handle: handle2 });

    const adapter: FileStorageAdapter = {
      openDocument: async () => null,
      saveDocument,
      exportPrintPdf: async () => {},
    };

    useDocumentStore.getState().setDocumentTitle('Arranque Pozo');
    expect(useDocumentStore.getState().isDirty).toBe(true);

    const saved = await saveDocumentAction(adapter);
    expect(saved).toBe(true);
    expect(saveDocument).toHaveBeenNthCalledWith(
      1,
      expect.any(String),
      'arranque-pozo.ncad',
      undefined
    );
    expect(useDocumentStore.getState().isDirty).toBe(false);
    expect(useDocumentStore.getState().getActiveSheet().titleBlock.fileName).toBe(
      'arranque-pozo.ncad'
    );

    // Edit title? No, edit component/titleBlock via Save As and verify handle is bypassed & title preserved
    useDocumentStore.getState().setSheetFormat('A3_LANDSCAPE');
    expect(useDocumentStore.getState().isDirty).toBe(true);

    const savedAs = await saveDocumentAsAction(adapter);
    expect(savedAs).toBe(true);
    expect(saveDocument).toHaveBeenNthCalledWith(
      2,
      expect.any(String),
      'arranque-pozo.ncad',
      undefined
    );
    expect(useDocumentStore.getState().isDirty).toBe(false);
    expect(useDocumentStore.getState().getActiveSheet().titleBlock.fileName).toBe(
      'copia_v2.ncad'
    );
    expect(useDocumentStore.getState().document.metadata.title).toBe('Arranque Pozo');

    createNewDocumentAction();
    expect(useDocumentStore.getState().isDirty).toBe(false);
  });
});
