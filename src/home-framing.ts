import { Box3, PerspectiveCamera, Vector3, type Object3D } from 'three';
import type { ScreenBounds } from './car-bounds.ts';
import type { FoldableRect } from './foldable-layout.ts';

type Rect = { left: number; top: number; right: number; bottom: number };
type Crop = { scale: number; x: number; y: number };
type Anchor = { x: number; y: number; below?: number };
const HOME_LENS_HANDOFF_MS = 220;
const GARAGE_ROAD_MAX_CROP = 3.6;
const PANEL_CLEARANCE = 9;
const COMPACT_PANEL_CLEARANCE = 6;
const COMPACT_LANDMARK_MARGIN = 8;
const HEADER_CLEARANCE = 6;
const identity: Crop = { scale: 1, x: 0, y: 0 };
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const intersects = (a: Rect, b: Rect) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
const inset = (rect: Rect, pad: number) => ({
  left: rect.left + pad, right: rect.right - pad, top: rect.top + pad, bottom: rect.bottom - pad,
});

/** Fill the usable camera bay, not the physical viewport; keep the current composition centre where possible.
 * `keep` is the framed landmark's anchor (screen px); `below` is the header line it must stay under. */
export function fitHomeCar(
  car: Rect, pane: Rect, panels: readonly Rect[], width: number, height: number, maxScale: number,
  keep?: Anchor,
): Crop {
  return fitHomeComposition(car, pane, panels, width, height, maxScale, keep, PANEL_CLEARANCE);
}

function fitHomeComposition(
  car: Rect, pane: Rect, panels: readonly Rect[], width: number, height: number, maxScale: number,
  keep: Anchor | undefined, clearance: number, compactLandmark = false,
): Crop {
  const carW = car.right - car.left, carH = car.bottom - car.top;
  if (!(width > 0 && height > 0 && carW > 0 && carH > 0) || ![carW, carH].every(Number.isFinite)) return identity;
  const safe = inset(pane, clamp(Math.min(pane.right - pane.left, pane.bottom - pane.top) * .035, 10, 26));
  const obstacles = panels.map(panel => inset(panel, -clearance)).filter(panel => intersects(panel, safe));
  const yEdges = [...new Set([safe.top, safe.bottom, ...obstacles.flatMap(({ top, bottom }) => [
    clamp(top, safe.top, safe.bottom), clamp(bottom, safe.top, safe.bottom),
  ])])].sort((a, b) => a - b);
  const cx = (car.left + car.right) / 2, cy = (car.top + car.bottom) / 2;
  const preferred = .035 * Math.min(width, height);
  const held = keep && keep.x >= preferred && keep.x <= width - preferred && keep.y >= preferred && keep.y <= height - preferred ? keep : undefined;
  const m = compactLandmark ? Math.min(preferred, COMPACT_LANDMARK_MARGIN) : preferred;
  let best = identity, bestScore = -Infinity;
  const consider = (left: number, top: number, right: number, bottom: number) => {
    const start = Math.min(maxScale, (right - left) / carW, (bottom - top) / carH);
    if (start < .62) return;
    // The last step lands on the .62 floor itself, whatever fraction the bay starts from.
    for (let scale = start; ; scale = Math.max(.62, scale - .01)) {
      // The car centre's range in this bay, narrowed so the scaled landmark offset stays on screen.
      const halfW = carW * scale / 2, halfH = carH * scale / 2, dx = held ? scale * (held.x - cx) : 0, dy = held ? scale * (held.y - cy) : 0;
      const xLo = Math.max(left + halfW, held ? m - dx : -Infinity), xHi = Math.min(right - halfW, held ? width - m - dx : Infinity);
      const yLo = Math.max(top + halfH, held ? (held.below ?? m) - dy : -Infinity), yHi = Math.min(bottom - halfH, held ? height - m - dy : Infinity);
      if (xLo <= xHi + 1e-6 && yLo <= yHi + 1e-6) { place(scale, clamp(cx, xLo, xHi), clamp(cy, yLo, yHi)); return; }
      if (!held || scale === .62) return;
    }
  };
  const place = (scale: number, x: number, y: number) => {
    // Among similarly sized bays, preserve the designer's eye line rather than jumping to an adjacent corner.
    const score = scale - .22 * Math.hypot((x - cx) / width, (y - cy) / height);
    if (score <= bestScore) return;
    bestScore = score;
    best = { scale, x: 2 * (x - scale * cx) / width + scale - 1, y: 1 - scale + 2 * (scale * cy - y) / height };
  };
  obstacles.sort((a, b) => a.left - b.left);
  // For each available vertical band, subtract its merged lateral obstructions.
  for (const top of yEdges) for (const bottom of yEdges) {
    if (bottom - top < carH * .62) continue;
    let left = safe.left;
    for (const panel of obstacles) {
      if (panel.top >= bottom || panel.bottom <= top) continue;
      consider(left, top, clamp(panel.left, safe.left, safe.right), bottom);
      left = Math.max(left, Math.min(panel.right, safe.right));
    }
    consider(left, top, safe.right, bottom);
  }
  if (held && best === identity) {
    // A rules panel can leave just enough room for both with a tighter gap.
    if (clearance === PANEL_CLEARANCE) return fitHomeComposition(car, pane, panels, width, height, maxScale, held, COMPACT_PANEL_CLEARANCE);
    // A taller static silhouette (Reduced Motion) can miss by a CSS pixel even here.
    // Keep the car's clearance and zoom floor; use only the landmark's spare viewport margin.
    if (!compactLandmark) return fitHomeComposition(car, pane, panels, width, height, maxScale, held, clearance, true);
    // No room under the header: hold the landmark inside the viewport at least.
    const plain = held.below === undefined ? undefined : { x: held.x, y: held.y };
    return fitHomeComposition(car, pane, panels, width, height, maxScale, plain, PANEL_CLEARANCE);
  }
  if (Math.abs(best.scale - 1) < .002 && Math.abs(best.x) < .002 && Math.abs(best.y) < .002) return identity;
  return best;
}

