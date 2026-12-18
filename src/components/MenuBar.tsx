import { useEffect, useRef, useState } from 'react';
import { useTranslation } from '../i18n/useTranslation';
import { useDocumentStore } from '../store/documentStore';
import { useSimulationStore } from '../store/simulationStore';
import { useUiStore } from '../store/uiStore';
import {
  copySelection,
  cutSelection,
  deleteSelection,
  duplicateSelection,
  pasteFromClipboard,
  selectAllElements,
} from '../store/editActions';
import {
  createNewDocumentAction,
  loadExampleAction,
  openDocumentAction,
  saveDocumentAction,
} from '../store/fileActions';

type MenuId = 'file' | 'edit' | 'draw' | 'mode' | 'view' | 'bars' | 'window' | 'help';

interface MenuItemDef {
  readonly kind: 'item';
  readonly label: string;
  readonly shortcut?: string;
  readonly checked?: boolean;
  readonly disabled?: boolean;
  readonly title?: string;
  readonly onClick?: () => void;
}

interface MenuSeparatorDef {
  readonly kind: 'separator';
}

type MenuEntry = MenuItemDef | MenuSeparatorDef;

export function MenuBar() {
  const { t, locale, setLocale } = useTranslation();
  const [openMenu, setOpenMenu] = useState<MenuId | null>(null);
  const barRef = useRef<HTMLDivElement | null>(null);

  const sheet = useDocumentStore((s) => s.document.sheets[s.activeSheetIndex] ?? s.document.sheets[0]);
  const canUndo = useDocumentStore((s) => s.past.length > 0);
  const canRedo = useDocumentStore((s) => s.future.length > 0);
  const undo = useDocumentStore((s) => s.undo);
  const redo = useDocumentStore((s) => s.redo);
  const setSheetFormat = useDocumentStore((s) => s.setSheetFormat);
  const toggleGrid = useDocumentStore((s) => s.toggleGrid);

  const simMode = useSimulationStore((s) => s.mode);
  const simStart = useSimulationStore((s) => s.start);
  const simStop = useSimulationStore((s) => s.stop);
  const simActive = simMode !== 'stopped';

  const visibleBars = useUiStore((s) => s.visibleBars);
  const selectedIds = useUiStore((s) => s.selectedIds);
  const hasClipboard = useUiStore((s) => s.clipboard !== null);
  const navigationMode = useUiStore((s) => s.navigationMode);
  const toggleBar = useUiStore((s) => s.toggleBar);
  const zoomByFactor = useUiStore((s) => s.zoomByFactor);
  const requestFitToSheet = useUiStore((s) => s.requestFitToSheet);
  const setActiveTool = useUiStore((s) => s.setActiveTool);
  const setNavigationMode = useUiStore((s) => s.setNavigationMode);
  const setTitleBlockModalOpen = useUiStore((s) => s.setTitleBlockModalOpen);
  const setAboutModalOpen = useUiStore((s) => s.setAboutModalOpen);
  const setShareModalOpen = useUiStore((s) => s.setShareModalOpen);
  const setExamplesModalOpen = useUiStore((s) => s.setExamplesModalOpen);
  const setEditingComponentId = useUiStore((s) => s.setEditingComponentId);

  const hasSelection = !simActive && selectedIds.length > 0;
  const singleSelectedComponent =
    !simActive && selectedIds.length === 1 && sheet
      ? sheet.components.find((c) => c.id === selectedIds[0]) ?? null
      : null;

  useEffect(() => {
    if (!openMenu) {
      return;
    }
    const handleOutside = (e: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    window.addEventListener('mousedown', handleOutside);
    return () => window.removeEventListener('mousedown', handleOutside);
  }, [openMenu]);

  const runAndClose = (fn: () => void) => {
    fn();
    setOpenMenu(null);
  };

  const plannedPhase = (phase: number) => t('app.plannedForPhase', { phase });

  const menus: Readonly<Record<MenuId, readonly MenuEntry[]>> = {
    file: [
      { kind: 'item', label: t('menuItems.newSheet'), onClick: () => runAndClose(createNewDocumentAction) },
      { kind: 'item', label: t('menuItems.openFile'), shortcut: 'Ctrl+O', onClick: () => runAndClose(() => { void openDocumentAction(); }) },
      { kind: 'item', label: t('menuItems.saveFile'), shortcut: 'Ctrl+S', onClick: () => runAndClose(() => { void saveDocumentAction(); }) },
      { kind: 'item', label: t('menuItems.shareUrl'), onClick: () => runAndClose(() => setShareModalOpen(true)) },
      { kind: 'separator' },
      { kind: 'item', label: t('menuItems.examplesGallery'), onClick: () => runAndClose(() => setExamplesModalOpen(true)) },
      { kind: 'item', label: t('menuItems.loadSampleDirect'), onClick: () => runAndClose(() => loadExampleAction('direct-start')) },
      { kind: 'item', label: t('menuItems.loadSampleReversing'), onClick: () => runAndClose(() => loadExampleAction('reversing-starter')) },
      { kind: 'item', label: t('menuItems.loadSampleStarDelta'), onClick: () => runAndClose(() => loadExampleAction('star-delta')) },
      { kind: 'separator' },
      { kind: 'item', label: t('menuItems.titleBlock'), disabled: simActive, onClick: () => runAndClose(() => setTitleBlockModalOpen(true)) },
      { kind: 'item', label: t('menuItems.print'), shortcut: 'Ctrl+P', disabled: true, title: plannedPhase(5) },
    ],
    edit: [
      { kind: 'item', label: t('menuItems.undo'), shortcut: 'Ctrl+Z', disabled: simActive || !canUndo, onClick: () => runAndClose(() => undo()) },
      { kind: 'item', label: t('menuItems.redo'), shortcut: 'Ctrl+Y', disabled: simActive || !canRedo, onClick: () => runAndClose(() => redo()) },
      { kind: 'separator' },
      { kind: 'item', label: t('menuItems.cut'), shortcut: 'Ctrl+X', disabled: !hasSelection, onClick: () => runAndClose(() => { cutSelection(); }) },
      { kind: 'item', label: t('menuItems.copy'), shortcut: 'Ctrl+C', disabled: !hasSelection, onClick: () => runAndClose(() => { copySelection(); }) },
      { kind: 'item', label: t('menuItems.paste'), shortcut: 'Ctrl+V', disabled: simActive || !hasClipboard, onClick: () => runAndClose(() => { void pasteFromClipboard(); }) },
      { kind: 'item', label: t('menuItems.duplicate'), shortcut: 'Ctrl+D', disabled: !hasSelection, onClick: () => runAndClose(() => { duplicateSelection(); }) },
      { kind: 'item', label: t('menuItems.delete'), shortcut: 'Del', disabled: !hasSelection, onClick: () => runAndClose(() => deleteSelection()) },
      { kind: 'separator' },
      { kind: 'item', label: t('menuItems.selectAll'), shortcut: 'Ctrl+A', disabled: simActive, onClick: () => runAndClose(() => selectAllElements()) },
      { kind: 'item', label: t('menuItems.properties'), shortcut: 'Enter', disabled: !singleSelectedComponent, onClick: () => runAndClose(() => { if (singleSelectedComponent) setEditingComponentId(singleSelectedComponent.id); }) },
    ],
    draw: [
      { kind: 'item', label: t('menuItems.toolPan'), disabled: simActive, onClick: () => runAndClose(() => setActiveTool({ kind: 'pan' })) },
      { kind: 'item', label: t('menuItems.toolSelect'), shortcut: 'S', disabled: simActive, onClick: () => runAndClose(() => setActiveTool({ kind: 'select' })) },
      { kind: 'separator' },
      { kind: 'item', label: t('menuItems.toolWirePhase'), disabled: simActive, onClick: () => runAndClose(() => setActiveTool({ kind: 'wire', style: 'PHASE' })) },
      { kind: 'item', label: t('menuItems.toolWireNeutral'), disabled: simActive, onClick: () => runAndClose(() => setActiveTool({ kind: 'wire', style: 'NEUTRAL' })) },
      { kind: 'item', label: t('menuItems.toolWirePe'), disabled: simActive, onClick: () => runAndClose(() => setActiveTool({ kind: 'wire', style: 'PE' })) },
      { kind: 'item', label: t('menuItems.toolWireBus3f'), disabled: simActive, onClick: () => runAndClose(() => setActiveTool({ kind: 'wire', style: 'PHASE', bus3f: true })) },
      { kind: 'item', label: t('menuItems.toolJunction'), disabled: simActive, onClick: () => runAndClose(() => setActiveTool({ kind: 'junction' })) },
      { kind: 'separator' },
      { kind: 'item', label: t('menuItems.toolText'), disabled: simActive, onClick: () => runAndClose(() => setActiveTool({ kind: 'draw', drawTool: 'text' })) },
    ],
    mode: [
      { kind: 'item', label: t('menuItems.modeEdit'), shortcut: 'F6', checked: !simActive, onClick: () => runAndClose(simStop) },
      { kind: 'item', label: t('menuItems.modeSimulate'), shortcut: 'F5', checked: simActive, onClick: () => runAndClose(simStart) },
    ],
    view: [
      { kind: 'item', label: t('menuItems.zoomIn'), onClick: () => runAndClose(() => zoomByFactor(1.25)) },
      { kind: 'item', label: t('menuItems.zoomOut'), onClick: () => runAndClose(() => zoomByFactor(1 / 1.25)) },
      { kind: 'item', label: t('menuItems.zoomFit'), onClick: () => runAndClose(() => requestFitToSheet()) },
      { kind: 'separator' },
      { kind: 'item', label: t('menuItems.toggleGrid'), checked: sheet?.showGrid ?? true, onClick: () => runAndClose(() => toggleGrid()) },
      { kind: 'separator' },
      { kind: 'item', label: t('menuItems.navModern'), checked: navigationMode === 'modern', onClick: () => runAndClose(() => setNavigationMode('modern')) },
      { kind: 'item', label: t('menuItems.navClassic'), checked: navigationMode === 'classic', onClick: () => runAndClose(() => setNavigationMode('classic')) },
      { kind: 'separator' },
      { kind: 'item', label: t('menuItems.sheetA4Landscape'), disabled: simActive, checked: sheet?.sheetFormat === 'A4_LANDSCAPE', onClick: () => runAndClose(() => setSheetFormat('A4_LANDSCAPE')) },
      { kind: 'item', label: t('menuItems.sheetA4Portrait'), disabled: simActive, checked: sheet?.sheetFormat === 'A4_PORTRAIT', onClick: () => runAndClose(() => setSheetFormat('A4_PORTRAIT')) },
      { kind: 'item', label: t('menuItems.sheetA3Landscape'), disabled: simActive, checked: sheet?.sheetFormat === 'A3_LANDSCAPE', onClick: () => runAndClose(() => setSheetFormat('A3_LANDSCAPE')) },
    ],
    bars: [
      { kind: 'item', label: t('menuItems.barStandard'), checked: visibleBars.standard, onClick: () => runAndClose(() => toggleBar('standard')) },
      { kind: 'item', label: t('menuItems.barCategories'), checked: visibleBars.categories, onClick: () => runAndClose(() => toggleBar('categories')) },
      { kind: 'item', label: t('menuItems.barLeftDraw'), checked: visibleBars.leftDraw, onClick: () => runAndClose(() => toggleBar('leftDraw')) },
      { kind: 'item', label: t('menuItems.barRightPalette'), checked: visibleBars.rightPalette, onClick: () => runAndClose(() => toggleBar('rightPalette')) },
      { kind: 'item', label: t('menuItems.barStatus'), checked: visibleBars.status, onClick: () => runAndClose(() => toggleBar('status')) },
    ],
    window: [
      { kind: 'item', label: t('menuItems.resetCamera'), onClick: () => runAndClose(() => requestFitToSheet()) },
      { kind: 'separator' },
      { kind: 'item', label: t('menuItems.langEs'), checked: locale === 'es', onClick: () => runAndClose(() => setLocale('es')) },
      { kind: 'item', label: t('menuItems.langEn'), checked: locale === 'en', onClick: () => runAndClose(() => setLocale('en')) },
    ],
    help: [
      { kind: 'item', label: t('menuItems.about'), onClick: () => runAndClose(() => setAboutModalOpen(true)) },
    ],
  };

  const menuOrder: readonly MenuId[] = [
    'file',
    'edit',
    'draw',
    'mode',
    'view',
    'bars',
    'window',
    'help',
  ];

  return (
    <header
      ref={barRef}
      className="flex h-7 items-center justify-between border-b border-slate-300 bg-slate-100 px-1.5 text-xs select-none"
    >
      <div className="flex items-center gap-0.5">
        {/* Compact NeoCADe IEC icon */}
        <div className="mr-1.5 flex items-center gap-1 font-bold text-emerald-800">
          <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden="true">
            <rect x={1} y={1} width={18} height={18} rx={3} fill="#15803D" />
            <path d="M5 14 L5 6 L10 12 L15 6 L15 14" stroke="#FFFFFF" strokeWidth={1.8} fill="none" />
          </svg>
          <span className="hidden sm:inline">{t('app.name')}</span>
        </div>

        {menuOrder.map((menuId) => {
          const isOpen = openMenu === menuId;
          return (
            <div key={menuId} className="relative">
              <button
                type="button"
                onClick={() => setOpenMenu(isOpen ? null : menuId)}
                onMouseEnter={() => {
                  if (openMenu !== null && openMenu !== menuId) {
                    setOpenMenu(menuId);
                  }
                }}
                className={`rounded px-2 py-0.5 text-slate-800 transition-colors ${
                  isOpen ? 'bg-emerald-700 text-white' : 'hover:bg-slate-200'
                }`}
              >
                {t(`menu.${menuId}`)}
              </button>

              {isOpen && (
                <div className="absolute left-0 top-full z-50 mt-0.5 min-w-56 rounded border border-slate-300 bg-white py-1 shadow-lg">
                  {menus[menuId].map((entry, idx) => {
                    if (entry.kind === 'separator') {
                      return <div key={`sep-${idx}`} className="my-1 border-t border-slate-200" />;
                    }
                    return (
                      <button
                        key={entry.label}
                        type="button"
                        disabled={entry.disabled}
                        title={entry.title}
                        onClick={entry.onClick}
                        className={`flex w-full items-center justify-between px-3 py-1 text-left text-xs ${
                          entry.disabled
                            ? 'cursor-not-allowed text-slate-400'
                            : 'text-slate-800 hover:bg-emerald-50 hover:text-emerald-900'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <span className="inline-block w-3 text-center text-emerald-700">
                            {entry.checked ? '✓' : ''}
                          </span>
                          <span>{entry.label}</span>
                        </span>
                        {entry.shortcut && (
                          <span className="ml-4 font-mono text-[10px] text-slate-400">
                            {entry.shortcut}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Offline ES / EN language toggle */}
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => setLocale(locale === 'es' ? 'en' : 'es')}
          title={t('menuItems.language')}
          className="rounded border border-slate-300 bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700 hover:bg-slate-50"
        >
          {locale.toUpperCase()}
        </button>
      </div>
    </header>
  );
}
