import { Group, Mesh, MeshStandardMaterial, type BufferGeometry, type Object3D, type Scene } from 'three';
import { wave3DemoExperience } from '#wave3-demo-race';
import type { GarageModelHost } from './garage-model.ts';
import { RIM_MODEL_DIR, wheelRim, type WheelRimId } from './wheel-rim-catalog.ts';
import { previewedWheelRim } from './wheel-rim-preference.ts';
import { createRimFitter, RIM_CARS_BY_MODEL } from './wheel-rim-fit.ts';

type RimMesh = Mesh<BufferGeometry, MeshStandardMaterial>;
type Work = { instance: Object3D; pick: WheelRimId | undefined; clear?: () => void; applied?: WheelRimId };
type Finish = { material: MeshStandardMaterial; ready: Promise<boolean> };
/** Bare metal shows little but its reflection, so a rim takes more of the car's softened map than the paint does. */
export const RIM_REFLECTION = 2.5;
const OPENING_RIMS = ['rim-fork-6', 'rim-arc-3'] as const satisfies readonly WheelRimId[];
type OpeningHost = {
  assets: Map<WheelRimId, { original: RimMesh; satin: Finish }>;
  instance?: Object3D;
  placements: Map<WheelRimId, ReturnType<ReturnType<typeof createRimFitter>['prepare']>>;
};

