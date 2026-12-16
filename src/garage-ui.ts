import { createGarageDoorControl, syncGarageDoorView } from './garage-door-control.ts';
import { garagePresentation } from './garage-presentation.ts';
export { garagePresentation } from './garage-presentation.ts';
import { PAINTS, type PaintPreset } from './appearance.ts';
import { defaultPaint, equippedCar, loadCarPaint, reloadCar, validateEquippedCar, type CarId } from './car-catalog.ts';
import { setWave3DemoAccount } from '#wave3-demo-race';
import { SKIN_CATEGORIES } from './garage-skin-catalog.ts';
import { currentGarageSkins, selectedGarageSkins, cancelGarageSkinPreview, subscribeGarageSkins, setGarageSkinAccount } from '#garage-skin-runtime';
import type { SkinCategory, SkinId } from './garage-skin-catalog.ts';
import type { GaragePose } from './track-preview.ts';
import { garageSectionView, garageCars, garageStudioView, updateGarageStudioView, updateGarageView } from './garage-view-state.ts';
import { followGarageEffect } from './garage-effect-camera.ts';
import { defaultGarageCamera, dragGarageCamera, garagePreset, stepGarageAngle, toggleGarageOrbit, zoomGarageCamera, setGarageMode, toggleGarageWing, garageSectionCamera } from './garage-camera.ts';
import { setupGarageStudioGestures } from './garage-studio-gestures.ts';
import { createGaragePreviewInspection, type GarageInspectionWorld } from './garage-preview-inspection.ts';
import type { GarageCamera } from './garage-camera.ts';
import type { GarageLighting } from './garage-stage.ts';
import { t } from './i18n.ts';
import { setupGarageCarActions } from './garage-car-actions.ts';
import { acquisitionGarageActions } from './acquisition-garage-actions.ts';
type Paint = PaintPreset;
interface GarageWorld extends GarageInspectionWorld {
  previewAppearance(paint: Paint): void;
  resize(): void;
  setGarageCamera(camera: GarageCamera | null): void;
  getGarageCameraYaw?(): number | undefined;
  /** Home page only: poses the track-showcase car like the Studio's ground / flight / wing buttons. */
  setGaragePose?(pose: GaragePose | null): void;
  setGarageDoors?(request: { car: CarId; open: boolean } | null): void;
  /** Sun (bright) / moon (dim) lighting for Garage Home and the Studio; racing is unaffected. */
  setGarageLighting?(level: GarageLighting): void;
  setCosmeticSkins?(ids: Record<SkinCategory, SkinId>): void;
  setGarageSkinPreview?(ids: Record<SkinCategory, SkinId>, home?: boolean, visible?: boolean): void;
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
// Preserve the existing WebGL canvas, paint entitlement source and race state.
export function setupGarageUI({
  getWorld, canOpen, clearControls, cue, getEquippedPaint, setEquippedPaint, getStars, availablePaints, subscribeAccount, startSimulation, syncProgress,
}: GarageDependencies) {
  const $ = <T extends HTMLElement = HTMLElement>(selector: string): T => document.querySelector<T>(selector)!;
  const garageScreen = $<HTMLDialogElement>('#garage-screen');
  const preview = $('#garage-preview');
  const previewControls = $('#garage-screen .garage-preview-controls');
  const dock = $('#showcase-camera-dock');
  const dockParent = dock.parentElement!, dockNext = dock.nextSibling;
  const studioViewport = matchMedia('(min-width: 320px) and (min-height: 350px) and (forced-colors: none)');
  const showroomButton = $<HTMLButtonElement>('#garage-showroom-switch');
  let showroomPreference: boolean | null = null; // affects only this Garage visit
  const eligibleShowroom = () => studioViewport.matches && !document.body.hasAttribute('data-fold-axis');
  const defaultShowroom = () => dock.dataset.view === 'drive';
  const historyKey = '__skylineGaragePage';
  let leavingGarage = false;
  let previewing = getEquippedPaint();
  let previousPaint: string | null = null;
  const owned = (): string[] => availablePaints(getStars());
  let camera = defaultGarageCamera();
  const doorControl = createGarageDoorControl();
  const previewInspection = createGaragePreviewInspection(garageScreen, preview, getWorld);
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
    previewInspection.inspect();
  }
  subscribeGarageSkins(equipped => {
    syncSkins();
    if (equipped && garageScreen.open && !garageStudioView.effectsVisible) garageStudioView.effectsReminder++;
  });
  subscribeAccount(accountId => { setGarageSkinAccount(accountId); setWave3DemoAccount(accountId); });
  function invalidatePreviewInspection() {
    if (!garageScreen.open) return;
    previewInspection.invalidate();
    delete preview.dataset.carInFrame;
    delete preview.dataset.carBounds;
    previewInspection.inspect();
  }
  // A narrow resize can leave the same Studio layout, camera mode and GLB.
  // Observe its CSS box (not the adaptive drawing buffer) and sample the new rendered fit.
  const previewResizeObserver = new ResizeObserver(invalidatePreviewInspection);
  const dockObserver = new MutationObserver(records => {
    if (!garageScreen.open) return;
    if (records.some(record => record.target === dock)) { refreshGaragePresentation(); return; }
    invalidatePreviewInspection();
  });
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
    showGarage(); if (garageScreen.open) syncWorldCamera();
  }
  function applyCar(resolve: () => ReturnType<typeof equippedCar>): void {
    const before = equippedCar(), after = resolve();
    if (after === before) return;
    previousPaint = null;
    setEquippedPaint(loadCarPaint(after, owned()));
    previewPaint(getEquippedPaint());
    previewInspection.inspect();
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
  function syncGarageDoors(): void {
    const car = garageCars.previewCar ?? garageStudioView.car;
    const request = syncGarageDoorView(doorControl, car, garageScreen.open && camera.mode === 'ground', preview);
    getWorld()?.setGarageDoors?.(request);
  }
  function syncWorldCamera(): void {
    const studio = garageStudioView.page === 'studio';
    const car = garageCars.previewCar ?? garageStudioView.car;
    const showroom = !studio && eligibleShowroom() && (showroomPreference ?? defaultShowroom());
    showroomButton.hidden = studio || !eligibleShowroom();
    showroomButton.setAttribute('aria-pressed', String(showroom));
    if (showroom) garageScreen.dataset.showroom = 'true';
    else delete garageScreen.dataset.showroom;
    getWorld()?.setGarageCamera(studio ? { ...camera, car } : showroom ? {
      ...camera, car, yaw: -Math.PI * .74, pitch: .22, zoom: .82, autoRotate: false, showroom: true,
    } : null);
    getWorld()?.setGaragePose?.(studio || showroom ? null : { mode: camera.mode, wing: camera.wing });
    syncGarageDoors();
  }
  function refreshGaragePresentation(): void {
    if (!garageScreen.open) return;
    previewInspection.invalidate();
    delete preview.dataset.carInFrame;
    delete preview.dataset.carBounds;
    syncWorldCamera();
    syncSkins();
  }
  showroomButton.addEventListener('click', () => {
    if (garageStudioView.page !== 'home' || !eligibleShowroom()) return;
    showroomPreference = garageScreen.dataset.showroom !== 'true';
    refreshGaragePresentation();
  });
  dock.addEventListener('click', event => {
    if (!garageScreen.open || garageStudioView.page !== 'home' ||
        !(event.target instanceof Element) || !event.target.closest('#showcase-camera-prev, #showcase-camera-next')) return;
    showroomPreference = false; // explicit camera wins
    refreshGaragePresentation();
  });
  function setCamera(next: GarageCamera, angle = ''): void {
    camera = next;
    preview.dataset.garageMode = camera.mode;
    preview.dataset.garageWing = String(camera.wing);
    preview.dataset.cameraZoom = camera.zoom.toFixed(3);
    preview.dataset.cameraYaw = camera.yaw.toFixed(3);
    delete preview.dataset.carInFrame;
    delete preview.dataset.carBounds;
    updateGarageStudioView({ angle, autoRotate: camera.autoRotate, mode: camera.mode, wing: camera.wing });
    syncWorldCamera();
    previewInspection.inspect();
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
    delete preview.dataset.carBounds;
    syncWorldCamera();
    getWorld()?.resize();
    syncSkins();
    followSection();
    previewInspection.inspect();
    queueMicrotask(() => {
      if (!garageScreen.open || garageStudioView.page !== page) return;
      const target = page === 'studio' ? preview : $('#garage-studio-open');
      if (target.checkVisibility()) target.focus({ preventScroll: true });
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
    if (!garageScreen.open || garageStudioView.page !== 'studio') return;
    const next = garageSectionCamera(garageSectionView.value, camera);
    if (next) setCamera(next.camera, next.angle);
  }
  followGarageEffect();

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
    preview: id => { getWorld()?.previewAppearance(PAINTS[loadCarPaint(id, owned())]!); syncWorldCamera(); previewInspection.inspect(); },
    selected: (changed, wasPreview, playSound) => {
      if (changed) setEquippedPaint(getEquippedPaint()); // carry the equipped finish into the new car
      if (wasPreview) previewPaint(previewing);
      showGarage(); if (garageScreen.open) syncWorldCamera();
      previewInspection.inspect();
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
    showroomPreference = null;
    garageScreen.showModal();
    studioViewport.addEventListener('change', refreshGaragePresentation);
    window.addEventListener('foldablelayoutchange', refreshGaragePresentation);
    window.addEventListener('popstate', onGarageBack);
    dockObserver.observe(dock, { attributes: true, attributeFilter: ['data-view'] });
    const canvas = $('#world');
    dockObserver.observe(canvas, { attributes: true, attributeFilter: ['data-garage-model-instances', 'data-frame-loading'] });
    cue?.('ui');
    preview.append(canvas);
    previewResizeObserver.observe(preview);
    previewControls.append(dock);
    world.resize();
    previewPaint(getEquippedPaint());
    world.setGarageLighting?.(garageStudioView.lighting);
    setCamera(defaultGarageCamera());
    pushPage('home');
  });
  function enterStudio() {
    if (garageStudioView.page !== 'studio') { pushPage('studio'); cue?.('ui'); }
    else refreshGaragePresentation();
  }
  $('#garage-studio-open').addEventListener('click', enterStudio);
  garageScreen.addEventListener('garage-preview-inspection', enterStudio);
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
    leavingGarage = false;doorControl.reset();
    gestures.clear();
    previewInspection.cancel();
    dockObserver.disconnect();
    previewResizeObserver.disconnect();
    studioViewport.removeEventListener('change', refreshGaragePresentation);
    window.removeEventListener('foldablelayoutchange', refreshGaragePresentation);
    delete garageScreen.dataset.showroom;
    showroomButton.hidden = true;
    previewInspection.invalidate();
    garageSectionView.value = 'cars';
    $('#app').prepend($('#world'));
    dockParent.insertBefore(dock, dockNext);
    getWorld()?.setGarageCamera(null);
    getWorld()?.setGaragePose?.(null);
    syncGarageDoors();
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
  // The Vue door switch is mounted only for an authored car.
  garageScreen.addEventListener('click', event => {
    if (!(event.target instanceof Element) || !event.target.closest('#garage-doors')) return;
    if (!doorControl.toggle()) return;
    syncGarageDoors();
    previewInspection.inspect();
    cue?.('ui');
  });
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
  const acquisitionGarage = acquisitionGarageActions({
    equipCar: id => carActions.equip(id, false), equipPaint, equippedPaint: getEquippedPaint });
  const getGarageView = () => garageScreen.open ? {
    page: garageStudioView.page, section: garageSectionView.value, vehicle: garageCars.previewCar ?? garageStudioView.car,
  } : null;
  return { showGarage, adoptCar, syncSkins, previewPaint, startRace, acquisitionGarage, getGarageView };
}
