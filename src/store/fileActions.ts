import {
  parseNeoCadeJson,
  serializeNeoCadeJson,
  webFileAdapter,
  type FileStorageAdapter,
} from '../io/fileAdapter';
import { clearAutosave } from '../io/autosave';
import { getExampleCircuitById, type ExampleCircuitMeta } from '../io/examples';
import { translate } from '../i18n';
import { useDocumentStore } from './documentStore';
import { useSimulationStore } from './simulationStore';
import { useUiStore } from './uiStore';

let activeFileHandle: unknown = undefined;

export function resetActiveFileHandle(): void {
  activeFileHandle = undefined;
}

export function createNewDocumentAction(): void {
  const sim = useSimulationStore.getState();
  sim.stop();
  sim.clearTagTracks();
  useDocumentStore.getState().newDocument();
  resetActiveFileHandle();
  const ui = useUiStore.getState();
  ui.clearSelection();
  ui.setActiveTool({ kind: 'pan' });
  ui.requestFitToSheet();
  void clearAutosave();
}

export async function openDocumentAction(
  adapter: FileStorageAdapter = webFileAdapter
): Promise<boolean> {
  const ui = useUiStore.getState();
  const opened = await adapter.openDocument();
  if (!opened) {
    return false;
  }

  const parsed = parseNeoCadeJson(opened.rawJson);
  if (!parsed.ok) {
    ui.showToast(
      translate(ui.locale, 'notifications.openError', { error: parsed.error }),
      'error'
    );
    return false;
  }

  const sim = useSimulationStore.getState();
  sim.stop();
  sim.clearTagTracks();
  const loaded = useDocumentStore.getState().loadDocument(parsed.document);
  if (!loaded) {
    ui.showToast(
      translate(ui.locale, 'notifications.openError', { error: 'Invalid document' }),
      'error'
    );
    return false;
  }

  activeFileHandle = opened.handle;
  useDocumentStore.getState().updateTitleBlock({ fileName: opened.fileName });
  ui.clearSelection();
  ui.setActiveTool({ kind: 'pan' });
  ui.requestFitToSheet();
  ui.showToast(
    translate(ui.locale, 'notifications.openedFile', { fileName: opened.fileName }),
    'success'
  );
  return true;
}

export async function saveDocumentAction(
  adapter: FileStorageAdapter = webFileAdapter
): Promise<boolean> {
  const ui = useUiStore.getState();
  const docStore = useDocumentStore.getState();
  const sheet = docStore.getActiveSheet();
  const suggestedName = sheet.titleBlock.fileName || 'esquema.neocade.json';
  const rawJson = serializeNeoCadeJson(docStore.document);

  const saved = await adapter.saveDocument(rawJson, suggestedName, activeFileHandle);
  if (!saved) {
    return false;
  }

  activeFileHandle = saved.handle;
  if (saved.fileName !== sheet.titleBlock.fileName) {
    docStore.updateTitleBlock({ fileName: saved.fileName });
  }
  ui.showToast(
    translate(ui.locale, 'notifications.savedFile', { fileName: saved.fileName }),
    'success'
  );
  return true;
}

export function loadExampleAction(
  id: ExampleCircuitMeta['id'],
  options?: { readonly startSimulation?: boolean }
): boolean {
  const example = getExampleCircuitById(id);
  if (!example) {
    return false;
  }
  const sim = useSimulationStore.getState();
  sim.stop();
  sim.clearTagTracks();
  const loaded = useDocumentStore.getState().loadDocument(example.document);
  if (!loaded) {
    return false;
  }
  resetActiveFileHandle();
  const ui = useUiStore.getState();
  ui.clearSelection();
  ui.setActiveTool({ kind: 'pan' });
  ui.requestFitToSheet();
  if (options?.startSimulation) {
    useSimulationStore.getState().start();
  }
  return true;
}
