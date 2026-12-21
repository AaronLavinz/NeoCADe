import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  consumePwaShortcutAction,
  registerLaunchQueueHandler,
  type LaunchFileHandleLike,
} from '../../src/io/pwa';
import { serializeNeoCadeJson } from '../../src/io/fileAdapter';
import { useDocumentStore } from '../../src/store/documentStore';
import { openDocumentFromFileHandle } from '../../src/store/fileActions';
import { useUiStore } from '../../src/store/uiStore';

describe('PWA integration (shortcuts and file handlers)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('consumes ?action=new and ?action=share while preserving hash fragments', () => {
    const replaceState = vi.fn();
    vi.stubGlobal('window', {
      location: {
        pathname: '/neocade/',
        search: '?action=new&foo=1',
        hash: '#circuit=v1.abc',
      },
      history: { replaceState },
    });

    expect(consumePwaShortcutAction()).toBe('new');
    expect(replaceState).toHaveBeenCalledWith(null, '', '/neocade/?foo=1#circuit=v1.abc');

    const replaceStateShare = vi.fn();
    vi.stubGlobal('window', {
      location: {
        pathname: '/',
        search: '?action=share',
        hash: '',
      },
      history: { replaceState: replaceStateShare },
    });

    expect(consumePwaShortcutAction()).toBe('share');
    expect(replaceStateShare).toHaveBeenCalledWith(null, '', '/');

    vi.stubGlobal('window', {
      location: {
        pathname: '/',
        search: '?action=unknown',
        hash: '',
      },
      history: { replaceState: vi.fn() },
    });
    expect(consumePwaShortcutAction()).toBeNull();
  });

  it('registers launchQueue consumer and delivers launched file handles', () => {
    let consumer: ((params: { files?: readonly LaunchFileHandleLike[] }) => void) | null = null;
    vi.stubGlobal('window', {
      launchQueue: {
        setConsumer(fn: (params: { files?: readonly LaunchFileHandleLike[] }) => void) {
          consumer = fn;
        },
      },
    });

    const received: string[] = [];
    const registered = registerLaunchQueueHandler((files) => {
      for (const f of files) {
        received.push(f.name);
      }
    });

    expect(registered).toBe(true);
    expect(consumer).not.toBeNull();

    const fakeHandle: LaunchFileHandleLike = {
      name: 'motor.neocade.json',
      getFile: async () => ({ name: 'motor.neocade.json', text: async () => '{}' }),
    };
    consumer!({ files: [fakeHandle] });
    expect(received).toEqual(['motor.neocade.json']);
  });

  it('opens a valid .neocade.json file handle and informs clearly for .cad files', async () => {
    useDocumentStore.getState().newDocument();
    const doc = structuredClone(useDocumentStore.getState().document);
    doc.sheets[0]!.titleBlock.title = 'Launched Circuit';
    const rawJson = serializeNeoCadeJson(doc);

    const jsonHandle: LaunchFileHandleLike = {
      name: 'launched.neocade.json',
      getFile: async () => ({ name: 'launched.neocade.json', text: async () => rawJson }),
    };

    const openedJson = await openDocumentFromFileHandle(jsonHandle);
    expect(openedJson).toBe(true);
    expect(useDocumentStore.getState().getActiveSheet().titleBlock.title).toBe('Launched Circuit');
    expect(useDocumentStore.getState().getActiveSheet().titleBlock.fileName).toBe(
      'launched.neocade.json'
    );

    const cadHandle: LaunchFileHandleLike = {
      name: 'arranque.cad',
      getFile: async () => ({ name: 'arranque.cad', text: async () => 'CADESIMU' }),
    };

    const openedCad = await openDocumentFromFileHandle(cadHandle);
    expect(openedCad).toBe(false);
    expect(useUiStore.getState().toast?.text).toContain('arranque.cad');
  });
});
