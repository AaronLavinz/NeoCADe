import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useDocumentStore } from '../../src/store/documentStore';
import { useUiStore } from '../../src/store/uiStore';

describe('uiStore navigation & tool state', () => {
  const storage = new Map<string, string>();

  beforeEach(() => {
    storage.clear();
    const mockLocalStorage = {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => {
        storage.set(key, value);
      },
      removeItem: (key: string) => {
        storage.delete(key);
      },
      clear: () => storage.clear(),
      key: () => null,
      length: 0,
    };

    vi.stubGlobal('window', { localStorage: mockLocalStorage });
    useUiStore.setState({
      activeTool: { kind: 'pan' },
      navigationMode: 'modern',
      camera: { panX: 32, panY: 24, zoom: 1 },
      savedEditCamera: null,
      savedSimulationCamera: null,
    });
  });

  it('defaults to smart Hand (pan) tool and toggles to Select (marquee) and back', () => {
    expect(useUiStore.getState().activeTool).toEqual({ kind: 'pan' });

    useUiStore.getState().toggleSelectTool();
    expect(useUiStore.getState().activeTool).toEqual({ kind: 'select' });

    useUiStore.getState().toggleSelectTool();
    expect(useUiStore.getState().activeTool).toEqual({ kind: 'pan' });
  });

  it('switches from another tool (e.g. wire) into Select when toggling Select', () => {
    useUiStore.getState().setActiveTool({ kind: 'wire', style: 'PHASE' });
    useUiStore.getState().toggleSelectTool();
    expect(useUiStore.getState().activeTool).toEqual({ kind: 'select' });
  });

  it('toggles navigationMode between modern and classic and persists to localStorage', () => {
    expect(useUiStore.getState().navigationMode).toBe('modern');

    useUiStore.getState().toggleNavigationMode();
    expect(useUiStore.getState().navigationMode).toBe('classic');
    expect(storage.get('neocade.navigationMode')).toBe('classic');

    useUiStore.getState().setNavigationMode('modern');
    expect(useUiStore.getState().navigationMode).toBe('modern');
    expect(storage.get('neocade.navigationMode')).toBe('modern');
  });

  it('alternates independent Edit and Simulation cameras after initial Simulation auto-fit', () => {
    const context = {
      documentLoadNonce: 1,
      sheetId: 'sheet-1',
      sheetFormat: 'A4_LANDSCAPE' as const,
    };

    const editCam1 = { panX: 120, panY: -40, zoom: 1.75 };
    useUiStore.getState().setCamera(editCam1);

    // 1. First entry to Simulation: saves Edit camera, no saved Simulation camera yet -> auto-fit
    expect(useUiStore.getState().transitionModeCamera('simulation', context)).toBe(false);
    expect(useUiStore.getState().savedEditCamera?.camera).toEqual(editCam1);

    // User zooms & pans in Simulation
    const simCam1 = { panX: -240, panY: -90, zoom: 2.3 };
    useUiStore.getState().setCamera(simCam1);

    // 2. Exit to Edit: saves Simulation camera and restores Edit camera
    expect(useUiStore.getState().transitionModeCamera('edit', context)).toBe(true);
    expect(useUiStore.getState().camera).toEqual(editCam1);
    expect(useUiStore.getState().savedSimulationCamera?.camera).toEqual(simCam1);

    // User adjusts Edit camera
    const editCam2 = { panX: 15, panY: 60, zoom: 1.25 };
    useUiStore.getState().setCamera(editCam2);

    // 3. Re-enter Simulation: saves updated Edit camera and restores Simulation camera
    expect(useUiStore.getState().transitionModeCamera('simulation', context)).toBe(true);
    expect(useUiStore.getState().camera).toEqual(simCam1);
    expect(useUiStore.getState().savedEditCamera?.camera).toEqual(editCam2);

    // User adjusts Simulation camera and returns to Edit
    const simCam2 = { panX: -100, panY: 20, zoom: 1.9 };
    useUiStore.getState().setCamera(simCam2);
    expect(useUiStore.getState().transitionModeCamera('edit', context)).toBe(true);
    expect(useUiStore.getState().camera).toEqual(editCam2);
    expect(useUiStore.getState().savedSimulationCamera?.camera).toEqual(simCam2);
  });

  it('preserves Simulation zoom when opened directly in Simulation (e.g. shared URL)', () => {
    const context = {
      documentLoadNonce: 3,
      sheetId: 'sheet-1',
      sheetFormat: 'A4_LANDSCAPE' as const,
    };

    // Opened directly into Simulation -> do not save stale Edit camera
    expect(
      useUiStore.getState().transitionModeCamera('simulation', context, { saveCurrent: false })
    ).toBe(false);
    expect(useUiStore.getState().savedEditCamera).toBeNull();

    // User zooms in Simulation after initial auto-fit
    const simUrlCam = { panX: -180, panY: -50, zoom: 2.1 };
    useUiStore.getState().setCamera(simUrlCam);

    // Switch to Edit for the first time -> saves Simulation camera, triggers Edit auto-fit
    expect(useUiStore.getState().transitionModeCamera('edit', context)).toBe(false);
    expect(useUiStore.getState().savedSimulationCamera?.camera).toEqual(simUrlCam);

    // User sets Edit zoom and switches back to Simulation -> restores simUrlCam
    const editUrlCam = { panX: 40, panY: 10, zoom: 1.4 };
    useUiStore.getState().setCamera(editUrlCam);
    expect(useUiStore.getState().transitionModeCamera('simulation', context)).toBe(true);
    expect(useUiStore.getState().camera).toEqual(simUrlCam);
  });

  it('invalidates saved mode cameras on document reload or sheet format change', () => {
    const doc1Context = {
      documentLoadNonce: 1,
      sheetId: 'sheet-1',
      sheetFormat: 'A4_LANDSCAPE' as const,
    };

    useUiStore.getState().setCamera({ panX: 80, panY: 40, zoom: 1.6 });
    useUiStore.getState().transitionModeCamera('simulation', doc1Context);
    useUiStore.getState().setCamera({ panX: -50, panY: -20, zoom: 2.0 });
    useUiStore.getState().transitionModeCamera('edit', doc1Context);

    // Changing sheet format invalidates Simulation camera
    expect(
      useUiStore.getState().transitionModeCamera('simulation', {
        ...doc1Context,
        sheetFormat: 'A3_LANDSCAPE',
      })
    ).toBe(false);

    // Loading a new document increments documentLoadNonce, while edits keep it stable
    const initialNonce = useDocumentStore.getState().documentLoadNonce;
    useDocumentStore.getState().setDocumentTitle('Edited title');
    expect(useDocumentStore.getState().documentLoadNonce).toBe(initialNonce);

    useDocumentStore.getState().newDocument();
    const nextNonce = useDocumentStore.getState().documentLoadNonce;
    expect(nextNonce).toBe(initialNonce + 1);

    expect(
      useUiStore.getState().transitionModeCamera('edit', {
        ...doc1Context,
        documentLoadNonce: nextNonce,
      })
    ).toBe(false);
  });
});
