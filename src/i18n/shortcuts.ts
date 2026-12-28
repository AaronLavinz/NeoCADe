import type { TranslationKey } from './index';

export type ShortcutKeyToken =
  | { readonly literal: string }
  | { readonly i18nKey: TranslationKey };

export interface ShortcutItemDef {
  readonly id: string;
  readonly labelKey: TranslationKey;
  /** Each entry is an alternative chord; each chord is a sequence of keys joined with '+'. */
  readonly chords: readonly (readonly ShortcutKeyToken[])[];
}

export interface ShortcutSectionDef {
  readonly id: string;
  readonly titleKey: TranslationKey;
  readonly items: readonly ShortcutItemDef[];
}

const lit = (literal: string): ShortcutKeyToken => ({ literal });
const key = (i18nKey: TranslationKey): ShortcutKeyToken => ({ i18nKey });

export const SHORTCUT_SECTIONS: readonly ShortcutSectionDef[] = [
  {
    id: 'file',
    titleKey: 'modals.shortcuts.sections.file',
    items: [
      { id: 'open', labelKey: 'modals.shortcuts.items.openFile', chords: [[lit('Ctrl'), lit('O')]] },
      { id: 'save', labelKey: 'modals.shortcuts.items.saveFile', chords: [[lit('Ctrl'), lit('S')]] },
      { id: 'saveAs', labelKey: 'modals.shortcuts.items.saveFileAs', chords: [[lit('Ctrl'), lit('Shift'), lit('S')]] },
      { id: 'print', labelKey: 'modals.shortcuts.items.printSheet', chords: [[lit('Ctrl'), lit('P')]] },
      { id: 'shortcuts', labelKey: 'modals.shortcuts.items.toggleShortcuts', chords: [[lit('?')], [lit('F1')]] },
    ],
  },
  {
    id: 'edit',
    titleKey: 'modals.shortcuts.sections.edit',
    items: [
      { id: 'undo', labelKey: 'modals.shortcuts.items.undo', chords: [[lit('Ctrl'), lit('Z')]] },
      { id: 'redo', labelKey: 'modals.shortcuts.items.redo', chords: [[lit('Ctrl'), lit('Y')]] },
      { id: 'cut', labelKey: 'modals.shortcuts.items.cut', chords: [[lit('Ctrl'), lit('X')]] },
      { id: 'copy', labelKey: 'modals.shortcuts.items.copy', chords: [[lit('Ctrl'), lit('C')]] },
      { id: 'paste', labelKey: 'modals.shortcuts.items.paste', chords: [[lit('Ctrl'), lit('V')]] },
      { id: 'duplicate', labelKey: 'modals.shortcuts.items.duplicate', chords: [[lit('Ctrl'), lit('D')]] },
      { id: 'selectAll', labelKey: 'modals.shortcuts.items.selectAll', chords: [[lit('Ctrl'), lit('A')]] },
      { id: 'delete', labelKey: 'modals.shortcuts.items.delete', chords: [[key('modals.shortcuts.keys.del')], [key('modals.shortcuts.keys.backspace')]] },
      { id: 'properties', labelKey: 'modals.shortcuts.items.properties', chords: [[lit('Enter')]] },
      { id: 'toggleSelectItem', labelKey: 'modals.shortcuts.items.toggleSelectItem', chords: [[lit('Shift'), key('modals.shortcuts.keys.click')]] },
    ],
  },
  {
    id: 'transform',
    titleKey: 'modals.shortcuts.sections.transform',
    items: [
      { id: 'rotate', labelKey: 'modals.shortcuts.items.rotate', chords: [[lit('R')], [lit('Shift'), lit('R')]] },
      { id: 'rotateElastic', labelKey: 'modals.shortcuts.items.rotateElastic', chords: [[lit('Ctrl'), lit('R')], [lit('Ctrl'), lit('Shift'), lit('R')]] },
      { id: 'nudge', labelKey: 'modals.shortcuts.items.nudge', chords: [[lit('↑ ↓ ← →')]] },
      { id: 'nudgeFast', labelKey: 'modals.shortcuts.items.nudgeFast', chords: [[lit('Shift'), lit('↑ ↓ ← →')]] },
      { id: 'moveElasticKeys', labelKey: 'modals.shortcuts.items.moveElasticKeys', chords: [[lit('Ctrl'), lit('↑ ↓ ← →')]] },
      { id: 'moveElasticDrag', labelKey: 'modals.shortcuts.items.moveElasticDrag', chords: [[lit('Ctrl'), key('modals.shortcuts.keys.drag')]] },
    ],
  },
  {
    id: 'tools',
    titleKey: 'modals.shortcuts.sections.tools',
    items: [
      { id: 'escapeTool', labelKey: 'modals.shortcuts.items.escapeTool', chords: [[lit('Esc')]] },
      { id: 'toggleSelectTool', labelKey: 'modals.shortcuts.items.toggleSelectTool', chords: [[lit('S')]] },
      { id: 'wirePhase', labelKey: 'modals.shortcuts.items.wirePhase', chords: [[lit('W')]] },
      { id: 'wireBus3f', labelKey: 'modals.shortcuts.items.wireBus3f', chords: [[lit('Shift'), lit('W')]] },
      { id: 'wireNeutral', labelKey: 'modals.shortcuts.items.wireNeutral', chords: [[lit('N')]] },
      { id: 'wirePe', labelKey: 'modals.shortcuts.items.wirePe', chords: [[lit('P')]] },
      { id: 'junction', labelKey: 'modals.shortcuts.items.junction', chords: [[lit('J')]] },
      { id: 'textAnnotation', labelKey: 'modals.shortcuts.items.textAnnotation', chords: [[lit('T')]] },
      { id: 'flipWireBend', labelKey: 'modals.shortcuts.items.flipWireBend', chords: [[key('modals.shortcuts.keys.space')], [lit('Tab')]] },
    ],
  },
  {
    id: 'view',
    titleKey: 'modals.shortcuts.sections.view',
    items: [
      { id: 'zoomInOut', labelKey: 'modals.shortcuts.items.zoomInOut', chords: [[lit('Ctrl'), lit('+')], [lit('Ctrl'), lit('-')]] },
      { id: 'fitToSheet', labelKey: 'modals.shortcuts.items.fitToSheet', chords: [[lit('Ctrl'), lit('0')]] },
      { id: 'toggleGrid', labelKey: 'modals.shortcuts.items.toggleGrid', chords: [[lit('G')]] },
      { id: 'wheelZoom', labelKey: 'modals.shortcuts.items.wheelZoom', chords: [[key('modals.shortcuts.keys.wheel')], [lit('Ctrl'), key('modals.shortcuts.keys.wheel')]] },
      { id: 'horizontalScroll', labelKey: 'modals.shortcuts.items.horizontalScroll', chords: [[lit('Shift'), key('modals.shortcuts.keys.wheel')]] },
      { id: 'freePan', labelKey: 'modals.shortcuts.items.freePan', chords: [[key('modals.shortcuts.keys.space'), key('modals.shortcuts.keys.drag')], [key('modals.shortcuts.keys.middleClick')]] },
      { id: 'middleDoubleClickFit', labelKey: 'modals.shortcuts.items.middleDoubleClickFit', chords: [[key('modals.shortcuts.keys.middleDoubleClick')]] },
    ],
  },
  {
    id: 'simulation',
    titleKey: 'modals.shortcuts.sections.simulation',
    items: [
      { id: 'simStart', labelKey: 'modals.shortcuts.items.simStart', chords: [[lit('F5')]] },
      { id: 'simStop', labelKey: 'modals.shortcuts.items.simStop', chords: [[lit('F6')]] },
      { id: 'simPause', labelKey: 'modals.shortcuts.items.simPause', chords: [[lit('F7')]] },
      { id: 'simStep', labelKey: 'modals.shortcuts.items.simStep', chords: [[lit('F8')]] },
      { id: 'simBlowFusePole', labelKey: 'modals.shortcuts.items.simBlowFusePole', chords: [[key('modals.shortcuts.keys.click')]] },
      { id: 'simBlowFuse', labelKey: 'modals.shortcuts.items.simBlowFuse', chords: [[lit('Shift'), key('modals.shortcuts.keys.click')]] },
    ],
  },
];
