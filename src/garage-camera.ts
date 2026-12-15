import type { CarId } from './car-catalog.ts';
import { effectFocus } from './cinematic-navigation.ts';
/** Studio camera is an event-driven snapshot; only the renderer reads it each frame. */
export interface GarageCamera {
  yaw: number;
  pitch: number;
  zoom: number;
  autoRotate: boolean;
  /** Wide Garage landing composition; independent of the interactive Studio lens. */
  showroom?: boolean;
  /** Static door clearance for the selected player car; cinematic lenses omit it. */
  car?: CarId;
  mode: 'ground' | 'flight';
  /** Roadster airbrake wing: true = opened to its braking angle, false = stowed. */
  wing: boolean;
}

export const GARAGE_CAMERA_FOV = 49;
const FRUSTUM_TAN = Math.tan(GARAGE_CAMERA_FOV * Math.PI / 360);
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
/** Closest Studio setting: intentional detail crop, not the default full-car view. */
export const GARAGE_MIN_ZOOM = .5;
/** Farthest Studio pull-back: far enough to see the whole exhaust jet and NITRO trail. */
export const GARAGE_MAX_ZOOM = 2.4;
/** Longest Studio exhaust past the rear: NITRO trail streaks 6 + 8 × .85 ≈ 12.8 m, max jet ≈ 11.75 m. */
export const GARAGE_EXHAUST_REACH = 13;
export const defaultGarageCamera = (): GarageCamera => ({ yaw: .7, pitch: .27, zoom: 1, autoRotate: true, mode: 'ground', wing: false });

/** Studio presets in ‹ › order. */
export const GARAGE_ANGLES = ['front', 'rear', 'side', 'top', 'cinematic'] as const;
/** Next/previous preset; a free camera ('' after drag or reset) starts from the first or last one. */
export function stepGarageAngle(angle: string, delta: 1 | -1): string {
  const i = GARAGE_ANGLES.indexOf(angle as typeof GARAGE_ANGLES[number]);
  const from = i < 0 ? (delta > 0 ? -1 : 0) : i;
  return GARAGE_ANGLES[(from + delta + GARAGE_ANGLES.length) % GARAGE_ANGLES.length]!;
}

export function garagePreset(view: string): GarageCamera {
  const angles: Record<string, [number, number]> = {
    front: [Math.PI, .2], rear: [0, .2], side: [Math.PI / 2, .2],
    top: [0, 1.18], cinematic: [.7, .27],
  };
  const pose = angles[view];
  return pose ? { yaw: pose[0], pitch: pose[1], zoom: 1, autoRotate: false, mode: 'ground', wing: false } : defaultGarageCamera();
}

export function dragGarageCamera(state: GarageCamera, dx: number, dy: number): GarageCamera {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return state;
  return { ...state, yaw: state.yaw + dx * .008, pitch: clamp(state.pitch - dy * .006, .08, 1.18), autoRotate: false };
}
export function zoomGarageCamera(state: GarageCamera, multiplier: number): GarageCamera {
  return Number.isFinite(multiplier) && multiplier > 0
    ? { ...state, zoom: clamp(state.zoom * multiplier, GARAGE_MIN_ZOOM, GARAGE_MAX_ZOOM) } : state;
}
export const toggleGarageWing = (state: GarageCamera): GarageCamera => ({ ...state, wing: !state.wing });
export const toggleGarageOrbit = (state: GarageCamera): GarageCamera => ({ ...state, autoRotate: !state.autoRotate });

export const releaseGarageOrbit = (camera: GarageCamera, orbitBeforeGesture: boolean): GarageCamera =>
  ({ ...camera, autoRotate: orbitBeforeGesture });

/** Fit the entire car's bounding sphere in both FOV axes, including narrow phones. */
export function garageFittedDistance(aspect: number, zoom: number, radius: number): number {
  const safeAspect = Number.isFinite(aspect) && aspect > 0 ? clamp(aspect, .45, 2.5) : 1;
  const safeZoom = Number.isFinite(zoom) && zoom > 0 ? clamp(zoom, .75, 1.6) : 1;
  const safeRadius = Number.isFinite(radius) && radius > 0 ? radius : 3.2;
  const halfFov = Math.atan(FRUSTUM_TAN * Math.min(1, safeAspect));
  const fitted = safeRadius * 1.1 / Math.sin(halfFov);
  return Math.max(fitted, Math.max(10, 8.5 / Math.max(.65, Math.min(1, safeAspect))) * safeZoom);
}


/** Change display pose without losing the player's selected camera angle. */
export const setGarageMode = (camera: GarageCamera, mode: GarageCamera['mode']): GarageCamera =>
  ({ ...camera, mode });

/** Frame projected vehicle bounds, not its oversized bounding sphere. */
export function garageFramedDistance(
  aspect: number, zoom: number, half: { x: number; y: number; z: number }, yaw: number, pitch: number,
): number {
  const safeAspect = Number.isFinite(aspect) && aspect > 0 ? clamp(aspect, .45, 2.5) : 1;
  const safeZoom = Number.isFinite(zoom) && zoom > 0 ? clamp(zoom, .75, GARAGE_MAX_ZOOM) : 1;
  // Past the default view, grow the framed length by the exhaust reach on BOTH ends, so the
  // car stays centred and front and rear views share one pull-back limit.
  const z = half.z + GARAGE_EXHAUST_REACH * clamp((safeZoom - 1) / (GARAGE_MAX_ZOOM - 1), 0, 1);
  const sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch);
  const width = Math.abs(cy) * half.x + Math.abs(sy) * z;
  const height = Math.abs(sy * sp) * half.x + Math.abs(cp) * half.y + Math.abs(cy * sp) * z;
  const depth = Math.abs(sy * cp) * half.x + Math.abs(sp) * half.y + Math.abs(cy * cp) * z;
  const vTan = FRUSTUM_TAN;
  const fit = Math.max(width / (vTan * safeAspect), height / vTan);
  return Math.max(4, depth + fit * (1.12 + (Math.min(safeZoom, 1.6) - .75) * .45));
}

