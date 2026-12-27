import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { useDocumentStore } from '../store/documentStore';
import { useSimulationStore } from '../store/simulationStore';
import { useUiStore } from '../store/uiStore';
import { screenToWorld } from './camera';
import { getSheetMetrics } from './sheetMetrics';
import { snapToGrid } from '../model/grid';
import { GRID_STEP, type GridPoint, type WorldPin } from '../model/types';
import { SheetFrame } from './SheetFrame';
import { WireLayer } from './WireLayer';
import { ComponentLayer, type FuseHoverHintPayload } from './ComponentLayer';
import { AnnotationLayer } from './AnnotationLayer';
import { useTranslation } from '../i18n/useTranslation';
import type { TranslationKey } from '../i18n';
import { getStrokeWeightConfig, scaleStroke } from './strokeWeight';
import {
  WirePreviewRouter,
  type MarqueePreview,
} from './WirePreviewRouter';
import {
  findNearestPin,
  findNearestWirePoint,
  hitTestSheet,
  normalizeRect,
  selectByMarquee,
  type WireSnapTarget,
} from './geometry';
import {
  findBacktrackTrimPlan,
  getSelectedWiresEndpoints,
  routeBus3F,
  routeOrthogonalL,
  selectConnectedWireChain,
  type LooseWireEndpoint,
} from './wiring';

interface PanSession {
  readonly pointerId: number;
  readonly startX: number;
  readonly startY: number;
  readonly lastX: number;
  readonly lastY: number;
  readonly clearOnClick: boolean;
}

interface DragSession {
  readonly pointerId: number;
  readonly ids: readonly string[];
  readonly elastic: boolean;
  readonly startGridX: number;
  readonly startGridY: number;
  lastGridX: number;
  lastGridY: number;
  startedTransaction: boolean;
}

interface MarqueeSession {
  readonly pointerId: number;
  readonly startWorld: GridPoint;
  readonly shiftKey: boolean;
}

type DrawShapeTool = 'line' | 'rect' | 'ellipse' | 'filledRect' | 'filledEllipse';

interface DrawSession {
  readonly pointerId: number;
  readonly tool: DrawShapeTool;
  readonly start: GridPoint;
  current: GridPoint;
}

interface FuseHoverCardState {
  readonly left: number;
  readonly top: number;
  readonly alignLeft: boolean;
  readonly tag: string;
  readonly labelKey: TranslationKey;
  readonly fusiblePoleCount: number;
}

