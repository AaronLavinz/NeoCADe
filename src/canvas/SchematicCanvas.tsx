import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { useDocumentStore } from '../store/documentStore';
import { useUiStore } from '../store/uiStore';
import { screenToWorld } from './camera';
import { getSheetMetrics } from './sheetMetrics';
import { snapToGrid } from '../model/grid';
import { SheetFrame } from './SheetFrame';
import { WireLayer } from './WireLayer';
import { ComponentLayer } from './ComponentLayer';
import { AnnotationLayer } from './AnnotationLayer';

interface PanSession {
  readonly pointerId: number;
  readonly lastX: number;
  readonly lastY: number;
}

export function SchematicCanvas() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const panSessionRef = useRef<PanSession | null>(null);
  const didInitialFitRef = useRef(false);

  const [spacePressed, setSpacePressed] = useState(false);
  const [isPanning, setIsPanning] = useState(false);

  const sheet = useDocumentStore((s) => s.document.sheets[s.activeSheetIndex] ?? s.document.sheets[0]);
  const camera = useUiStore((s) => s.camera);
  const selectedIds = useUiStore((s) => s.selectedIds);
  const viewerMode = useUiStore((s) => s.viewerMode);
  const fitRequestNonce = useUiStore((s) => s.fitRequestNonce);
  const setViewportSize = useUiStore((s) => s.setViewportSize);
  const fitToSheet = useUiStore((s) => s.fitToSheet);
  const panCamera = useUiStore((s) => s.panCamera);
  const zoomAt = useUiStore((s) => s.zoomAt);
  const setCursorGrid = useUiStore((s) => s.setCursorGrid);
  const setTitleBlockModalOpen = useUiStore((s) => s.setTitleBlockModalOpen);

  const metrics = getSheetMetrics(sheet?.sheetFormat ?? 'A4_LANDSCAPE');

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
      fitToSheet(metrics.width, metrics.height);
    }
  }, [fitRequestNonce, fitToSheet, metrics.height, metrics.width]);

  // Non-passive wheel listener for Figma-style Ctrl+Wheel zoom at cursor & smooth scroll pan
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

      if (e.ctrlKey || e.metaKey) {
        // Exponential zoom factor for smooth mouse wheel & trackpad pinch
        const currentZoom = useUiStore.getState().camera.zoom;
        const zoomFactor = Math.exp(-e.deltaY * 0.0022);
        zoomAt(localX, localY, currentZoom * zoomFactor);
        return;
      }

      if (e.shiftKey) {
        const delta = e.deltaY !== 0 ? e.deltaY : e.deltaX;
        panCamera(-delta, 0);
        return;
      }

      panCamera(-e.deltaX, -e.deltaY);
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [panCamera, zoomAt]);

  // Track Space key for Figma-style Space+Drag free pan
  useEffect(() => {
    const isEditableTarget = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) {
        return false;
      }
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !isEditableTarget(e.target)) {
        e.preventDefault();
        setSpacePressed(true);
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
      setIsPanning(false);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    const isMiddleButton = e.button === 1;
    const isSpaceDrag = spacePressed && e.button === 0;
    if (isMiddleButton || isSpaceDrag) {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      panSessionRef.current = {
        pointerId: e.pointerId,
        lastX: e.clientX,
        lastY: e.clientY,
      };
      setIsPanning(true);
    }
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const el = containerRef.current;
    if (el) {
      const rect = el.getBoundingClientRect();
      const localX = e.clientX - rect.left;
      const localY = e.clientY - rect.top;
      const world = screenToWorld(useUiStore.getState().camera, localX, localY);
      setCursorGrid(snapToGrid(world.x), snapToGrid(world.y));
    }

    const session = panSessionRef.current;
    if (session && session.pointerId === e.pointerId) {
      const dx = e.clientX - session.lastX;
      const dy = e.clientY - session.lastY;
      panSessionRef.current = {
        pointerId: session.pointerId,
        lastX: e.clientX,
        lastY: e.clientY,
      };
      panCamera(dx, dy);
    }
  };

  const endPan = (e: ReactPointerEvent<HTMLDivElement>) => {
    const session = panSessionRef.current;
    if (session && session.pointerId === e.pointerId) {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      panSessionRef.current = null;
      setIsPanning(false);
    }
  };

  if (!sheet) {
    return null;
  }

  const cursorClass = isPanning
    ? 'cursor-grabbing'
    : spacePressed
      ? 'cursor-grab'
      : 'cursor-default';

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endPan}
      onPointerCancel={endPan}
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
            viewerMode={viewerMode}
            onEditTitleBlock={() => setTitleBlockModalOpen(true)}
          />
          <AnnotationLayer annotations={sheet.annotations} />
          <WireLayer
            wires={sheet.wires}
            junctions={sheet.junctions}
            selectedIds={selectedIds}
          />
          <ComponentLayer
            components={sheet.components}
            selectedIds={selectedIds}
          />
        </g>
      </svg>
    </div>
  );
}
