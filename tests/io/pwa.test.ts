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

  it('registers launchQueue consumer and delivers both files and focus-existing shortcut actions', () => {
    let consumer:
      | ((params: { targetURL?: string; files?: readonly LaunchFileHandleLike[] }) => void)
      | null = null;
    vi.stubGlobal('window', {
      launchQueue: {
        setConsumer(
          fn: (params: { targetURL?: string; files?: readonly LaunchFileHandleLike[] }) => void
        ) {
          consumer = fn;
        },
      },
    });

    const receivedFiles: string[] = [];
    const receivedActions: Array<string | null> = [];
    const registered = registerLaunchQueueHandler(({ files, action }) => {
      for (const f of files) {
        receivedFiles.push(f.name);
      }
      receivedActions.push(action);
    });

    expect(registered).toBe(true);
    expect(consumer).not.toBeNull();

    const fakeHandle: LaunchFileHandleLike = {
      name: 'motor.neocade.json',
      getFile: async () => ({ name: 'motor.neocade.json', text: async () => '{}' }),
    };
    consumer!({ files: [fakeHandle] });
    consumer!({ targetURL: 'https://neocade.lavinz.net/?action=new' });
    consumer!({ targetURL: 'https://neocade.lavinz.net/?action=share' });

    expect(receivedFiles).toEqual(['motor.neocade.json']);
    expect(receivedActions).toEqual([null, 'new', 'share']);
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