export function SchematicCanvas() {
  const { t } = useTranslation();
  const [fuseHint, setFuseHint] = useState<FuseHoverCardState | null>(null);

  const showHoverHint = useCallback((payload: FuseHoverHintPayload) => {
    const rect = payload.element.getBoundingClientRect();
    const estimatedWidth = 240;
    const alignLeft = rect.right + 10 + estimatedWidth > window.innerWidth - 12;
    setFuseHint({
      left: alignLeft ? rect.left - 10 : rect.right + 10,
      top: rect.top + rect.height / 2,
      alignLeft,
      tag: payload.tag,
      labelKey: payload.labelKey,
      fusiblePoleCount: payload.fusiblePoleCount,
    });
  }, []);

  const hideHoverHint = useCallback(() => {
    setFuseHint(null);
  }, []);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const panSessionRef = useRef<PanSession | null>(null);
  const dragSessionRef = useRef<DragSession | null>(null);
  const marqueeSessionRef = useRef<MarqueeSession | null>(null);
  const drawSessionRef = useRef<DrawSession | null>(null);
  const didInitialFitRef = useRef(false);

  const [spacePressed, setSpacePressed] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const [isElasticDragging, setIsElasticDragging] = useState(false);
  const [wireStart, setWireStart] = useState<GridPoint | null>(null);
  const [extendingWireId, setExtendingWireId] = useState<string | null>(null);
  const [extendingFromHandle, setExtendingFromHandle] = useState(false);
  const [snappedPin, setSnappedPin] = useState<WorldPin | null>(null);
  const [snappedWire, setSnappedWire] = useState<WireSnapTarget | null>(null);
  const [marquee, setMarquee] = useState<MarqueePreview | null>(null);
  const [drawPreview, setDrawPreview] = useState<{
    readonly tool: DrawShapeTool;
    readonly start: GridPoint;
    readonly current: GridPoint;
  } | null>(null);

  const sheet = useDocumentStore(
    (s) => s.document.sheets[s.activeSheetIndex] ?? s.document.sheets[0]
  );
  const documentStrokeWeight = useDocumentStore((s) => s.document.strokeWeight);
  const { strokeScale } = getStrokeWeightConfig(documentStrokeWeight);
  const camera = useUiStore((s) => s.camera);
  const cursorGrid = useUiStore((s) => s.cursorGrid);
  const activeTool = useUiStore((s) => s.activeTool);
  const placementRotation = useUiStore((s) => s.placementRotation);
  const wireBendMode = useUiStore((s) => s.wireBendMode);
  const activeColor = useUiStore((s) => s.activeColor);
  const strokeWidth = useUiStore((s) => s.strokeWidth);
  const dashedStroke = useUiStore((s) => s.dashedStroke);
  const showCrossReferences = useUiStore((s) => s.showCrossReferences);
  const selectedIds = useUiStore((s) => s.selectedIds);
  const selectedFromWireChain = useUiStore((s) => s.selectedFromWireChain);
  const simMode = useSimulationStore((s) => s.mode);
  const simSnapshot = useSimulationStore((s) => s.snapshot);
  const simActive = simMode !== 'stopped';
  const isReadOnly = simActive;
  const fitRequestNonce = useUiStore((s) => s.fitRequestNonce);
  const setViewportSize = useUiStore((s) => s.setViewportSize);
  const fitToSheet = useUiStore((s) => s.fitToSheet);
  const panCamera = useUiStore((s) => s.panCamera);
  const zoomAt = useUiStore((s) => s.zoomAt);
  const setCursorGrid = useUiStore((s) => s.setCursorGrid);
  const setTitleBlockModalOpen = useUiStore((s) => s.setTitleBlockModalOpen);

  const metrics = getSheetMetrics(sheet?.sheetFormat ?? 'A4_LANDSCAPE');

  // Clear wire routing state when switching tools
  useEffect(() => {
    if (activeTool.kind !== 'wire') {
      setWireStart(null);
      setExtendingWireId(null);
      setExtendingFromHandle(false);
    }
    if (activeTool.kind !== 'wire' && activeTool.kind !== 'junction') {
      setSnappedPin(null);
      setSnappedWire(null);
    }
  }, [activeTool]);

  const looseEndpoints = useMemo(() => {
    if (
      isReadOnly ||
      !sheet ||
      selectedFromWireChain ||
      (activeTool.kind !== 'pan' && activeTool.kind !== 'select')
    ) {
      return [];
    }
    return getSelectedWiresEndpoints(sheet, selectedIds);
  }, [activeTool.kind, isReadOnly, selectedFromWireChain, selectedIds, sheet]);

  const trimPlan = useMemo(() => {
    if (
      isReadOnly ||
      !sheet ||
      activeTool.kind !== 'wire' ||
      activeTool.bus3f ||
      !wireStart
    ) {
      return null;
    }
    return findBacktrackTrimPlan(
      sheet,
      wireStart,
      cursorGrid,
      extendingWireId ?? undefined
    );
  }, [activeTool, cursorGrid, extendingWireId, isReadOnly, sheet, wireStart]);

  const finishWireExtension = useCallback(() => {
    setWireStart(null);
    setExtendingWireId(null);
    setExtendingFromHandle(false);
    setSnappedPin(null);
    setSnappedWire(null);
    const ui = useUiStore.getState();
    ui.setActiveTool({ kind: 'pan' });
    if (!ui.visibleBars.elements) {
      ui.setActiveCategory(null);
    }
  }, []);

  const handleExtendEndpoint = useCallback((endpoint: LooseWireEndpoint) => {
    const ui = useUiStore.getState();
    if (endpoint.style === 'CUSTOM' && endpoint.customColor) {
      ui.setActiveColor(endpoint.customColor);
    }
    ui.setActiveCategory('wires');
    ui.setActiveTool({ kind: 'wire', style: endpoint.style });
    setExtendingWireId(endpoint.wireId);
    setExtendingFromHandle(true);
    setWireStart({ x: endpoint.x, y: endpoint.y });
    setCursorGrid(endpoint.x, endpoint.y);
  }, [setCursorGrid]);

  // Observe container dimensions and fit sheet on initial mount
  useEffect(() => {
    const el = containerRef.current;
    if (!el) {
      return;
    }

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setViewportSize(rect.width, rect.height);
        if (!didInitialFitRef.current) {
          didInitialFitRef.current = true;
          useUiStore.getState().fitToSheet(metrics.width, metrics.height);
        }
      }
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, [metrics.height, metrics.width, setViewportSize]);

  // Refit whenever fitRequestNonce increments or sheet format changes
  useEffect(() => {
    if (didInitialFitRef.current) {
      const el = containerRef.current;
      if (el) {
        const rect = el.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          setViewportSize(rect.width, rect.height);
        }
      }
      fitToSheet(metrics.width, metrics.height);
    }
  }, [fitRequestNonce, fitToSheet, metrics.height, metrics.width, setViewportSize]);

  // Non-passive wheel listener supporting Modern (wheel=zoom) and Classic (wheel=pan, Ctrl+wheel=zoom) modes
  useEffect(() => {
    const el = containerRef.current;
    if (!el) {
      return;
    }

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const localX = e.clientX - rect.left;
      const localY = e.clientY - rect.top;
      const { navigationMode, camera: currentCamera } = useUiStore.getState();

      if (e.ctrlKey || e.metaKey) {
        const zoomFactor = Math.exp(-e.deltaY * 0.0022);
        zoomAt(localX, localY, currentCamera.zoom * zoomFactor);
        return;
      }

      if (e.shiftKey) {
        const delta = e.deltaY !== 0 ? e.deltaY : e.deltaX;
        panCamera(-delta, 0);
        return;
      }

      if (navigationMode === 'modern') {
        const zoomFactor = Math.exp(-e.deltaY * 0.0022);
        zoomAt(localX, localY, currentCamera.zoom * zoomFactor);
        return;
      }

      panCamera(-e.deltaX, -e.deltaY);
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [panCamera, zoomAt]);

  // Track Space (pan / wire bend flip), Tab (wire bend flip), Escape (cancel drag / wire chain)
  useEffect(() => {
    const isEditableTarget = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) {
        return false;
      }
      const tag = target.tagName;
      return (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        target.isContentEditable
      );
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isEditableTarget(e.target)) {
        return;
      }

      const ui = useUiStore.getState();

      // During active wire routing, Space or Tab flips the L-elbow
      if ((e.code === 'Space' || e.code === 'Tab') && ui.activeTool.kind === 'wire' && wireStart !== null) {
        e.preventDefault();
        ui.toggleWireBendMode();
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        setSpacePressed(true);
        return;
      }

      if (e.code === 'Escape') {
        // Cancel an in-progress drag transaction cleanly
        if (dragSessionRef.current) {
          dragSessionRef.current = null;
          setIsElasticDragging(false);
          useDocumentStore.getState().cancelTransaction();
          return;
        }
        // Cancel marquee selection
        if (marqueeSessionRef.current) {
          marqueeSessionRef.current = null;
          setMarquee(null);
          return;
        }
        // Cancel graphic annotation draw
        if (drawSessionRef.current) {
          drawSessionRef.current = null;
          setDrawPreview(null);
          return;
        }
        // Cancel active wire chain (stay in wire mode on first Esc)
        if (wireStart !== null) {
          setWireStart(null);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setSpacePressed(false);
      }
    };

    const onBlur = () => {
      setSpacePressed(false);
      panSessionRef.current = null;
      if (dragSessionRef.current) {
        dragSessionRef.current = null;
        setIsElasticDragging(false);
        useDocumentStore.getState().cancelTransaction();
      }
      marqueeSessionRef.current = null;
      setMarquee(null);
      drawSessionRef.current = null;
      setDrawPreview(null);
      setIsPanning(false);
      useSimulationStore.getState().releaseAllPressed();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [wireStart]);

  const getWorldFromClient = (clientX: number, clientY: number): GridPoint | null => {
    const el = containerRef.current;
    if (!el) {
      return null;
    }
    const rect = el.getBoundingClientRect();
    const localX = clientX - rect.left;
    const localY = clientY - rect.top;
    return screenToWorld(useUiStore.getState().camera, localX, localY);
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    const isMiddleButton = e.button === 1;
    const isSpaceDrag = spacePressed && e.button === 0;
    const isSimPanDrag = isReadOnly && e.button === 0;
    if (isMiddleButton || isSpaceDrag || isSimPanDrag) {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      panSessionRef.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        lastX: e.clientX,
        lastY: e.clientY,
        clearOnClick: false,
      };
      setIsPanning(true);
      return;
    }

    // Right-click cancels active wire chain or returns to Hand (pan) tool
    if (e.button === 2 && !isReadOnly) {
      e.preventDefault();
      if (extendingFromHandle) {
        finishWireExtension();
      } else if (wireStart !== null) {
        setWireStart(null);
        setExtendingWireId(null);
      } else if (activeTool.kind !== 'pan') {
        const ui = useUiStore.getState();
        ui.setActiveTool({ kind: 'pan' });
        if (!ui.visibleBars.elements) {
          ui.setActiveCategory(null);
        }
      }
      return;
    }

    if (e.button !== 0 || isReadOnly || !sheet) {
      return;
    }

    const world = getWorldFromClient(e.clientX, e.clientY);
    if (!world) {
      return;
    }

    const ui = useUiStore.getState();
    const doc = useDocumentStore.getState();

    // 1. Place component tool
    if (ui.activeTool.kind === 'place_component') {
      const gx = snapToGrid(world.x, GRID_STEP);
      const gy = snapToGrid(world.y, GRID_STEP);
      const added = doc.addComponent(
        ui.activeTool.componentType,
        { x: gx, y: gy },
        ui.placementRotation
      );
      if (added) {
        ui.setSelectedIds([added.id]);
      }
      return;
    }

    // 2. Wire routing tool (orthogonal L & Bus 3F)
    if (ui.activeTool.kind === 'wire') {
      const pin = findNearestPin(sheet.components, world);
      const wireSnap = pin
        ? null
        : findNearestWirePoint(
            sheet.wires,
            world,
            undefined,
            extendingWireId ?? undefined
          );
      const snapped: GridPoint = pin
        ? { x: pin.x, y: pin.y }
        : wireSnap
          ? { x: wireSnap.x, y: wireSnap.y }
          : { x: snapToGrid(world.x, GRID_STEP), y: snapToGrid(world.y, GRID_STEP) };

      if (!wireStart) {
        setWireStart(snapped);
        return;
      }

      if (snapped.x === wireStart.x && snapped.y === wireStart.y) {
        if (extendingFromHandle) {
          finishWireExtension();
        } else {
          setWireStart(null);
          setExtendingWireId(null);
        }
        return;
      }

      if (!ui.activeTool.bus3f) {
        const activeTrim = findBacktrackTrimPlan(
          sheet,
          wireStart,
          snapped,
          extendingWireId ?? undefined
        );
        if (activeTrim) {
          doc.trimWireFromEndpoint(activeTrim);
          if (extendingFromHandle) {
            finishWireExtension();
          } else {
            setWireStart(null);
            setExtendingWireId(null);
          }
          return;
        }
      }

      const lines = ui.activeTool.bus3f
        ? routeBus3F(wireStart, snapped, ui.wireBendMode)
        : routeOrthogonalL(wireStart, snapped, ui.wireBendMode);

      const customColor =
        ui.activeTool.style === 'CUSTOM' ? ui.activeColor : undefined;
      doc.addWires(lines, ui.activeTool.style, customColor);

      setExtendingWireId(null);
      if ((pin || wireSnap) && !ui.activeTool.bus3f) {
        // Terminated on a pin or another wire
        if (extendingFromHandle) {
          finishWireExtension();
        } else {
          setWireStart(null);
        }
      } else {
        setWireStart(snapped);
      }
      return;
    }

    // 3. Junction tool
    if (ui.activeTool.kind === 'junction') {
      const pin = findNearestPin(sheet.components, world);
      const wireSnap = pin
        ? null
        : findNearestWirePoint(sheet.wires, world);
      const snapped: GridPoint = pin
        ? { x: pin.x, y: pin.y }
        : wireSnap
          ? { x: wireSnap.x, y: wireSnap.y }
          : { x: snapToGrid(world.x, GRID_STEP), y: snapToGrid(world.y, GRID_STEP) };
      doc.toggleJunction(snapped);
      return;
    }

    // 3b. Graphic annotation drawing tools
    if (ui.activeTool.kind === 'draw') {
      const gx = snapToGrid(world.x, GRID_STEP);
      const gy = snapToGrid(world.y, GRID_STEP);

      if (ui.activeTool.drawTool === 'text') {
        ui.setPendingTextPosition({ x: gx, y: gy });
        return;
      }

      if (ui.activeTool.drawTool === 'fill') {
        const hit = hitTestSheet(sheet, world);
        if (hit && hit.kind === 'annotation') {
          const ann = sheet.annotations.find((a) => a.id === hit.id);
          if (ann && ann.kind === 'shape' && ann.shape !== 'line') {
            const nextFill =
              e.shiftKey || ann.fillColor === ui.activeColor ? null : ui.activeColor;
            doc.updateAnnotation(ann.id, { fillColor: nextFill });
            ui.setSelectedIds([ann.id]);
          }
        }
        return;
      }

      e.currentTarget.setPointerCapture(e.pointerId);
      const start = { x: gx, y: gy };
      drawSessionRef.current = {
        pointerId: e.pointerId,
        tool: ui.activeTool.drawTool,
        start,
        current: start,
      };
      setDrawPreview({
        tool: ui.activeTool.drawTool,
        start,
        current: start,
      });
      return;
    }

    // 4. Smart Hand (pan) & Select tools: hit test elements directly; empty canvas pans or starts marquee
    if (ui.activeTool.kind === 'pan' || ui.activeTool.kind === 'select') {
      const hit = hitTestSheet(sheet, world);
      if (hit) {
        if (e.shiftKey) {
          ui.toggleSelectionId(hit.id);
          if (ui.activeTool.kind === 'select') {
            ui.setActiveTool({ kind: 'pan' });
          }
          return;
        }

        const isAlreadySelected = ui.selectedIds.includes(hit.id);
        const dragIds = isAlreadySelected ? ui.selectedIds : [hit.id];
        if (!isAlreadySelected) {
          ui.setSelectedIds(dragIds);
        }

        const startGridX = snapToGrid(world.x, GRID_STEP);
        const startGridY = snapToGrid(world.y, GRID_STEP);
        const elastic = e.ctrlKey || e.metaKey;

        e.currentTarget.setPointerCapture(e.pointerId);
        dragSessionRef.current = {
          pointerId: e.pointerId,
          ids: dragIds,
          elastic,
          startGridX,
          startGridY,
          lastGridX: startGridX,
          lastGridY: startGridY,
          startedTransaction: false,
        };
        if (elastic) {
          setIsElasticDragging(true);
        }
        return;
      }

      if (ui.activeTool.kind === 'pan') {
        e.currentTarget.setPointerCapture(e.pointerId);
        panSessionRef.current = {
          pointerId: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          lastX: e.clientX,
          lastY: e.clientY,
          clearOnClick: !e.shiftKey,
        };
        setIsPanning(true);
        return;
      }

      // Empty canvas click in Select mode: start marquee selection
      e.currentTarget.setPointerCapture(e.pointerId);
      marqueeSessionRef.current = {
        pointerId: e.pointerId,
        startWorld: world,
        shiftKey: e.shiftKey,
      };
      setMarquee({
        start: world,
        current: world,
        mode: 'contain',
      });
    }
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const world = getWorldFromClient(e.clientX, e.clientY);
    if (world) {
      const ui = useUiStore.getState();
      if (
        sheet &&
        (ui.activeTool.kind === 'wire' || ui.activeTool.kind === 'junction')
      ) {
        const pin = findNearestPin(sheet.components, world);
        const rawWireSnap = pin
          ? null
          : findNearestWirePoint(
              sheet.wires,
              world,
              undefined,
              ui.activeTool.kind === 'wire'
                ? (extendingWireId ?? undefined)
                : undefined
            );
        const wireSnap =
          rawWireSnap &&
          wireStart &&
          rawWireSnap.x === wireStart.x &&
          rawWireSnap.y === wireStart.y
            ? null
            : rawWireSnap;
        setSnappedPin(pin);
        setSnappedWire(wireSnap);
        if (pin) {
          setCursorGrid(pin.x, pin.y);
        } else if (wireSnap) {
          setCursorGrid(wireSnap.x, wireSnap.y);
        } else {
          setCursorGrid(snapToGrid(world.x, GRID_STEP), snapToGrid(world.y, GRID_STEP));
        }
      } else {
        setCursorGrid(snapToGrid(world.x, GRID_STEP), snapToGrid(world.y, GRID_STEP));
      }
    }

    // Pan session
    const panSession = panSessionRef.current;
    if (panSession && panSession.pointerId === e.pointerId) {
      const dx = e.clientX - panSession.lastX;
      const dy = e.clientY - panSession.lastY;
      panSessionRef.current = {
        ...panSession,
        lastX: e.clientX,
        lastY: e.clientY,
      };
      panCamera(dx, dy);
      return;
    }

    // Block drag session (transactional Undo/Redo)
    const dragSession = dragSessionRef.current;
    if (dragSession && dragSession.pointerId === e.pointerId && world) {
      const gx = snapToGrid(world.x, GRID_STEP);
      const gy = snapToGrid(world.y, GRID_STEP);
      const dx = gx - dragSession.lastGridX;
      const dy = gy - dragSession.lastGridY;
      if (dx !== 0 || dy !== 0) {
        const doc = useDocumentStore.getState();
        if (!dragSession.startedTransaction) {
          doc.beginTransaction();
          dragSession.startedTransaction = true;
        }
        if (dragSession.elastic) {
          const totalDx = gx - dragSession.startGridX;
          const totalDy = gy - dragSession.startGridY;
          doc.moveElementsElastic(dragSession.ids, totalDx, totalDy, {
            draft: true,
            cleanup: false,
          });
        } else {
          doc.moveElements(dragSession.ids, dx, dy, { draft: true });
        }
        dragSession.lastGridX = gx;
        dragSession.lastGridY = gy;
      }
      return;
    }

    // Draw annotation session
    const drawSession = drawSessionRef.current;
    if (drawSession && drawSession.pointerId === e.pointerId && world) {
      const gx = snapToGrid(world.x, GRID_STEP);
      const gy = snapToGrid(world.y, GRID_STEP);
      if (gx !== drawSession.current.x || gy !== drawSession.current.y) {
        drawSession.current = { x: gx, y: gy };
        setDrawPreview({
          tool: drawSession.tool,
          start: drawSession.start,
          current: drawSession.current,
        });
      }
      return;
    }

    // Marquee selection session
    const marqueeSession = marqueeSessionRef.current;
    if (marqueeSession && marqueeSession.pointerId === e.pointerId && world) {
      const mode =
        world.x >= marqueeSession.startWorld.x ? 'contain' : 'intersect';
      setMarquee({
        start: marqueeSession.startWorld,
        current: world,
        mode,
      });
    }
  };

  const endInteraction = (e: ReactPointerEvent<HTMLDivElement>) => {
    // End pan
    const panSession = panSessionRef.current;
    if (panSession && panSession.pointerId === e.pointerId) {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      panSessionRef.current = null;
      setIsPanning(false);
      if (panSession.clearOnClick) {
        const dist = Math.hypot(
          e.clientX - panSession.startX,
          e.clientY - panSession.startY
        );
        if (dist < 4) {
          useUiStore.getState().clearSelection();
        }
      }
    }

    // End drag transaction (commits exactly 1 Undo step)
    const dragSession = dragSessionRef.current;
    if (dragSession && dragSession.pointerId === e.pointerId) {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      dragSessionRef.current = null;
      setIsElasticDragging(false);
      if (dragSession.startedTransaction) {
        const doc = useDocumentStore.getState();
        if (dragSession.elastic) {
          const totalDx = dragSession.lastGridX - dragSession.startGridX;
          const totalDy = dragSession.lastGridY - dragSession.startGridY;
          doc.moveElementsElastic(dragSession.ids, totalDx, totalDy, {
            draft: true,
            cleanup: true,
          });
        }
        doc.commitTransaction();
      }
      const ui = useUiStore.getState();
      if (ui.activeTool.kind === 'select') {
        ui.setActiveTool({ kind: 'pan' });
      }
    }

    // End graphic annotation draw session
    const drawSession = drawSessionRef.current;
    if (drawSession && drawSession.pointerId === e.pointerId) {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      drawSessionRef.current = null;
      setDrawPreview(null);
      const { start, current, tool } = drawSession;
      if (start.x !== current.x || start.y !== current.y) {
        const ui = useUiStore.getState();
        const doc = useDocumentStore.getState();
        const isFilled = tool === 'filledRect' || tool === 'filledEllipse';
        const shape =
          tool === 'line'
            ? 'line'
            : tool === 'rect' || tool === 'filledRect'
              ? 'rect'
              : 'ellipse';
        const created = doc.addAnnotation({
          kind: 'shape',
          shape,
          x1: start.x,
          y1: start.y,
          x2: current.x,
          y2: current.y,
          strokeColor: ui.activeColor,
          fillColor: isFilled ? ui.activeColor : null,
          strokeWidth: ui.strokeWidth,
          dashed: ui.dashedStroke,
        });
        ui.setSelectedIds([created.id]);
      }
      return;
    }

    // End marquee selection
    const marqueeSession = marqueeSessionRef.current;
    if (marqueeSession && marqueeSession.pointerId === e.pointerId) {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      marqueeSessionRef.current = null;
      const world = getWorldFromClient(e.clientX, e.clientY);
      setMarquee(null);

      if (sheet && world) {
        const dist = Math.hypot(
          world.x - marqueeSession.startWorld.x,
          world.y - marqueeSession.startWorld.y
        );
        const ui = useUiStore.getState();
        if (dist < 4) {
          if (!marqueeSession.shiftKey) {
            ui.clearSelection();
          }
        } else {
          const rect = normalizeRect(
            marqueeSession.startWorld.x,
            marqueeSession.startWorld.y,
            world.x,
            world.y
          );
          const mode =
            world.x >= marqueeSession.startWorld.x ? 'contain' : 'intersect';
          const found = selectByMarquee(sheet, rect, mode);
          if (marqueeSession.shiftKey) {
            const merged = Array.from(new Set([...ui.selectedIds, ...found]));
            ui.setSelectedIds(merged);
          } else {
            ui.setSelectedIds(found);
          }
        }
      }
      useUiStore.getState().setActiveTool({ kind: 'pan' });
    }
  };

  const handleDoubleClick = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (isReadOnly || !sheet || (activeTool.kind !== 'pan' && activeTool.kind !== 'select')) {
      return;
    }
    const world = getWorldFromClient(e.clientX, e.clientY);
    if (!world) {
      return;
    }
    const hit = hitTestSheet(sheet, world);
    if (hit && hit.kind === 'component') {
      e.stopPropagation();
      useUiStore.getState().setSelectedIds([hit.id]);
      useUiStore.getState().setEditingComponentId(hit.id);
      return;
    }
    if (hit && (hit.kind === 'wire' || hit.kind === 'junction')) {
      e.stopPropagation();
      const chainIds = selectConnectedWireChain(sheet, hit.id);
      if (e.shiftKey) {
        const merged = Array.from(
          new Set([...useUiStore.getState().selectedIds, ...chainIds])
        );
        useUiStore.getState().setSelectedIds(merged, { fromWireChain: true });
      } else {
        useUiStore.getState().setSelectedIds(chainIds, { fromWireChain: true });
      }
      return;
    }
    if (hit && hit.kind === 'annotation') {
      e.stopPropagation();
      useUiStore.getState().setSelectedIds([hit.id]);
      useUiStore.getState().setEditingAnnotationId(hit.id);
    }
  };

  if (!sheet) {
    return null;
  }

  const cursorClass = isPanning
    ? 'cursor-grabbing'
    : isElasticDragging
      ? 'cursor-move'
      : spacePressed || simActive || activeTool.kind === 'pan'
        ? 'cursor-grab'
        : activeTool.kind === 'wire' ||
            activeTool.kind === 'junction' ||
            activeTool.kind === 'place_component' ||
            activeTool.kind === 'draw'
          ? 'cursor-crosshair'
          : 'cursor-default';

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endInteraction}
      onPointerCancel={endInteraction}
      onDoubleClick={handleDoubleClick}
      onContextMenu={(e) => {
        e.preventDefault();
      }}
      onAuxClick={(e) => {
        if (e.button === 1 && e.detail === 2) {
          e.preventDefault();
          fitToSheet(metrics.width, metrics.height);
        }
      }}
      className={`relative flex-1 overflow-hidden bg-zinc-300/75 select-none ${cursorClass}`}
    >
      <svg
        className="h-full w-full block"
        role="img"
        aria-label={sheet.titleBlock.title}
      >
        <g
          transform={`translate(${camera.panX} ${camera.panY}) scale(${camera.zoom})`}
        >
          <g data-neocade-sheet-root="true">
            <SheetFrame
              format={sheet.sheetFormat}
              showGrid={sheet.showGrid}
              gridStyle={sheet.gridStyle ?? 'dots'}
              titleBlock={sheet.titleBlock}
              readOnly={isReadOnly}
              onEditTitleBlock={() => setTitleBlockModalOpen(true)}
              strokeWeight={documentStrokeWeight}
            />
            <AnnotationLayer
              annotations={sheet.annotations}
              selectedIds={selectedIds}
              simActive={simActive}
              strokeWeight={documentStrokeWeight}
            />
            <WireLayer
              wires={sheet.wires}
              junctions={sheet.junctions}
              selectedIds={selectedIds}
              looseEndpoints={looseEndpoints}
              onExtendEndpoint={handleExtendEndpoint}
              simActive={simActive}
              simSnapshot={simSnapshot}
              strokeWeight={documentStrokeWeight}
            />
            <ComponentLayer
              components={sheet.components}
              selectedIds={selectedIds}
              simActive={simActive}
              simSnapshot={simSnapshot}
              sheetFormat={sheet.sheetFormat}
              showCrossReferences={showCrossReferences}
              strokeWeight={documentStrokeWeight}
              onHoverHintShow={showHoverHint}
              onHoverHintHide={hideHoverHint}
            />
          </g>
          {!isReadOnly && drawPreview && (() => {
            const x = Math.min(drawPreview.start.x, drawPreview.current.x);
            const y = Math.min(drawPreview.start.y, drawPreview.current.y);
            const w = Math.abs(drawPreview.current.x - drawPreview.start.x);
            const h = Math.abs(drawPreview.current.y - drawPreview.start.y);
            const dash = dashedStroke ? '4 2' : undefined;
            const previewStrokeWidth = scaleStroke(strokeWidth, strokeScale);
            const isFilled =
              drawPreview.tool === 'filledRect' || drawPreview.tool === 'filledEllipse';
            return (
              <g className="neocade-no-print" pointerEvents="none" opacity={0.8}>
                {drawPreview.tool === 'line' && (
                  <line
                    x1={drawPreview.start.x}
                    y1={drawPreview.start.y}
                    x2={drawPreview.current.x}
                    y2={drawPreview.current.y}
                    stroke={activeColor}
                    strokeWidth={previewStrokeWidth}
                    strokeDasharray={dash}
                  />
                )}
                {(drawPreview.tool === 'rect' || drawPreview.tool === 'filledRect') && (
                  <rect
                    x={x}
                    y={y}
                    width={w}
                    height={h}
                    stroke={activeColor}
                    fill={isFilled ? activeColor : 'none'}
                    fillOpacity={isFilled ? 0.25 : undefined}
                    strokeWidth={previewStrokeWidth}
                    strokeDasharray={dash}
                  />
                )}
                {(drawPreview.tool === 'ellipse' || drawPreview.tool === 'filledEllipse') && (
                  <ellipse
                    cx={x + w / 2}
                    cy={y + h / 2}
                    rx={w / 2}
                    ry={h / 2}
                    stroke={activeColor}
                    fill={isFilled ? activeColor : 'none'}
                    fillOpacity={isFilled ? 0.25 : undefined}
                    strokeWidth={previewStrokeWidth}
                    strokeDasharray={dash}
                  />
                )}
              </g>
            );
          })()}
          {!isReadOnly && (
            <WirePreviewRouter
              activeToolKind={activeTool.kind}
              {...(activeTool.kind === 'place_component'
                ? { componentType: activeTool.componentType }
                : {})}
              placementRotation={placementRotation}
              {...(activeTool.kind === 'wire'
                ? {
                    wireStyle: activeTool.style,
                    wireBus3f: Boolean(activeTool.bus3f),
                  }
                : {})}
              wireStart={wireStart}
              wireBendMode={wireBendMode}
              trimPlan={trimPlan}
              cursorPoint={cursorGrid}
              snappedPin={snappedPin}
              snappedWire={snappedWire}
              marquee={marquee}
              strokeWeight={documentStrokeWeight}
            />
          )}
        </g>
      </svg>
      {fuseHint && (
        <div
          role="tooltip"
          style={{
            left: `${fuseHint.left}px`,
            top: `${fuseHint.top}px`,
            transform: fuseHint.alignLeft
              ? 'translate(-100%, -50%)'
              : 'translateY(-50%)',
          }}
          className="pointer-events-none fixed z-50 rounded-md border border-slate-200 bg-white/95 px-3.5 py-2.5 text-slate-800 shadow-lg backdrop-blur-sm"
        >
          <div className="text-[13px] leading-snug font-semibold text-slate-900">
            {`${fuseHint.tag} (${t(fuseHint.labelKey)})`}
          </div>
          <ul className="mt-1 space-y-0.5 text-[12px] leading-snug text-slate-600">
            {fuseHint.fusiblePoleCount > 1 ? (
              <>
                <li className="flex items-center gap-1.5 whitespace-nowrap">
                  <span className="inline-block h-1 w-1 rounded-full bg-slate-400" />
                  <span>{t('simBar.fuseHintClickPole')}</span>
                </li>
                <li className="flex items-center gap-1.5 whitespace-nowrap">
                  <span className="inline-block h-1 w-1 rounded-full bg-slate-400" />
                  <span>
                    {t('simBar.fuseHintShiftAll', {
                      poles: String(fuseHint.fusiblePoleCount),
                    })}
                  </span>
                </li>
              </>
            ) : (
              <li className="flex items-center gap-1.5 whitespace-nowrap">
                <span className="inline-block h-1 w-1 rounded-full bg-slate-400" />
                <span>{t('simBar.fuseHintClickSingle')}</span>
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