type CarHalf = { x: number; y: number; z: number };
export type GarageDoorEnvelope = { width: number; bottom: number; top: number; front: number; rear: number };
const FULL_CAR_FILL = .9;
const CLOSE_UP_FILL = 1.62;

/** Tight, centred turntable lens. The animated doors never enter these neutral-pose bounds. */
export function createGarageInspectionLens() {
  // Reuse the two sets of eight camera-space corners on every orbit frame; no mesh traversal or allocation.
  const x = new Float64Array(16), y = new Float64Array(16), z = new Float64Array(16);
  const lens = { distance: 0, shiftX: 0, shiftY: 0 };
  function project(distance: number, count: number, fill: number, doorRoom: number) {
    let left = Infinity, right = -Infinity, bottom = Infinity, top = -Infinity;
    let bodyFill = 0;
    for (let i = 0; i < count; i++) {
      const inverse = 1 / (distance - z[i]!);
      const px = x[i]! * inverse, py = y[i]! * inverse;
      left = Math.min(left, px); right = Math.max(right, px);
      bottom = Math.min(bottom, py); top = Math.max(top, py);
      if (i === 7) {
        lens.shiftX = (left + right) / 2;
        lens.shiftY = (bottom + top) / 2;
        bodyFill = Math.max(right - left, top - bottom) / 2;
      }
    }
    // Centre the body itself, and leave a separate safety margin for the opened doors.
    const guardedFill = Math.max(right - lens.shiftX, lens.shiftX - left, top - lens.shiftY, lens.shiftY - bottom);
    return Math.max(bodyFill, guardedFill * fill / doorRoom);
  }
  return (aspect: number, zoom: number, half: CarHalf, yaw: number, pitch: number, door?: GarageDoorEnvelope) => {
    const horizontal = FRUSTUM_TAN * (Number.isFinite(aspect) && aspect > 0 ? aspect : 1);
    const sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch);
    const safeZoom = Number.isFinite(zoom) ? clamp(zoom, GARAGE_MIN_ZOOM, GARAGE_MAX_ZOOM) : 1;
    const detail = clamp((1 - safeZoom) / (1 - GARAGE_MIN_ZOOM), 0, 1);
    const fill = FULL_CAR_FILL + (CLOSE_UP_FILL - FULL_CAR_FILL) * detail;
    const doorRoom = fill + .07;
    let min = 0, max = 0;
    const doorWeight = 1 - detail; // close-up inspects the car, not the clearance around it
    const count = door && doorWeight > 0 ? 16 : 8;
    for (let i = 0; i < count; i++) {
      const panel = i >= 8 ? door : undefined;
      const dx = (i & 1 ? 1 : -1) * (panel ? half.x + (panel.width - half.x) * doorWeight : half.x);
      const dy = panel ? (i & 2 ? half.y + (panel.top - half.y) * doorWeight : panel.bottom) : i & 2 ? half.y : -half.y;
      const dz = panel ? (i & 4 ? panel.rear : panel.front) : i & 4 ? half.z : -half.z;
      x[i] = (cy * dx - sy * dz) / horizontal;
      y[i] = (cp * dy - sp * (sy * dx + cy * dz)) / FRUSTUM_TAN;
      z[i] = cp * (sy * dx + cy * dz) + sp * dy;
      min = Math.max(min, z[i]! + .38);
      max = Math.max(max, z[i]! + Math.max(Math.abs(x[i]!), Math.abs(y[i]!)) / fill);
    }
    max = Math.max(min, max);
    // A guard above the body can need extra distance to keep the BODY centred.
    if (project(max, count, fill, doorRoom) > fill) max *= 2;
    // Solve the actual perspective silhouette, not width/height at the nearest depth plane.
    for (let step = 0; step < 9; step++) {
      const mid = (min + max) / 2;
      if (project(mid, count, fill, doorRoom) > fill) min = mid;
      else max = mid;
    }
    // Reserve progressively more space for the trail after the full-car view.
    const trail = Math.max(0, (safeZoom - 1) / (GARAGE_MAX_ZOOM - 1));
    lens.distance = trail
      ? max + (garageFramedDistance(aspect, safeZoom, half, yaw, pitch) - max) * trail
      : max;
    project(lens.distance, count, fill, doorRoom);
    return lens;
  };
}

const SECTION_ANGLES: Readonly<Record<string, string>> = { paints: 'side', effects: 'rear' };
/** Low side for wheel and body-flow effects: under the sill line, above the 0.08 drag limit. */
const LOW_SIDE_PITCH = .1;
/**
 * Inspect-mode camera for a Garage section: Effects faces the exhaust (or the wheels for a
 * wheel/body-flow effect, see `effectFocus`), Paints the flank, Cars orbits; others keep it.
 */
export function garageSectionCamera(section: string, camera: GarageCamera, effect?: string): { camera: GarageCamera; angle: string } | null {
  const low = section === 'effects' && effectFocus(effect) === 'side';
  const angle = low ? 'side' : SECTION_ANGLES[section];
  const base = section === 'cars' ? defaultGarageCamera() : angle ? garagePreset(angle) : null;
  return base && { camera: { ...base, ...(low && { pitch: LOW_SIDE_PITCH }), zoom: camera.zoom, mode: camera.mode, wing: camera.wing }, angle: angle ?? '' };
}
