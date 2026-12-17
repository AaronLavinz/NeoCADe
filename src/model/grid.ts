import {
  GRID_STEP,
  type ComponentInstance,
  type GridPoint,
  type PinDefinition,
  type Rotation,
  type WorldPin,
} from './types';

/** Snap an arbitrary coordinate to the nearest integer multiple of GRID_STEP. */
export function snapToGrid(value: number, step: number = GRID_STEP): number {
  return Math.round(value / step) * step;
}

/** Check whether a coordinate lies exactly on an integer multiple of GRID_STEP. */
export function isOnGrid(value: number, step: number = GRID_STEP): boolean {
  return Number.isInteger(value) && value % step === 0;
}

/**
 * Transform a local pin offset `(dx, dy)` by optional horizontal mirror
 * and clockwise rotation (`0°`, `90°`, `180°`, `270°`).
 */
export function transformPinOffset(
  dx: number,
  dy: number,
  rotation: Rotation,
  mirrorX: boolean = false
): GridPoint {
  const mx = mirrorX ? -dx : dx;
  const my = dy;

  let rx: number;
  let ry: number;

  switch (rotation) {
    case 0:
      rx = mx;
      ry = my;
      break;
    case 90:
      rx = -my;
      ry = mx;
      break;
    case 180:
      rx = -mx;
      ry = -my;
      break;
    case 270:
      rx = my;
      ry = -mx;
      break;
  }

  // Normalize -0 to 0
  return {
    x: rx === 0 ? 0 : rx,
    y: ry === 0 ? 0 : ry,
  };
}

/** Compute the world-space integer coordinates of a pin for a placed component. */
export function getWorldPinPosition(
  component: Pick<ComponentInstance, 'position' | 'rotation' | 'mirrorX'>,
  pin: Pick<PinDefinition, 'dx' | 'dy'>
): GridPoint {
  const offset = transformPinOffset(
    pin.dx,
    pin.dy,
    component.rotation,
    component.mirrorX
  );
  return {
    x: component.position.x + offset.x,
    y: component.position.y + offset.y,
  };
}

/** Compute all world pins for a placed component given its pin definitions. */
export function getComponentWorldPins(
  component: Pick<ComponentInstance, 'id' | 'position' | 'rotation' | 'mirrorX'>,
  pins: readonly PinDefinition[]
): WorldPin[] {
  return pins.map((pin) => {
    const pos = getWorldPinPosition(component, pin);
    return {
      componentId: component.id,
      pinId: pin.id,
      label: pin.label,
      x: pos.x,
      y: pos.y,
    };
  });
}

/** Canonical string key for an integer grid point. */
export function pointKey(x: number, y: number): string {
  return `${x},${y}`;
}