/** Preserve the existing portrait/fold lens, then apply the Home-only crop in normalized screen space. */
export function applyHomeCarCrop(camera: PerspectiveCamera, crop: Crop): void {
  const v = camera.view?.enabled ? camera.view : null, aspect = camera.aspect;
  const fullWidth = v?.fullWidth ?? aspect, fullHeight = v?.fullHeight ?? 1;
  const width = v?.width ?? fullWidth, height = v?.height ?? fullHeight;
  const center = 1 - 1 / crop.scale;
  camera.setViewOffset(fullWidth, fullHeight,
    (v?.offsetX ?? 0) + width * (center - crop.x / crop.scale) / 2,
    (v?.offsetY ?? 0) + height * (center + crop.y / crop.scale) / 2,
    width / crop.scale, height / crop.scale);
}

const PANELS = [
  '.topbar', '.home-intro-topbar', '.lobby-setup', '.lobby-race-heading', '#race-mode-picker',
  '#home-mode-preview', '#daily-card', '#showcase-camera-dock', '.intro-actions', '#start-button', '.intro-wordmark',
];
type Host = { car: Object3D; keep: Object3D };
type Measure = (eye: Vector3, look: Vector3, measure: boolean, host: Host | undefined, fov: number, visibleOnly: boolean) => ScreenBounds;

