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
import { ComponentLayer } from './ComponentLayer';
import { AnnotationLayer } from './AnnotationLayer';
import {
  WirePreviewRouter,
  type MarqueePreview,
} from './WirePreviewRouter';
import {
  findNearestPin,
  hitTestSheet,
  normalizeRect,
  selectByMarquee,
} from './geometry';
import {
  findBacktrackTrimPlan,
  getSelectedWiresLooseEndpoints,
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

export function SchematicCanvas() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const panSessionRef = useRef<PanSession | null>(null);
  const dragSessionRef = useRef<DragSession | null>(null);
  const marqueeSessionRef = useRef<MarqueeSession | null>(null);
  const didInitialFitRef = useRef(false);

  const [spacePressed, setSpacePressed] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const [isElasticDragging, setIsElasticDragging] = useState(false);
  const [wireStart, setWireStart] = useState<GridPoint | null>(null);
  const [snappedPin, setSnappedPin] = useState<WorldPin | null>(null);
  const [marquee, setMarquee] = useState<MarqueePreview | null>(null);

  const sheet = useDocumentStore(
    (s) => s.document.sheets[s.activeSheetIndex] ?? s.document.sheets[0]
  );
  const camera = useUiStore((s) => s.camera);
  const cursorGrid = useUiStore((s) => s.cursorGrid);
  const activeTool = useUiStore((s) => s.activeTool);
  const placementRotation = useUiStore((s) => s.placementRotation);
  const wireBendMode = useUiStore((s) => s.wireBendMode);
  const selectedIds = useUiStore((s) => s.selectedIds);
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
    }
    if (activeTool.kind !== 'wire' && activeTool.kind !== 'junction') {
      setSnappedPin(null);
    }
  }, [activeTool]);

  const looseEndpoints = useMemo(() => {
    if (
      isReadOnly ||
      !sheet ||
      (activeTool.kind !== 'pan' && activeTool.kind !== 'select')
    ) {
      return [];
    }
    return getSelectedWiresLooseEndpoints(sheet, selectedIds);
  }, [activeTool.kind, isReadOnly, selectedIds, sheet]);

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
    return findBacktrackTrimPlan(sheet, wireStart, cursorGrid);
  }, [activeTool, cursorGrid, isReadOnly, sheet, wireStart]);

  const handleExtendEndpoint = useCallback((endpoint: LooseWireEndpoint) => {
    const ui = useUiStore.getState();
    if (endpoint.style === 'CUSTOM' && endpoint.customColor) {
      ui.setActiveColor(endpoint.customColor);
    }
    ui.setActiveTool({ kind: 'wire', style: endpoint.style });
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
      if (wireStart !== null) {
        setWireStart(null);
      } else if (activeTool.kind !== 'pan') {
        useUiStore.getState().setActiveTool({ kind: 'pan' });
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
      const snapped: GridPoint = pin
        ? { x: pin.x, y: pin.y }
        : { x: snapToGrid(world.x, GRID_STEP), y: snapToGrid(world.y, GRID_STEP) };

      if (!wireStart) {
        setWireStart(snapped);
        return;
      }

      if (snapped.x === wireStart.x && snapped.y === wireStart.y) {
        setWireStart(null);
        return;
      }

      if (!ui.activeTool.bus3f) {
        const activeTrim = findBacktrackTrimPlan(sheet, wireStart, snapped);
        if (activeTrim) {
          doc.trimWireFromEndpoint(activeTrim);
          setWireStart(null);
          return;
        }
      }

      const lines = ui.activeTool.bus3f
        ? routeBus3F(wireStart, snapped, ui.wireBendMode)
        : routeOrthogonalL(wireStart, snapped, ui.wireBendMode);

      const customColor =
        ui.activeTool.style === 'CUSTOM' ? ui.activeColor : undefined;
      doc.addWires(lines, ui.activeTool.style, customColor);

      // If terminated directly on a pin (single wire), finish run; otherwise chain from corner
      if (pin && !ui.activeTool.bus3f) {
        setWireStart(null);
      } else {
        setWireStart(snapped);
      }
      return;
    }

    // 3. Junction tool
    if (ui.activeTool.kind === 'junction') {
      const pin = findNearestPin(sheet.components, world);
      const snapped: GridPoint = pin
        ? { x: pin.x, y: pin.y }
        : { x: snapToGrid(world.x, GRID_STEP), y: snapToGrid(world.y, GRID_STEP) };
      doc.toggleJunction(snapped);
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
        setSnappedPin(pin);
        if (pin) {
          setCursorGrid(pin.x, pin.y);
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
    if (hit && hit.kind === 'wire') {
      e.stopPropagation();
      const chainIds = selectConnectedWireChain(sheet, hit.id);
      useUiStore.getState().setSelectedIds(chainIds);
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
        : activeTool.kind === 'wire' || activeTool.kind === 'junction' || activeTool.kind === 'place_component'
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
      className={`relative flex-1 overflow-hidden bg-slate-300/80 select-none ${cursorClass}`}
    >
      <svg
        className="h-full w-full block"
        role="img"
        aria-label={sheet.titleBlock.title}
      >
        <g
          transform={`translate(${camera.panX} ${camera.panY}) scale(${camera.zoom})`}
        >
          <SheetFrame
            format={sheet.sheetFormat}
            showGrid={sheet.showGrid}
            titleBlock={sheet.titleBlock}
            readOnly={isReadOnly}
            onEditTitleBlock={() => setTitleBlockModalOpen(true)}
          />
          <AnnotationLayer annotations={sheet.annotations} />
          <WireLayer
            wires={sheet.wires}
            junctions={sheet.junctions}
            selectedIds={selectedIds}
            looseEndpoints={looseEndpoints}
            onExtendEndpoint={handleExtendEndpoint}
            simActive={simActive}
            simSnapshot={simSnapshot}
          />
          <ComponentLayer
            components={sheet.components}
            selectedIds={selectedIds}
            simActive={simActive}
            simSnapshot={simSnapshot}
          />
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
              marquee={marquee}
            />
          )}
        </g>
      </svg>
    </div>
  );
}
