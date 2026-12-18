import { beforeEach, describe, expect, it, vi } from 'vitest';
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
});
