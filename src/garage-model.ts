import { garageRoofModel, hardtopAirflow, hardtopMotion, raceRoofAvailable } from './solar-hardtop.ts';
import { createWheelRimRenderer } from '#wheel-rim-renderer';
import { addPlayerCarTrim } from './player-car-appearance.ts';
// Player car GLBs dress the equipped car across the showroom and races. The pipeline probe is Garage-only.
import type { Camera, Material, Mesh, MeshStandardMaterial, Object3D, Scene, Texture, WebGLRenderer } from 'three';
import type { ModelCache, ModelHandle } from './asset-model-loader.ts';
import type { AirflowMotion } from './airflow-geometry.ts';
import type { ModelQuality } from './model-manifest.ts';
import { bindGarageRig, type GarageRig } from './garage-model-rig.ts';
import { applyCarReflections } from './car-reflections.ts';
import { CARS, equippedCarModel, garagePreviewModel } from './car-catalog.ts';
import { REAR_PORTS, pivotOf } from './rear-ports.ts';
import { fitToRoadsterSize } from './car-display-size.ts';
import { createGarageCarShimmer } from './garage-car-shimmer.ts';

const EQUIPPED_MODELS = new Set(Object.values(CARS).map(car => car.model));
const HIDDEN_LAYER = 31; // no camera enables it; the frame loop rewrites `visible` on car parts, never `layers`

/** Player-car GLBs also dress the Home showcase and race car; the probe stays Garage-only. */
export const dressesRaceCar = (id: string): boolean => EQUIPPED_MODELS.has(id);

/** The softened map the host's procedural car reflects (car-reflections.ts), if one was applied to it. */
function carMapOf(car: Object3D): Texture | null {
  let map: Texture | null = null;
  car.traverse(object => {
    for (const material of ([] as (Material | undefined)[]).concat((object as Mesh).material)) map ??= (material as MeshStandardMaterial | undefined)?.envMap ?? null;
  });
  return map;
}

export function garageModelId(search: string): string | null {
  return new URLSearchParams(search).get('model') === 'probe' ? 'pipeline-probe' : null;
}

/** A car to dress: `keep` (aero VFX riding on the car) stays drawn, `scene` supplies lights for compiling. */
export interface GarageModelHost {
  name: 'home' | 'studio' | 'showcase'; car: Object3D; keep: Object3D; scene: Scene;
  fitAirflow?(model?: Object3D, motion?: AirflowMotion): void;
  /** A moving body part (the Solar hardtop) settled at an end or is on its way: show the streams fitted to that. */
  showAirflow?(shape: 0 | 1 | 'sweep'): void;
}
/** garage: every car shown since the Garage opened stays dressed. drive: only the car on screen. race: drive, but
 *  never attach or compile a new instance (after GO), so a race shows the GLB only if it was dressed before. */
export type DressMode = 'garage' | 'drive' | 'race';

export interface GarageModelDeps {
  id: string;
  cache: Pick<ModelCache, 'load'>;
  /** Builds the instance's shader programs before it is first drawn (renderer.compileAsync). */
  compile(object: Object3D, scene: Scene): Promise<unknown>;
  /** QA state target, e.g. the canvas dataset: garageModel, garageModelInstances, garageModelWarmups. */
  dataset: Record<string, string | undefined>;
  rims?: Pick<ReturnType<typeof createWheelRimRenderer>, 'frame' | 'clear' | 'prepare'>;
  beforeDress?(host: GarageModelHost): void;
}

interface Dressing { roof?: ReturnType<typeof hardtopMotion>; instance: Object3D; rig: GarageRig; masks: Map<Object3D, number> }