export function createWheelRimRenderer(baseUrl: string, compile: (object: Object3D, scene: Scene) => Promise<unknown>,
  dataset: Record<string, string | undefined>) {
  const assets = new Map<WheelRimId, Promise<RimMesh | null>>();
  const fitter = createRimFitter();
  const hosts = new Map<GarageModelHost, Work>();
  const finishes = new Map<GarageModelHost, Finish>();
  const openingHosts = new Map<GarageModelHost, OpeningHost>();
  let picks = wave3DemoExperience?.getSnapshot().equippedWheelRims;
  const unsubscribe = wave3DemoExperience?.subscribe(snapshot => { picks = snapshot.equippedWheelRims; });
  let disposed = false;
  let loader: Promise<typeof import('three/addons/loaders/GLTFLoader.js')> | undefined;

  async function download(url: string, retry = true): Promise<ArrayBuffer | null> {
    if (disposed) return null;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch(url, { signal: controller.signal });
      if (response.ok) return await response.arrayBuffer();
      if (response.status < 500) return null; // a missing asset is permanent for this session
    } catch {
      // An interrupted download must not poison this style's shared cache on the first attempt.
    } finally {
      clearTimeout(timer);
    }
    return retry ? download(url, false) : null;
  }

  function load(pick: WheelRimId) {
    const prior = assets.get(pick);
    if (prior) return prior;
    const file = wheelRim(pick)!.file;
    const work = Promise.all([loader ??= import('three/addons/loaders/GLTFLoader.js'),
      download(`${baseUrl}${RIM_MODEL_DIR}${file}.glb`),
    ]).then(async ([{ GLTFLoader }, bytes]) => {
      if (!bytes || disposed) return null;
      const { scene } = await new GLTFLoader().parseAsync(bytes, '');
      const mesh = scene.getObjectByName('rim_finish') as RimMesh | undefined;
      if (!mesh?.isMesh || !(mesh.material instanceof MeshStandardMaterial) || disposed) {
        scene.traverse(node => {
          if (!(node instanceof Mesh)) return;
          node.geometry.dispose();
          for (const material of [node.material].flat()) material.dispose();
        });
        return null;
      }
      return mesh;
    }).catch(() => {
      // Malformed data leaves the factory parts intact. Cache the result to avoid per-frame requests.
      return null;
    });
    assets.set(pick, work);
    return work;
  }
  function clear(host: GarageModelHost): void {
    const entry = hosts.get(host);
    if (!entry) return;
    hosts.delete(host);
    entry.clear?.();
    delete dataset[`wheelRim${host.name[0]!.toUpperCase()}${host.name.slice(1)}`];
  }

  /** Every design uses the same shader and vertex colors. Compile one satin finish per live scene/host. */
  function finish(host: GarageModelHost, original: RimMesh, body?: MeshStandardMaterial): Finish {
    const cached = finishes.get(host);
    if (cached) return cached;
    const material = original.material.clone();
    if (body) {
      // Ghost Phase uses a transparent car material from creation. Match it instead of glowing through the car.
      material.transparent = body.transparent;
      material.opacity = body.opacity;
      material.depthWrite = body.depthWrite;
      material.envMap = body.envMap;
      material.envMapIntensity = body.envMapIntensity * RIM_REFLECTION;
    }
    const warm = new Group().add(new Mesh(original.geometry, material));
    const ready = Promise.resolve().then(() => !disposed && compile(warm, host.scene))
      .then(() => !disposed, () => {
        if (finishes.get(host)?.material === material) {
          finishes.delete(host);
          material.dispose();
        }
        return false;
      });
    const result = { material, ready };
    finishes.set(host, result);
    return result;
  }

  function frame(host: GarageModelHost, instance: Object3D, model: string, inGarage: boolean, held: boolean): void {
    if (!wave3DemoExperience) return;
    const car = RIM_CARS_BY_MODEL.get(model);
    if (!car) return;
    const key = host.name === 'home' ? 'wheelRimHome' : host.name === 'studio' ? 'wheelRimStudio' : 'wheelRimShowcase';
    const chosen = (inGarage ? previewedWheelRim(car) : undefined) ?? picks?.[car];
    const pick = chosen === 'factory' ? undefined : chosen;
    const existing = hosts.get(host);
    const body = (host.car.userData.body as RimMesh | undefined)?.material;
    const satin = finishes.get(host);
    if (satin && body && satin.material.opacity !== body.opacity) satin.material.opacity = body.opacity;
    if (held) {
      if (existing && !existing.applied && existing.pick) {
        clear(host); // do not introduce a new mesh or compile a new shader after GO
        dataset[key] = 'factory';
      }
      return;
    }
    if (existing?.instance === instance && existing.pick === pick) return;
    clear(host);
    dataset[key] = 'factory';
    const entry: Work = { instance, pick };
    hosts.set(host, entry);
    if (!pick) return;
    void load(pick).then(async original => {
      if (!original || hosts.get(host) !== entry) return;
      const satin = finish(host, original, body);
      if (!await satin.ready || hosts.get(host) !== entry) return;
      entry.clear = fitter.mount(instance, car, new Mesh(original.geometry, satin.material)) ?? undefined;
      if (entry.clear) {
        // Each design has its own finish. These are uniforms, not new shader variants
        // or new materials; all four wheels keep sharing the already-warmed host clone.
        satin.material.roughness = original.material.roughness;
        satin.material.metalness = original.material.metalness;
        entry.applied = pick;
        dataset[key] = pick;
      }
    });
  }

  function prepareOpening(host: GarageModelHost): void {
    if (!wave3DemoExperience || disposed || openingHosts.has(host)) return;
    const shot: OpeningHost = { assets: new Map(), placements: new Map() };
    openingHosts.set(host, shot);
    for (const pick of OPENING_RIMS) void load(pick).then(async original => {
      if (!original || openingHosts.get(host) !== shot) return;
      const satin = finish(host, original, (host.car.userData.body as RimMesh | undefined)?.material);
      if (await satin.ready && openingHosts.get(host) === shot) shot.assets.set(pick, { original, satin });
    });
  }

  function drawOpening<T>(host: GarageModelHost, look: number, submit: () => T): T {
    const pick = OPENING_RIMS[look - 1], shot = openingHosts.get(host);
    const asset = pick && shot?.assets.get(pick);
    if (!pick || !shot || !asset) return submit();
    const instance = host.car.children.find(part => part.userData.garageModel);
    const car = instance && RIM_CARS_BY_MODEL.get(instance.userData.garageModel);
    if (!instance || !car) return submit();
    if (shot.instance !== instance) { shot.instance = instance; shot.placements.clear(); }
    const { original, satin } = asset;
    if (!shot.placements.has(pick)) shot.placements.set(pick,
      fitter.prepare(instance, car, new Mesh(original.geometry, satin.material), 'opening_wheel_rim'));
    const placement = shot.placements.get(pick);
    if (!placement) return submit();
    const { roughness, metalness } = satin.material;
    satin.material.roughness = original.material.roughness;
    satin.material.metalness = original.material.metalness;
    placement.show();
    try { return submit(); } finally {
      placement.hide();
      satin.material.roughness = roughness;
      satin.material.metalness = metalness;
    }
  }

  return {
    frame, clear, prepareOpening, drawOpening,
    endOpening(host?: GarageModelHost) { if (host) openingHosts.delete(host); },
    prepare(host: GarageModelHost, model: string, canWarm: () => boolean) {
      const car = RIM_CARS_BY_MODEL.get(model);
      const pick = car ? picks?.[car] : undefined;
      if (!car || !pick || finishes.has(host)) return;
      // Start the saved rim's existing warmup in parallel with the body. Neither
      // this optional asset nor its shader is part of the race readiness promise.
      void load(pick).then(original => {
        if (!original || disposed || picks?.[car] !== pick || !canWarm()) return;
        finish(host, original, (host.car.userData.body as RimMesh | undefined)?.material);
      });
    },
    release(host: GarageModelHost) {
      openingHosts.delete(host);
      clear(host);
      finishes.get(host)?.material.dispose();
      finishes.delete(host);
    },
    prime(model: string | null) {
      const car = model && RIM_CARS_BY_MODEL.get(model);
      const pick = car ? picks?.[car] : undefined;
      if (pick) void load(pick);
    },
    dispose() {
      disposed = true;
      openingHosts.clear();
      unsubscribe?.();
      for (const host of hosts.keys()) clear(host);
      fitter.dispose();
      for (const { material } of finishes.values()) material.dispose();
      finishes.clear();
      for (const work of assets.values()) void work.then(mesh => { mesh?.geometry.dispose(); mesh?.material.dispose(); });
      assets.clear();
    },
  };
}
