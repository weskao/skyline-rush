import { PAINTS, type PaintPreset } from './appearance.ts';
import { defaultPaint, equippedCar, isCar, loadCarPaint, reloadCar, validateEquippedCar } from './car-catalog.ts';
import { setWave3DemoAccount } from '#wave3-demo-race';
import { SKIN_CATEGORIES } from './garage-skin-catalog.ts';
import { currentGarageSkins, selectedGarageSkins, cancelGarageSkinPreview, subscribeGarageSkins, setGarageSkinAccount } from '#garage-skin-runtime';
import type { SkinCategory, SkinId } from './garage-skin-catalog.ts';
import type { GaragePose } from './track-preview.ts';
import { garageStudioView, updateGarageStudioView, updateGarageView } from './garage-view-state.ts';
import { defaultGarageCamera, dragGarageCamera, garagePreset, stepGarageAngle, toggleGarageOrbit, zoomGarageCamera, setGarageMode, toggleGarageWing, garageSectionCamera } from './garage-camera.ts';
import { setupGarageStudioGestures } from './garage-studio-gestures.ts';
import { createGarageFrameQueue } from './garage-frame-queue.ts';
import type { GarageCamera } from './garage-camera.ts';
import type { GarageLighting } from './garage-stage.ts';
import { t } from './i18n.ts';
import { setupGarageCarActions } from './garage-car-actions.ts';
import type { AcquisitionActionFor } from './acquisition-reveal.ts';

type Paint = PaintPreset;
type PaintCatalog = Record<string, { stars: number }>;
type GarageState = 'equipped' | 'owned' | 'locked';

interface GarageWorld {
  previewAppearance(paint: Paint): void;
  resize(): void;
  setGarageCamera(camera: GarageCamera | null): void;
  getGarageCameraYaw?(): number | undefined;
  /** Home page only: poses the track-showcase car like the Studio's ground / flight / wing buttons. */
  setGaragePose?(pose: GaragePose | null): void;
  /** Sun (bright) / moon (dim) lighting for Garage Home and the Studio; racing is unaffected. */
  setGarageLighting?(level: GarageLighting): void;
  setCosmeticSkins?(ids: Record<SkinCategory, SkinId>): void;
  setGarageSkinPreview?(ids: Record<SkinCategory, SkinId>, home?: boolean, visible?: boolean): void;
  inspectCosmeticPreview?(): {
    effectsVisible: boolean; voidBeams: boolean; launchPattern: number; launchPreviewActive: boolean;
    thrusterPattern: number; airflowPattern: number; trailPattern: number;
  };
  /** `frame`: renderer frame count on the Home preview, so a sample can tell a new render from the last one. */
  inspectGarageStudio?(): { minX: number; maxX: number; minY: number; maxY: number; inFrame: boolean; frame?: number } | null;
  inspectRenderLoad?(): { drawCalls: number; triangles: number };
  inspectPrograms?(): number;
}
interface GarageDependencies {
  getWorld(): GarageWorld | null | undefined;
  canOpen(): boolean;
  clearControls(): void;
  cue?(name: string): void;
  getEquippedPaint(): string;
  setEquippedPaint(id: string): void;
  getStars(): number;
  /** Entitlement from the build-selected `@progression-access` module (main.js), so unlocked dev servers see every paint. */
  availablePaints(stars: number): string[];
  startSimulation: typeof import('./frame-pacing.ts').startRace;
  syncProgress(): Promise<unknown>;
  subscribeAccount(listener: (uid: string | null) => void): void;
}

export function garagePresentation(
  id: string, equipped: string, _stars: number, paints: PaintCatalog, available: string[],
) {
  const owned = available.includes(id);
  const state: GarageState = id === equipped ? 'equipped' : owned ? 'owned' : 'locked';
  return { state, owned, canEquip: owned && id !== equipped, need: paints[id]?.stars ?? 0 };
}