export function createGarageModel({ id, cache, compile, dataset, rims, beforeDress }: GarageModelDeps) {
  let open = false, quality: ModelQuality | null = null, handle: ModelHandle | null = null;
  let controller: AbortController | null = null, warmups = 0, status = 'off', held = false, rimsHeld = false;
  const dressed = new Map<GarageModelHost, Dressing>();
  const pending = new Map<GarageModelHost, ModelHandle>();
  const failed = new WeakMap<GarageModelHost, ModelHandle>();
  const wanted = new Set<GarageModelHost>(); // every host shown since the Garage opened

  function report(): void {
    dataset.garageModel = status;
    dataset.garageModelInstances = JSON.stringify(Object.fromEntries([...dressed].map(([host, d]) => [host.name, d.instance.uuid])));
    dataset.garageModelWarmups = String(warmups);
  }

  /** Rear-port VFX (aero-vfx.js `Rear ports`) sit on the GLB's nozzles when it authors them off the contract ports. */
  function moveRearPorts(host: GarageModelHost, instance?: Object3D): void {
    const rear = host.keep.getObjectByName('Rear ports');
    if (!rear) return;
    rear.position.set(0, 0, 0);
    const node = instance?.getObjectByName('nozzle_rear_01');
    if (!node) return;
    rear.position.fromArray(pivotOf(node, instance!)); // unrotated, unscaled pivots
    rear.position.multiply(instance!.scale); // the instance's display scale (car-display-size.ts) carries the nozzles outward
    const [x, y, z] = REAR_PORTS[0]!.position as [number, number, number];
    rear.position.x -= x; rear.position.y -= y; rear.position.z -= z;
  }

  function undress(host: GarageModelHost): void {
    const dressing = dressed.get(host);
    if (!dressing) return;
    rims?.clear(host);
    moveRearPorts(host);
    delete host.car.userData.displayScale;
    host.fitAirflow?.();
    dressing.instance.removeFromParent();
    dressing.rig.dispose();
    for (const [object, mask] of dressing.masks) object.layers.mask = mask;
    dressed.delete(host);
  }

  async function dress(host: GarageModelHost, from: ModelHandle): Promise<void> {
    pending.set(host, from);
    const instance = from.instance();
    instance.userData.garageModel = id;
    if (dressesRaceCar(id)) fitToRoadsterSize(instance); // use only the authored shell, not the decorative ribbons
    addPlayerCarTrim(instance, id);
    const carMap = carMapOf(host.car); // without it the GLB mirrors the full scene HDRI: washed white in Coast rain
    const outdoor = host.name === 'home'; // the same car drives the Home showcase and every race
    const rig = bindGarageRig(host.car, instance, outdoor && !!carMap); // clone before adjusting the finish; pose only after compiling
    if (carMap) applyCarReflections(instance, carMap, outdoor ? 'outdoor' : 'studio');
    try {
      await compile(instance, host.scene);
    } catch {
      rig.dispose();
      if (handle === from && wanted.has(host) && !held) {
        failed.set(host, from);
        undress(host);
        status = 'fallback:compile';
        report();
      }
      return;
    } finally {
      if (pending.get(host) === from) pending.delete(host);
    }
    warmups++;
    if (handle !== from || !open || held || !wanted.has(host)) { rig.dispose(); return; } // closed, swapped, released or GO while compiling
    beforeDress?.(host);
    const old = dressed.get(host);
    const masks = old?.masks ?? new Map<Object3D, number>();
    if (old) rims?.clear(host);
    old?.instance.removeFromParent();
    old?.rig.dispose();
    if (!masks.size) {
      for (const part of host.car.children) {
        if (part === host.keep || (part === host.car.userData.jets && !instance.getObjectByName('lift_fans'))) continue; // aero VFX (and procedural fans, unless authored) stay drawn
        part.traverse(object => { if (!rig.riders.includes(object)) { masks.set(object, object.layers.mask); object.layers.set(HIDDEN_LAYER); } }); // riders move to the GLB body (rig)
      }
    }
    // Measure the authored neutral pose before binding the current wheel/wing animation, plus the hardtop's poses.
    host.fitAirflow?.(instance, id === 'solar-vortex-gt' ? hardtopAirflow(instance) : undefined);
    rig.update();
    moveRearPorts(host, instance);
    host.car.userData.displayScale = instance.scale; // effects.js: lift jets stay on the scaled authored thrusters
    host.car.add(instance);
    dressed.set(host, { instance, rig, masks, roof: id === 'solar-vortex-gt' ? hardtopMotion(instance, host.showAirflow) : undefined });
    report();
  }

  async function request(next: ModelQuality): Promise<void> {
    controller?.abort();
    const own = controller = new AbortController();
    try {
      const result = await cache.load(id, { quality: next, signal: own.signal });
      if (own !== controller) { if (result.kind === 'model') result.release(); return; }
      if (result.kind === 'fallback') {
        console.warn(`[model-probe] ${id} → ${result.fallback} (${result.reason})`);
        fallback(result.reason);
        return;
      }
      const old = handle;
      handle = result;
      status = 'model';
      if (held) for (const host of [...dressed.keys()]) undress(host); // mid-race: procedural until the race stops
      else await Promise.all([...wanted].map(host => dress(host, result))); // a later dress replaces an earlier one
      old?.release(); // only after no host shows an old instance
      if (open && handle === result) report();
    } catch (error) {
      if (own === controller && !own.signal.aborted) {
        console.warn(`[model-probe] ${id} → procedural (${error})`);
        fallback('load');
      }
    } finally {
      if (own === controller) controller = null;
    }
  }

  function fallback(reason: string): void {
    for (const host of dressed.keys()) undress(host);
    handle?.release();
    handle = null;
    status = `fallback:${reason}`;
    report();
  }

  function release(host: GarageModelHost): void {
    if (!wanted.delete(host) && !dressed.has(host)) return;
    undress(host);
    report();
  }

  function close(): void {
    open = false;
    quality = null;
    controller?.abort();
    controller = null;
    for (const host of [...dressed.keys()]) undress(host);
    wanted.clear();
    handle?.release();
    handle = null;
    status = 'off';
    report();
  }

  return {
    /** Per frame: cheap when nothing changed. `host` is the car currently shown (Home or Studio), or null. */
    sync(nextOpen: boolean, nextQuality: ModelQuality, host: GarageModelHost | null, mode: DressMode = 'garage', holdRims = mode === 'race', time = 0, animate = false): boolean {
      if (!nextOpen) { if (open || status !== 'off') close(); return false; }
      if (!open) { open = true; status = 'loading'; report(); }
      held = mode === 'race';
      rimsHeld = holdRims;
      if (nextQuality !== quality && !held) { quality = nextQuality; void request(nextQuality); } // a tier change waits for the race to stop
      if (host && mode !== 'garage' && wanted.size > (wanted.has(host) ? 1 : 0)) for (const other of wanted) if (other !== host) release(other);
      if (host && !wanted.has(host)) {
        wanted.add(host);
        if (!holdRims && mode !== 'garage' && host.name === 'home')
          rims?.prepare(host, id, () => open && !rimsHeld && wanted.has(host));
      }
      if (!host) return false;
      if (handle && !held && !controller && !dressed.has(host) && pending.get(host) !== handle && failed.get(host) !== handle) void dress(host, handle);
      // shortcut: world.js calls sync before posing the car, so the GLB trails the pose by one frame; add a post-pose hook if it shows.
      const dressing = dressed.get(host);
      dressing?.rig.update();
      dressing?.roof?.(time, animate);
      if (dressing) rims?.frame(host, dressing.instance, id, mode === 'garage', holdRims);
      return !held && (controller !== null || (handle !== null && pending.get(host) === handle));
    },
    /** After webglcontextrestored: rebuild the programs of every shown instance; nothing is re-fetched. */
    warmAgain(): Promise<unknown> {
      return Promise.all([...dressed].map(async ([host, { instance }]) => { await compile(instance, host.scene); warmups++; report(); }));
    },
    instanceKey: (host: GarageModelHost): string | undefined => dressed.get(host)?.instance.uuid,
    hasRoof: (host: GarageModelHost): boolean => !!dressed.get(host)?.roof,
    release,
    dispose: close,
  };
}