/** Layout and mesh projection are sampled only on a real viewport, UI, or model change, never each animation frame. */
export function createHomeFraming(
  canvas: HTMLCanvasElement, camera: PerspectiveCamera, landmark: () => Object3D | null = () => null,
  now: () => number = () => performance.now(),
) {
  const panels = PANELS.map(selector => document.querySelector<HTMLElement>(selector)).filter(node => node !== null);
  const setupPanel = panels.find(panel => panel.matches('.lobby-setup'));
  let dirty = true, lastFrame = false;
  let active = false, resizeCut = false;
  let fittedWidth = 0, fittedHeight = 0;
  let lastWidth = 0, lastHeight = 0, lastFov = 0;
  let lastStage = '', lastModel: string | undefined, lastSilhouette = 0, lastFold: FoldableRect | undefined;
  let crop: Crop = identity;
  let garageRoadKey = '', garageRoadCrop: Crop = identity;
  let openingHome = false, lastOpeningHome = false;
  let handoff: { from: Crop; start: number } | undefined;
  const stageLook = camera.position.clone();
  const probe = new PerspectiveCamera(), box = new Box3(), top = new Vector3();
  /** The framed landmark's top centre on screen (px), through the same lens and pose as the car bounds. */
  function landmarkAnchor(fov: number, eye: Vector3, look: Vector3, width: number, height: number) {
    const hero = landmark();
    if (!hero?.visible || box.setFromObject(hero).isEmpty()) return undefined;
    probe.fov = fov; probe.aspect = camera.aspect; probe.filmOffset = camera.filmOffset; probe.view = camera.view;
    probe.position.copy(eye); probe.lookAt(look); probe.updateProjectionMatrix(); probe.updateMatrixWorld(true);
    // The keeper house pulls the box centre off a tower's axis, so a landmark may name its own crown.
    const crown = hero.userData.crown as Vector3 | undefined;
    (crown ? top.copy(crown).applyMatrix4(hero.matrixWorld) : box.getCenter(top).setY(box.max.y)).project(probe);
    if (!(top.z > -1 && top.z < 1)) return undefined;
    // Only the wide layout paints the top bar opaque; narrow ones show the crown between its controls.
    const header = crown && width >= 1200 ? document.querySelector('.topbar')?.getBoundingClientRect().bottom : undefined;
    return { x: (1 + top.x) * width / 2, y: (1 - top.y) * height / 2,
      below: header ? header + HEADER_CLEARANCE : undefined };
  }
  const observer = new ResizeObserver(() => {
    dirty = true;
    if (canvas.dataset.homeShowroom) canvas.dispatchEvent(new Event('skyline:home-layout'));
  });
  observer.observe(canvas);
  for (const panel of panels) observer.observe(panel);
  /** Keep the new lens and automatic pose in sync on the first resized frame.
   * A snapshot must neither consume a pending cut nor reset Home's history. */
  function prepare(automatic: boolean, snapshot: boolean, openingArrival = false): boolean {
    if (snapshot) return false;
    active = automatic;
    openingHome = openingArrival;
    resizeCut = active && fittedWidth > 0 &&
      (fittedWidth !== innerWidth || fittedHeight !== innerHeight);
    fittedWidth = active ? innerWidth : 0;
    fittedHeight = active ? innerHeight : 0;
    return resizeCut;
  }
  function measureCrop(
    fov: number, eye: Vector3, look: Vector3, fold: FoldableRect | undefined,
    measure: Measure, width: number, height: number, host?: Host,
  ): Crop {
    const b = measure(eye, look, true, host, fov, true);
    const car = { left: (1 + b.minX) * width / 2, right: (1 + b.maxX) * width / 2,
      top: (1 - b.maxY) * height / 2, bottom: (1 - b.minY) * height / 2 };
    const body = getComputedStyle(document.body);
    const edge = (side: string) => parseFloat(body.getPropertyValue('--safe-' + side)) || 0;
    const pane = fold ? {
      left: Math.max(fold.left, edge('left')), top: Math.max(fold.top, edge('top')),
      right: Math.min(fold.left + fold.width, width - edge('right')),
      bottom: Math.min(fold.top + fold.height, height - edge('bottom')),
    } : { left: edge('left'), top: edge('top'), right: width - edge('right'), bottom: height - edge('bottom') };
    const wide = !fold && width >= 1200;
    const setupScrolls = setupPanel && getComputedStyle(setupPanel).overflow === 'auto';
    const footprints = panels.flatMap(panel => {
      const style = getComputedStyle(panel);
      if (style.visibility !== 'visible') return [];
      // The scroll panel already covers its in-flow children; their boxes can extend beyond its clip.
      if (setupScrolls && panel !== setupPanel && setupPanel.contains(panel)
          && style.position !== 'fixed' && style.position !== 'absolute') return [];
      const rect = panel.getBoundingClientRect();
      if (!rect.width || !rect.height) return [];
      // The desktop briefing and Start deck need room for the car's
      // silhouette, idle motion, and outer light to breathe.
      return [{
        left: rect.left, bottom: rect.bottom,
        right: rect.right + (wide && panel.matches('.lobby-setup') ? 18 : 0),
        top: rect.top - (wide && panel.matches('.intro-actions') ? 15 : 0),
      }];
    });
    // Big screens can use more of the room. Phones and narrow hinges preserve ample foreground controls.
    const cap = fold ? 2.2 : width >= 1200 ? 1.7 : width >= 750 && height > width ? 2.05 : 1.95;
    // A Coming Soon stage (host) draws its own scene: the parked track's landmark is not on screen.
    return fitHomeCar(car, pane, footprints, width, height, cap, host ? undefined : landmarkAnchor(fov, eye, look, width, height));
  }
  // The Garage canvas already fits its fold pane. Use its own optics, not
  // the full-screen Home fit. Cache the uncropped pose so opening doors
  // never chases an animated panel or moves the backdrop.
  function fitGarageRoad(
    mode: string, stage: string, model: string | undefined, fov: number, eye: Vector3, look: Vector3, measure: Measure,
  ): void {
    const key = [mode, stage, model, fov, camera.aspect].join(':');
    if (garageRoadKey !== key) {
      const { minX, maxX, minY, maxY } = measure(eye, look, true, undefined, fov, true);
      const width = maxX - minX, height = maxY - minY;
      if (!Number.isFinite(width + height) || width <= 0 || height <= 0) return;
      // Reserve a full safe margin for a raised wing or open doors, stable
      // across motion. This only changes projection, not scene or draw calls.
      const scale = clamp(Math.min(1.18 / width, 1.06 / height), 1, GARAGE_ROAD_MAX_CROP);
      garageRoadKey = key;
      garageRoadCrop = { scale, x: -scale * (maxX + minX) / 2, y: -.05 - scale * (maxY + minY) / 2 };
    }
    applyHomeCarCrop(camera, garageRoadCrop);
  }
  function project(
    fov: number, smoothing: number, photoFov: number | undefined, eye: Vector3, look: Vector3, stage: string,
    model: string | undefined, silhouette: number, fold: FoldableRect | undefined, measure: Measure, snapshotFit?: boolean,
    host?: Host, garageRoadMode?: string,
  ): void {
    // A zero-dt swipe preview still needs the target lens, not the departing track's FOV.
    // Fit that frame against the current controls without consuming the live crop history.
    if (snapshotFit !== undefined) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
      if (snapshotFit) {
        const fitted = measureCrop(fov, eye, look, fold, measure, innerWidth, innerHeight, host);
        if (fitted !== identity) applyHomeCarCrop(camera, fitted);
      }
      return;
    }
    camera.fov = photoFov ?? (resizeCut ? fov : camera.fov + (fov - camera.fov) * smoothing);
    camera.updateProjectionMatrix();
    if (!active) {
      lastFrame = lastOpeningHome = false;
      handoff = undefined;
      if (garageRoadMode) fitGarageRoad(garageRoadMode, stage, model, fov, eye, look, measure);
      else garageRoadKey = '';
      return;
    }
    const width = innerWidth, height = innerHeight;
    const sameView = lastFrame && width === lastWidth && height === lastHeight && fov === lastFov
      && stage === lastStage && model === lastModel && fold === lastFold;
    // The Home panels and wheels can finish moving as the film closes. Keep the last drawn lens for
    // the first live frame, without stalling measurements or carrying a crop across a real view change.
    if (!sameView || openingHome) handoff = undefined;
    const firstLive = sameView && !openingHome && lastOpeningHome;
    if (firstLive) handoff = { from: crop, start: now() };
    lastOpeningHome = openingHome;
    if (!sameView || dirty || silhouette !== lastSilhouette) {
      lastFrame = true;
      dirty = false;
      lastWidth = width; lastHeight = height; lastFov = fov;
      lastStage = stage; lastModel = model; lastSilhouette = silhouette; lastFold = fold;
      crop = measureCrop(fov, eye, look, fold, measure, width, height, host);
    }
    let liveCrop = crop;
    if (handoff) {
      const t = firstLive ? 0 : clamp((now() - handoff.start) / HOME_LENS_HANDOFF_MS, 0, 1);
      if (t >= 1) handoff = undefined;
      else {
        const { from } = handoff, mix = t * t * (3 - 2 * t);
        liveCrop = mix === 0 || crop === from ? from : {
          scale: from.scale + (crop.scale - from.scale) * mix,
          x: from.x + (crop.x - from.x) * mix, y: from.y + (crop.y - from.y) * mix,
        };
      }
    }
    if (liveCrop !== identity) applyHomeCarCrop(camera, liveCrop);
  }
  /** A Coming Soon stage poses the camera itself (upcoming-showcase.ts): fit the car it draws with the same crop. */
  function fitStage(automatic: boolean, snapshot: boolean, stage: string, fold: FoldableRect | undefined, measure: Measure, host: Host, model: string | undefined, openingArrival = false): void {
    prepare(automatic, snapshot, openingArrival);
    camera.getWorldDirection(stageLook).add(camera.position);
    const silhouette = Math.round((host.car.userData.wheels?.[0]?.rotation.z ?? 0) * 4);
    project(camera.fov, 1, undefined, camera.position, stageLook, stage, model, silhouette, fold, measure,
      snapshot ? automatic : undefined, host);
  }
  return { prepare, project, fitStage, dispose: () => observer.disconnect() };
}