// Preserve the existing WebGL canvas, paint entitlement source and race state.
export function setupGarageUI({
  getWorld, canOpen, clearControls, cue, getEquippedPaint, setEquippedPaint, getStars, availablePaints, subscribeAccount, startSimulation, syncProgress,
}: GarageDependencies) {
  const $ = <T extends HTMLElement = HTMLElement>(selector: string): T => document.querySelector<T>(selector)!;
  const garageScreen = $<HTMLDialogElement>('#garage-screen');
  const preview = $('#garage-preview');
  const previewControls = $('#garage-screen .garage-preview-controls');
  // One dock (unique id), borrowed from the home screen while the Garage is open, like #world.
  const dock = $('#showcase-camera-dock');
  const dockParent = dock.parentElement!, dockNext = dock.nextSibling;
  const historyKey = '__skylineGaragePage';
  let leavingGarage = false;
  let previewing = getEquippedPaint();
  let previousPaint: string | null = null;
  const owned = (): string[] => availablePaints(getStars());
  let camera = defaultGarageCamera();
  let section = 'cars';
  const inspectionQueue = createGarageFrameQueue();
  let studioViewGeneration = 0;
  function syncSkins(): void {
    const equipped = currentGarageSkins();
    const inGarage = garageScreen.open;
    const selected = inGarage ? selectedGarageSkins() : equipped;
    getWorld()?.setCosmeticSkins?.(equipped);
    getWorld()?.setGarageSkinPreview?.(
      selected, inGarage && garageStudioView.page === 'home', !inGarage || garageStudioView.effectsVisible,
    );
    for (const category of SKIN_CATEGORIES) {
      preview.setAttribute(`data-skin-preview-${category}`, selected[category]);
      preview.setAttribute(`data-skin-equipped-${category}`, equipped[category]);
    }
    inspectStudioAfterFrame();
  }
  subscribeGarageSkins(equipped => {
    syncSkins();
    if (equipped && garageScreen.open && !garageStudioView.effectsVisible) garageStudioView.effectsReminder++;
  });
  subscribeAccount(accountId => { setGarageSkinAccount(accountId); setWave3DemoAccount(accountId); });
  const MAX_SETTLE_SAMPLES = 20; // frame pairs to wait for steady framing; an orbit view never rests
  type StudioBounds = { minX: number; maxX: number; minY: number; maxY: number; frame?: number };
  // Equal bounds from the same frame prove nothing: the camera has not moved yet because nothing was drawn.
  const steady = (a: StudioBounds, b: StudioBounds): boolean => (b.frame === undefined || b.frame !== a.frame) &&
    Math.abs(a.minX - b.minX) + Math.abs(a.maxX - b.maxX) + Math.abs(a.minY - b.minY) + Math.abs(a.maxY - b.maxY) < .02;
  /** Publishes the car's framing once two samples agree: a slow runner is still easing, loading or resizing at the first. */
  function inspectStudioAfterFrame(previous?: StudioBounds, tries = 0) {
    if (inspectionQueue.pending() || !garageScreen.open) return;
    const started = studioViewGeneration;
    inspectionQueue.schedule(() => {
      if (!garageScreen.open) return;
      if (started !== studioViewGeneration) { inspectStudioAfterFrame(); return; } // the view changed while waiting: sample the new camera
      const bounds = getWorld()?.inspectGarageStudio?.();
      if (bounds && tries < MAX_SETTLE_SAMPLES && !(previous && steady(previous, bounds))) { inspectStudioAfterFrame(bounds, tries + 1); return; }
      if (bounds) {
        preview.dataset.carInFrame = String(bounds.inFrame);
        preview.dataset.carBounds = JSON.stringify({ ...bounds, frame: undefined });
      }
      const load = getWorld()?.inspectRenderLoad?.();
      if (load) {
        preview.dataset.drawCalls = String(load.drawCalls);
        preview.dataset.triangles = String(load.triangles);
      }
      const cosmetics = getWorld()?.inspectCosmeticPreview?.();
      if (cosmetics) {
        preview.dataset.gpuEffectsVisible = String(cosmetics.effectsVisible);
        preview.dataset.gpuVoidBeams = String(cosmetics.voidBeams);
        preview.dataset.gpuLaunchPattern = String(cosmetics.launchPattern);
        preview.dataset.launchPreviewActive = String(cosmetics.launchPreviewActive);
        preview.dataset.gpuThrusterPattern = String(cosmetics.thrusterPattern);
        preview.dataset.gpuAirflowPattern = String(cosmetics.airflowPattern);
        preview.dataset.gpuTrailPattern = String(cosmetics.trailPattern);
      }
      const programs = getWorld()?.inspectPrograms?.();
      if (programs !== undefined) preview.dataset.shaderPrograms = String(programs);
    });
  }
  // A showcase view change moves the Home camera: the previous view's framing must not stand.
  const dockObserver = new MutationObserver(() => { studioViewGeneration++; delete preview.dataset.carInFrame; inspectStudioAfterFrame(); });

  function showGarage(id: string = previewing): void {
    const stars = getStars();
    carActions.refresh();
    const { state, canEquip, need } = garagePresentation(id, getEquippedPaint(), stars, PAINTS, owned());
    const name = t('paint.' + id);
    updateGarageStudioView({ ownedPaints: owned(), equippedPaint: getEquippedPaint(), car: equippedCar() });
    updateGarageView({
      status: t('garage.status.' + state, { name, stars: need, have: stars }),
      canUndo: previousPaint !== null && owned().includes(previousPaint) && previousPaint !== getEquippedPaint(),
      equipDisabled: !canEquip,
      equipLabel: t('garage.btn.' + (state === 'owned' ? 'equip' : state), { name, stars: need }),
    });
  }
  function previewPaint(id: string): void {
    const paint = Object.hasOwn(PAINTS, id) ? PAINTS[id] : undefined;
    if (!paint) return;
    carActions.clearPreview();
    previewing = id;
    getWorld()?.previewAppearance(paint);
    updateGarageView({ selected: id });
    showGarage();
  }
  function applyCar(resolve: () => ReturnType<typeof equippedCar>): void {
    const before = equippedCar(), after = resolve();
    if (after === before) return;
    previousPaint = null;
    setEquippedPaint(loadCarPaint(after, owned()));
    previewPaint(getEquippedPaint());
    inspectStudioAfterFrame();
  }
  let pendingCarRestore = false;
  function adoptCar(): void {
    pendingCarRestore = !canOpen();
    if (pendingCarRestore) return;
    applyCar(() => reloadCar(undefined, getStars()));
    showGarage();
  }
  const startRace: typeof startSimulation = (race, waitingForScenery) => {
    if (pendingCarRestore) {
      pendingCarRestore = false;
      applyCar(() => reloadCar(undefined, getStars()));
    }
    applyCar(() => validateEquippedCar(getStars()));
    startSimulation(race, waitingForScenery);
  };
  function syncWorldCamera(): void {
    const studio = garageStudioView.page === 'studio';
    getWorld()?.setGarageCamera(studio ? camera : null);
    getWorld()?.setGaragePose?.(studio ? null : { mode: camera.mode, wing: camera.wing });
  }
  function setCamera(next: GarageCamera, angle = ''): void {
    camera = next;
    preview.dataset.garageMode = camera.mode;
    preview.dataset.garageWing = String(camera.wing);
    preview.dataset.cameraZoom = camera.zoom.toFixed(3);
    preview.dataset.cameraYaw = camera.yaw.toFixed(3);
    // Never let QA or assistive evidence claim the previous camera's bounds.
    delete preview.dataset.carInFrame;
    updateGarageStudioView({ angle, autoRotate: camera.autoRotate, mode: camera.mode, wing: camera.wing });
    syncWorldCamera();
    inspectStudioAfterFrame();
  }
  const currentCameraYaw = () => camera.autoRotate ? getWorld()?.getGarageCameraYaw?.() ?? camera.yaw : camera.yaw;
  function rotateCamera(dx: number, dy: number): void {
    setCamera(dragGarageCamera({ ...camera, yaw: currentCameraYaw() }, dx, dy));
  }
  function zoomCamera(multiplier: number): void {
    setCamera(zoomGarageCamera(camera, multiplier), garageStudioView.angle);
  }
  function showPage(page: 'home' | 'studio'): void {
    if (page === 'home') gestures.clear();
    updateGarageStudioView({ page });
    if (page === 'studio') gestures.start();
    delete preview.dataset.carInFrame;
    syncWorldCamera();
    getWorld()?.resize();
    syncSkins();
    followSection();
    inspectStudioAfterFrame();
    queueMicrotask(() => {
      if (garageScreen.open && garageStudioView.page === page) (page === 'studio' ? preview : $('#garage-studio-open')).focus({ preventScroll: true });
    });
  }
  function pushPage(page: 'home' | 'studio'): void {
    history.pushState({ ...(history.state ?? {}), [historyKey]: page }, '');
    showPage(page);
  }
  function leaveGarage(): void {
    if (!garageScreen.open || leavingGarage) return;
    // Walk our same-document entries one at a time; some browsers collapse a multi-entry jump.
    leavingGarage = true;
    continueGarageExit();
  }
  function continueGarageExit(): void {
    const page = history.state?.[historyKey];
    if (page === 'home' || page === 'studio') history.back();
    else { leavingGarage = false; garageScreen.close(); }
  }
  function followSection(): void {
    if (garageStudioView.page !== 'studio') return;
    const next = garageSectionCamera(section, camera);
    if (next) setCamera(next.camera, next.angle);
  }
  // Read the previous selection before Vue updates aria-pressed.
  garageScreen.querySelector('.garage-section-nav')!.addEventListener('click', event => {
    const button = (event.target as Element).closest<HTMLElement>('[data-garage-section]');
    const next = button?.dataset.garageSection;
    if (next) {
      section = next;
      if (button?.getAttribute('aria-pressed') !== 'true') followSection();
    }
  }, { capture: true });

  function equipPaint(id: string): boolean {
    if (!owned().includes(id)) return false;
    previousPaint = getEquippedPaint() === id ? previousPaint : getEquippedPaint();
    setEquippedPaint(id);
    previewPaint(id);
    return true;
  }
  $('#garage-paint-undo').addEventListener('click', () => {
    const restore = previousPaint;
    if (!restore || !owned().includes(restore)) return;
    previousPaint = null;
    setEquippedPaint(restore);
    previewPaint(restore);
    $(`[data-paint="${restore}"]`).focus({ preventScroll: true });
    cue?.('equip-confirmed');
  });
  $('#garage-restore-default').addEventListener('click', () => {
    // Restore is a saved equip action, not a temporary preview; each car's default finish is always owned.
    const standard = defaultPaint(equippedCar());
    const changed = getEquippedPaint() !== standard;
    if (equipPaint(standard) && changed) cue?.('equip-confirmed');
  });
  $('#garage-equip').addEventListener('click', () => {
    // Guard the data boundary, not only the disabled UI: a locked paint is never persisted.
    if (previewing !== getEquippedPaint() && equipPaint(previewing)) cue?.('equip-confirmed');
  });
  $('#garage-screen .paint-options').addEventListener('click', event => {
    const id = (event.target as Element).closest<HTMLElement>('[data-paint]')?.dataset.paint;
    if (id) previewPaint(id);
  });
  const carActions = setupGarageCarActions(garageScreen, {
    getStars, syncProgress,
    preview: id => { getWorld()?.previewAppearance(PAINTS[loadCarPaint(id, owned())]!); inspectStudioAfterFrame(); },
    selected: (changed, wasPreview, playSound) => {
      if (changed) setEquippedPaint(getEquippedPaint()); // carry the equipped finish into the new car
      if (wasPreview) previewPaint(previewing);
      showGarage();
      inspectStudioAfterFrame();
      if (playSound) cue?.(changed ? 'equip-confirmed' : 'ui');
    },
    onTrialExpired: () => { if (garageScreen.open) { applyCar(() => validateEquippedCar(getStars())); showGarage(); } },
  });
  $('#garage-button').addEventListener('click', () => {
    const world = getWorld();
    if (!world || !canOpen() || garageScreen.open) return;
    if (pendingCarRestore) adoptCar();
    applyCar(() => validateEquippedCar(getStars()));
    clearControls();
    garageScreen.showModal();
    window.addEventListener('popstate', onGarageBack);
    dockObserver.observe(dock, { attributes: true, attributeFilter: ['data-view'] });
    cue?.('ui');
    preview.append($('#world'));
    previewControls.append(dock);
    world.resize();
    previewPaint(getEquippedPaint());
    world.setGarageLighting?.(garageStudioView.lighting);
    setCamera(defaultGarageCamera());
    pushPage('home');
  });
  $('#garage-studio-open').addEventListener('click', () => { pushPage('studio'); cue?.('ui'); });
  $('#garage-studio-back').addEventListener('click', () => {
    if (history.state?.[historyKey] === 'studio') history.back();
    else showPage('home');
  });
  $('#garage-close').addEventListener('click', leaveGarage);
  garageScreen.addEventListener('cancel', event => { event.preventDefault(); leaveGarage(); });
  function onGarageBack(): void {
    if (!garageScreen.open) return;
    if (leavingGarage) { continueGarageExit(); return; }
    const page = history.state?.[historyKey];
    if (page === 'home' || page === 'studio') {
      // A nested reward dialog owns its own history entry inside the same Garage page.
      if (page !== garageStudioView.page) showPage(page);
    } else garageScreen.close();
  }
  garageScreen.addEventListener('close', () => {
    if (garageScreen.open) return; // Ignore close tasks queued before a new Garage visit.
    window.removeEventListener('popstate', onGarageBack);
    leavingGarage = false;
    gestures.clear();
    inspectionQueue.cancel();
    dockObserver.disconnect();
    studioViewGeneration++;
    section = 'cars';
    $('#app').prepend($('#world'));
    dockParent.insertBefore(dock, dockNext);
    getWorld()?.setGarageCamera(null);
    getWorld()?.setGaragePose?.(null);
    getWorld()?.resize();
    cancelGarageSkinPreview();
    previousPaint = null;
    previewPaint(getEquippedPaint());
    updateGarageStudioView({ page: 'home', effectsReminder: 0 });
    syncSkins(); // The locked build has no preview session to publish a reset.
    clearControls();
    $('#garage-button').focus({ preventScroll: true });
  });
  garageScreen.addEventListener('keydown', event => event.stopPropagation());
  for (const [id, delta] of [['#garage-angle-prev', -1], ['#garage-angle-next', 1]] as const) $(id).addEventListener('click', () => {
    const angle = stepGarageAngle(garageStudioView.angle, delta);
    setCamera({ ...garagePreset(angle), zoom: camera.zoom, mode: camera.mode, wing: camera.wing }, angle);
  });
  $('#garage-pose-action').addEventListener('click', () => setCamera(
    setGarageMode(camera, camera.mode === 'flight' ? 'ground' : 'flight'), garageStudioView.angle,
  ));
  $('#garage-wing').addEventListener('click', () => setCamera(toggleGarageWing(camera), garageStudioView.angle));
  $('#garage-lighting').addEventListener('click', () => {
    const lighting: GarageLighting = garageStudioView.lighting === 'bright' ? 'dim' : 'bright';
    updateGarageStudioView({ lighting });
    getWorld()?.setGarageLighting?.(lighting);
  });
  $('#garage-effects-toggle').addEventListener('click', () => {
    updateGarageStudioView({ effectsVisible: !garageStudioView.effectsVisible, effectsReminder: 0 });
    syncSkins();
    cue?.('ui');
  });
  $('#garage-rotate-left').addEventListener('click', () => rotateCamera(-40, 0));
  $('#garage-rotate-right').addEventListener('click', () => rotateCamera(40, 0));
  $('#garage-zoom-in').addEventListener('click', () => zoomCamera(.85));
  $('#garage-zoom-out').addEventListener('click', () => zoomCamera(1.15));
  $('#garage-reset').addEventListener('click', () => setCamera(
    { ...garagePreset('cinematic'), mode: camera.mode, wing: camera.wing }, 'cinematic',
  ));
  $('#garage-auto-rotate').addEventListener('click', () => setCamera(toggleGarageOrbit({ ...camera, yaw: currentCameraYaw() })));
  const gestures = setupGarageStudioGestures({
    preview, isOpen: () => garageScreen.open, isStudio: () => garageStudioView.page === 'studio',
    camera: () => camera, setCamera, rotate: rotateCamera, zoom: zoomCamera, clearControls,
  });
  showGarage();
  const acquisitionGarage: AcquisitionActionFor = item => {
    const { id } = item;
    if (item.kind === 'car' && isCar(id)) {
      return { kind: 'drive', apply: () => carActions.equip(id, false), isApplied: () => equippedCar() === id };
    }
    if (item.kind === 'paint' && Object.hasOwn(PAINTS, id)) {
      return { kind: 'paint', apply: () => equipPaint(id), isApplied: () => getEquippedPaint() === id };
    }
  };
  return { showGarage, adoptCar, syncSkins, previewPaint, startRace, acquisitionGarage };
}