interface Ktx2Like { dispose?(): void; setTranscoderPath(path: string): Ktx2Like; detectSupport(renderer: never): Ktx2Like }
type Ktx2Class = new () => Ktx2Like;
const importKtx2 = async (): Promise<Ktx2Class> => (await import('three/examples/jsm/loaders/KTX2Loader.js')).KTX2Loader as unknown as Ktx2Class;

const ktx2Providers = new WeakMap<object, () => Promise<Ktx2Like>>();

/** Share the worker pool across the car, scenery and pickups on the same renderer. */
export function createKtx2Provider(renderer: object, baseUrl: string, load: () => Promise<Ktx2Class> = importKtx2) {
  const existing = ktx2Providers.get(renderer);
  if (existing) return existing;
  let loader: Promise<Ktx2Like> | undefined;
  const provide = () => (loader ??= load()
    .then(Ktx2 => new Ktx2().setTranscoderPath(`${baseUrl}basis/`).detectSupport(renderer as never))
    .catch(error => { loader = undefined; throw error; }));
  ktx2Providers.set(renderer, provide);
  return provide;
}

/** World wiring. Load the equipped car on demand. The explicit pipeline probe can take the Roadster's place in Garage QA. */
export function createWorldGarageModel(canvas: HTMLCanvasElement, renderer: Pick<WebGLRenderer, 'compileAsync'>, camera: Camera,
  search = location.search, baseUrl = import.meta.env.BASE_URL, carModel: () => string | null = equippedCarModel,
  proceduralRoadster = !!import.meta.env?.DEV && import.meta.env.VITE_PROCEDURAL_ROADSTER === '1',
  injectedCache?: Pick<ModelCache, 'load'>) {
  const probe = garageModelId(search);
  const compile: GarageModelDeps['compile'] = (object, scene) => renderer.compileAsync(object, camera, scene);
  const rims = createWheelRimRenderer(baseUrl, compile, canvas.dataset);
  const shimmer = createGarageCarShimmer();
  const loadKtx2 = createKtx2Provider(renderer, baseUrl);
  let cache: Promise<ModelCache> | undefined;
  let id: string | null = null, model: ReturnType<typeof createGarageModel> | null = null;
  const modelCache: Pick<ModelCache, 'load'> = injectedCache ?? {
    async load(key, options) {
      cache ??= import('./asset-model-loader.ts').then(({ createModelCache }) =>
        createModelCache({ baseUrl, loadKtx2, retainReleasedModels: dressesRaceCar }));
      return (await cache).load(key, options);
    },
  };
  function use(next: string | null): void {
    shimmer.release();
    rims.prime(next);
    model?.dispose(); // the cars are procedural again before another model dresses them
    id = next;
    model = next === null ? null : createGarageModel({
      id: next, dataset: canvas.dataset,
      cache: modelCache, compile, rims, beforeDress: shimmer.release,
    });
  }
  // Show the selected car's artwork until the active host can draw its actual GLB.
  // Never let the renderer's generic procedural shell stand in for another car in the Garage.
  function showArrival(state?: 'loading' | 'unavailable'): void {
    if (canvas.dataset.garageCarArrival === state) return;
    if (state) canvas.dataset.garageCarArrival = state;
    else delete canvas.dataset.garageCarArrival;
  }
  let lastOpeningStudio: GarageModelHost | null = null;
  const restored = (): void => { rims.endOpening(lastOpeningStudio ?? undefined); void model?.warmAgain(); };
  canvas.addEventListener('webglcontextrestored', restored);
  return {
    /** Per frame, before posing: dresses the car on screen. `studio` only while the Preview Studio camera is on;
     *  `showcase` only while the Coming Soon stage renders the Home preview; `home` is the Home/race player car. */
    frame(quality: ModelQuality, phase: string, garageOpen: boolean, studio: GarageModelHost | null, showcase: GarageModelHost | null, home: GarageModelHost, startingRace = false, opening = false, presentation?: { time: number; animate: boolean; reducedMotion?: boolean }): boolean {
      const inGarage = garageOpen && phase === 'ready';
      const openingStudio = opening ? studio : null;
      if (openingStudio) rims.prepareOpening(openingStudio);
      else if (lastOpeningStudio) rims.endOpening(lastOpeningStudio);
      lastOpeningStudio = openingStudio;
      const held = phase === 'racing' && !startingRace;
      const equipped = (inGarage && !opening ? garagePreviewModel() : undefined) ?? carModel();
      const wanted = equipped === CARS.roadster.model ? (proceduralRoadster ? null : phase === 'ready' && probe ? probe : equipped) : equipped;
      if (wanted !== id && !held) use(wanted); // never rebuild after a race frame has started
      if (!model || id === null) {
        garageRoofModel.value = null;
        raceRoofAvailable.value = false;
        shimmer.release();
        showArrival();
        return false;
      }
      const everywhere = dressesRaceCar(id);
      // Get the road player dressed while the real Studio shot runs. A Coming Soon Home
      // keeps its fitted original host until the film returns; no temporary procedural swap.
      if (opening && studio && showcase && everywhere) model.sync(true, quality, home, 'garage');
      const shown = (inGarage ? studio : null) ?? (phase === 'ready' ? showcase : null) ?? (inGarage || everywhere ? home : null);
      const inDrivingView = !inGarage && !opening && shown === home;
      const pending = model.sync(inGarage || everywhere, quality, shown, inGarage || opening ? 'garage' : held ? 'race' : 'drive',
        held || phase === 'paused' || phase === 'finished', presentation?.time, (inGarage || inDrivingView || phase !== 'ready') && presentation?.reducedMotion === false);
      const roofModel = !opening && shown && model.hasRoof(shown) ? id : null;
      garageRoofModel.value = inGarage ? roofModel : null;
      raceRoofAvailable.value = roofModel !== null && inDrivingView &&
        (phase === 'ready' || phase === 'countdown' || phase === 'racing' || phase === 'paused');
      const placeholder = inGarage && !opening && shown && !model.instanceKey(shown);
      const failed = !!canvas.dataset.garageModel?.startsWith('fallback:') && !pending;
      if (placeholder && shown) {
        shimmer.show(shown, id, presentation?.time ?? 0, !failed && presentation?.animate === true);
        showArrival(failed ? 'unavailable' : 'loading');
      } else {
        shimmer.release();
        showArrival();
      }
      return pending;
    },
    instanceKey: (host: GarageModelHost): string | undefined => model?.instanceKey(host),
    drawOpeningRims: rims.drawOpening,
    release(host: GarageModelHost): void { shimmer.release(host); model?.release(host); rims.release(host); },
    dispose() {
      garageRoofModel.value = null;
      raceRoofAvailable.value = false;
      showArrival();
      shimmer.dispose();
      canvas.removeEventListener('webglcontextrestored', restored);
      model?.dispose();
      rims.dispose();
      if (cache) void cache.then(loaded => loaded.dispose());
    },
  };
}
