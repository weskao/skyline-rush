import { usesTokyoBPool } from './tokyo-b-pavement-pool.ts';
// Task 5 runtime assets for Coast on Medium+: the close-scenery GLB (Poly Haven scans), the boats on the open water
// (coast-boats.ts), the KTX2 asphalt road, the HDRI sky dome (coast-sky.ts) and the water that mirrors it (coast-sea.ts).
// Low and tracks without a look entry never fetch track assets. New materials join the scene only outside 'racing': the world's
// warmupShaders pass must build their programs before GO (performance-review.md). Weather is a uniform, never a swap.
import type { BufferGeometry, Camera, Color, Material, Matrix4, Mesh, Object3D, Scene, Texture, Vector3 } from 'three';
import type { ShoreSink } from './coast-scenery-glb.ts';
import { createCoastSea } from './coast-sea.ts';
import { createCoastSky, waitForSceneTexture } from './coast-sky.ts';
import type { ModelCache } from './asset-model-loader.ts';
import { createLateModelLoader } from './coast-late-model.ts';
import { TIERS, type MaterialFile, type MaterialTier } from './material-manifest.ts';
import { modelUrl } from './model-manifest.ts';
import { TOKYO_YATAI_ID } from './tokyo-yatai-manifest.ts';
import { createTokyoVendorFallback } from './tokyo-yatai-procedural.ts';
import type { VfxQuality } from './vfx-settings.ts';
import { createKtx2Provider } from './garage-model.ts';
import { coastRoadFiles, coastRoadTier, coastWetness, createCoastRoadMaterial, type CoastRoad, type ReflectionUniforms } from './coast-road-material.ts';
import { createWetReflection, wetReflectionStrength } from './wet-reflection.ts';
import { withGreenery } from './coast-greenery.ts';
import { detailedTrackLook, trackLook, type TrackLook } from './track-look.ts';
import type { ClassicRoad } from './classic-road-routes.ts';
import { createNeonScenery, type NeonScenery } from './neon-scenery.ts';
import { createSpiralLook, type SpiralLook, type SpiralParts } from './spiral-look.ts';
import { TOKYO_MODEL_ID } from './model-manifest-tokyo.ts';
import { createTokyoHomesLayer } from './tokyo-homes-layer.ts';
import { TOKYO_HOMES_ID } from './tokyo-homes-manifest.ts';
import { TOKYO_SHOPS_MODEL_ID } from './tokyo-shops-manifest.ts';
import { TOKYO_INFRA_MODEL_ID } from './tokyo-street-infra-manifest.ts';
import { TOKYO_ROADSIDE_ID } from './tokyo-roadside-manifest.ts';
import { loadTokyoRoadDecals, type TokyoRoadDecals } from './tokyo-road-decals.ts';
import { createDayTint, createTokyoDaylight, tokyoSunny, type DaylightTargets } from './world-tour-lighting.ts';

interface Clock { value: number }
interface Scenery {
  attachModel(source: Object3D, shore?: ShoreSink): void; detachModel(): void;
  attachBoats(source: Object3D, clock: Clock): void; detachBoats(): void;
}
type BeforeRender = (renderer: never, scene: Scene, camera: Camera) => void;
interface Road {
  mesh: { material: Material | Material[]; matrixWorld?: Matrix4; onBeforeRender?: BeforeRender };
  load(file: Pick<MaterialFile, 'url'>): Promise<Texture>; anisotropy?: number;
}
interface TourLook {
  /** `part: 'props'` joins the street vendors' own GLB (tokyo-yatai.ts) to the layer; it leaves with the kit. */
  attachKit(source: Object3D, part?: 'props'): void;
  detachKit(): void;
  show(on: boolean, sunny?: boolean): void;
  pave(material: Material | null): void;
  /** The set whose maps the tunnel lining and rail deck wear; drawn nowhere itself. */
  line(material: Material | null): void;
  /** The decal atlas material the streamed Tokyo chunks lay on the road (tokyo-road-decals.ts). */
  marks(material: Material | null): void;
  /** Tokyo's street infrastructure layer (tokyo-street-infra.ts): draws its boxes until this GLB joins. */
  infra?: { attach(source: Object3D): void; detach(): void };
}
/** The lights-only wet mirror (wet-reflection.ts), injectable for tests. */
interface Reflection {
  uniforms: ReflectionUniforms; setStrength(value: number): void; tag(scene: Object3D): void;
  render(renderer: never, scene: Scene, camera: Camera, height: number): void; dispose(): void;
}
type Sky = Pick<ReturnType<typeof createCoastSky>, 'update' | 'dispose' | 'pending'>;
type Sea = Pick<ReturnType<typeof createCoastSea>, 'update' | 'dispose' | 'shore' | 'pending'>;
interface Deps {
  scenery: Scenery; cache: Pick<ModelCache, 'load'>;
  /** Seconds, as the sea shader counts them (0 under reduced motion): with it the boats GLB loads and sails. */
  boatClock?: Clock;
  road?: Road; reflection?: Reflection; sky?: Sky; sea?: Sea;
  /** Tokyo's clear day: the sky, ground plane and sun disc race-visuals.ts leaves as night (world-tour-lighting.ts). */
  daylight?: Pick<ReturnType<typeof createTokyoDaylight>, 'update'>;
  /** The procedural far cones (classic-backdrop.ts): off on Coast while the scan coast, which has its own far
   *  headlands (coast-scenery-glb.ts), is drawn. */
  mountains?: { material: { visible: boolean } };
  /** The box lamp posts and arms (world.js): off wherever the scan coast, which has modelled posts under the same
   *  lamp heads, or the Neon kits are drawn. */
  poles?: { material: { visible: boolean } };
  /** D1, D2: the skyline buildings and the bridge towers (world.js) leave Coast with the cones; the sea arch is the
   *  landmark. Low keeps them (owner decision 2026-11-14), as do other tracks and a failed load. */
  city?: { visible: boolean }; towers?: Object3D[];
  /** Task 5b: the layer that draws the two Neon Downtown kits, and the procedural parts (box roadside, lamp posts,
   *  piers, tunnel shell) it replaces while both kits are in the scene. */
  neon?: Pick<NeonScenery, 'attachKit' | 'detachKit' | 'pave' | 'update' | 'hide' | 'dispose'>; replaced?: Object3D[];
  /** Task 8c: the Sky Spiral course's own sky, haze and road ribbon (spiral-look.ts). */
  spiral?: Pick<SpiralLook, 'attachKit' | 'detachKit' | 'pave' | 'update' | 'dispose'>;
  tour?: { road: Road['mesh']; detailedLook: TourLook; sceneryLayer?: Object3D };
  /** The box street vendors drawn when Tokyo's props kit is not (tokyo-yatai-procedural.ts). */
  vendors?: Pick<ReturnType<typeof createTokyoVendorFallback>, 'update' | 'dispose'>;
  /** QA state (the canvas dataset): coastScenery, coastBoats, neonCity, neonLandmarks, spiralLandmarks, tokyoYatai = loading |
   *  waiting-for-race-end | attached | fallback:<reason> | off;
   *  coastRoad, neonGround, spiralRoad = medium | high | ultra (material tier) while the set is on that surface,
   *  else procedural | fallback. */
  dataset?: Record<string, string | undefined>;
}

export function createCoastAssets({ scenery, cache, boatClock, road, reflection, sky, sea, daylight, mountains, poles, city, towers, neon, replaced, spiral, tour, vendors, dataset = {} }: Deps) {
  const controller = new AbortController();
  const tintRoad = createDayTint(2.3); // Tokyo's asphalt is coloured for neon at night
  const procedural = road?.mesh.material;
  const roads = new Map<string, CoastRoad | 'loading' | 'failed'>(); // by road set and tier
  let roadKey = ''; // the set and tier the road wants now
  let filmRoadLease: ReturnType<typeof setTimeout> | undefined;
  const filmRoadKeys = new Set(['neon-asphalt:medium:tour', 'tokyo-concrete:medium:lining']);
  let mirrored = false, wasRacing = false, retag = false; // the mirror re-tags light sources on turn-on and race start
  let bare = false, dressed = false; // a scan coast or the Neon kits are drawn: no cones, city or towers; kits: no box roadside
  // world.js writes .visible on these every frame, so they are hidden through their own materials.
  const show = (objects: Object3D[] | undefined, on: boolean) => objects?.forEach(object => object.traverse(part => {
    const { material } = part as Mesh<BufferGeometry, Material>;
    if (material) material.visible = on;
  }));
  const onBeforeRender = road?.mesh.onBeforeRender;
  const beforeTourRender = tour?.road.onBeforeRender;
  if (road && reflection) road.mesh.onBeforeRender = (renderer, scene, camera) => {
    if (retag) { reflection.tag(scene); retag = false; }
    reflection.render(renderer, scene, camera, road.mesh.matrixWorld?.elements[13] ?? 0);
  };
  if (tour && reflection) tour.road.onBeforeRender = (renderer, scene, camera) => {
    if (!tourRoad.laid) return;
    if (retag) { reflection.tag(scene); retag = false; }
    reflection.render(renderer, scene, camera, 0); // World Tour uses a road-relative origin at the car.
  };

  const lateModel = createLateModelLoader(cache, controller.signal, dataset);
  const scan = lateModel('coast-scenery', 'scenery', 'coastScenery', source => scenery.attachModel(source, sea?.shore), () => scenery.detachModel());
  const boats = boatClock && lateModel('coast-boats', 'boats', 'coastBoats', source => scenery.attachBoats(source, boatClock), () => scenery.detachBoats());
  const cityKit = neon && lateModel('neon-city', 'scenery', 'neonCity', source => neon.attachKit('city', source), () => neon.detachKit('city'));
  const landmarks = neon && lateModel('neon-landmarks', 'landmarks', 'neonLandmarks', source => neon.attachKit('landmarks', source), () => neon.detachKit('landmarks'));
  const spiralKit = spiral && lateModel('spiral-landmarks', 'landmarks', 'spiralLandmarks', source => spiral.attachKit(source), () => spiral.detachKit());
  const tourKit = tour && lateModel(TOKYO_MODEL_ID, 'landmarks', 'tokyoLandmarks', tour.detailedLook.attachKit, tour.detailedLook.detachKit);
  // Tokyo's residential lanes: the kit on Medium+, the tested fallback on Low and after a failed load.
  const homes = tour?.sceneryLayer && createTokyoHomesLayer(tour.sceneryLayer);
  const homesKit = homes && lateModel(TOKYO_HOMES_ID, 'homes', 'tokyoHomes', source => homes.attach(source), () => homes.detach());
  // The parent kit's detach owns both sets of instances and runs before the shop handle releases.
  const shops = tour && lateModel(TOKYO_SHOPS_MODEL_ID, 'shops', 'tokyoShops', tour.detailedLook.attachKit, () => {});
  const infra = tour?.detailedLook.infra, infraKit = infra && lateModel(TOKYO_INFRA_MODEL_ID, 'infra', 'tokyoInfra', infra.attach, infra.detach);
  const yataiKit = tour && lateModel(TOKYO_YATAI_ID, 'props', 'tokyoYatai', source => tour.detailedLook.attachKit(source, 'props'), () => undefined); // detached with the Tokyo layer
  const roadsideKit = tour && lateModel(TOKYO_ROADSIDE_ID, 'roadside', 'tokyoRoadside', source => tour.detailedLook.attachKit(source), () => undefined); // detached with the Tokyo layer
  const requiredScenery = [scan, boats, cityKit, landmarks, spiralKit, tourKit, homesKit, shops, infraKit, yataiKit, roadsideKit];

  function loadRoad(id: string, tier: MaterialTier, key: string, { load, anisotropy }: Road): void {
    roads.set(key, 'loading');
    const files = coastRoadFiles(TIERS[tier], id);
    void Promise.allSettled([files.baseColor, files.normal, files.packed].map(load)).then(([base, normals, data]) => {
      if (base?.status === 'fulfilled' && normals?.status === 'fulfilled' && data?.status === 'fulfilled') {
        const made = createCoastRoadMaterial({ baseColor: base.value, normal: normals.value, packed: data.value }, anisotropy,
          { detail: tier === 'ultra', tokyoBPool: usesTokyoBPool(id, key), ...reflection && { reflection: reflection.uniforms } });
        if (controller.signal.aborted) made.dispose(); else roads.set(key, made);
        return;
      }
      for (const entry of [base, normals, data]) if (entry?.status === 'fulfilled') entry.value.dispose();
      if (controller.signal.aborted) return;
      roads.set(key, 'failed');
      console.warn(`[coast-assets] ${id} ${tier} → procedural (texture load failed)`);
    });
  }
  /** The loaded set for `id` at this tier, requested on first use; null while it loads, after a failure and on Low. */
  function roadSet(id: string | undefined, tier: MaterialTier | null, key: string): CoastRoad | null {
    if (!id || !tier) return null;
    if (!roads.has(key)) loadRoad(id, tier, key, road!);
    const ready = roads.get(key);
    return typeof ready === 'object' ? ready : null;
  }
  function roadPending(id: string | undefined, tier: MaterialTier | null, key: string, material?: Material | Material[]): boolean {
    if (!road || !id || !tier) return false;
    const entry = roads.get(key);
    return entry !== 'failed' && (typeof entry !== 'object' || entry.material !== material);
  }

  /** Frees the sets and tiers left behind: neither wanted by the road or a surface now, nor still worn by one. */
  function sweep(): void {
    for (const [key, entry] of roads) if (!(filmRoadLease && filmRoadKeys.has(key)) && key !== roadKey && typeof entry === 'object' && entry.material !== road!.mesh.material && surfaces.every(part => key !== part.key && entry !== part.laid)) { entry.dispose(); roads.delete(key); }
  }

  function updateRoad(look: TrackLook | undefined, quality: VfxQuality, racing: boolean, preset: string, ultra: boolean): boolean {
    if (!road) return false;
    const tier = look ? coastRoadTier(quality, ultra) : null;
    roadKey = `${look?.road}:${tier}`;
    const want = roadSet(look?.road, tier, roadKey);
    want?.setWetness(coastWetness(preset, look!.wetness));
    const target = want?.material ?? procedural!, swap = road.mesh.material !== target && !racing;
    if (swap) {
      road.mesh.material = target;
      sweep();
    }
    if (road.mesh.material === target) {
      const status = want ? tier! : roads.get(roadKey) === 'failed' ? 'fallback' : 'procedural';
      if (dataset.coastRoad !== status) dataset.coastRoad = status;
      const set = want ? look!.road : 'none';
      if (dataset.coastRoadSet !== set) dataset.coastRoadSet = set;
    }
    const tourWet = !!look?.tour && !!tourRoad.laid;
    updateMirror(!!want && road.mesh.material === want.material || tourWet, quality, preset, racing, look?.wetness, tourWet ? .6 : 1);
    return swap && !!want;
  }

  /** A second surface in a look's own set, through the road's shader (wetness, puddles, mirror): the Neon land (task
   *  5b) and the Sky Spiral ribbon (task 8c). Like the road it is laid only outside a race; `update` is true when
   *  the set just joined the scene and needs the warmup. A set of its own per slot: a surface may edit its material. */
  function surface(slot: 'ground' | 'helix' | 'tour' | 'lining', status: string, pave?: (material: Material | null) => void) {
    const part = {
      key: '', laid: null as CoastRoad | null, // the set and tier wanted now; the set on the surface
      pending(look: TrackLook | undefined, tier: MaterialTier | null): boolean {
        return !!pave && roadPending(look?.[slot], tier, `${look?.[slot]}:${tier}:${slot}`, part.laid?.material);
      },
      update(look: TrackLook | undefined, quality: VfxQuality, racing: boolean, preset: string, ultra: boolean): boolean {
        if (!road || !pave) return false;
        const id = look?.[slot], tier = id ? coastRoadTier(quality, ultra) : null;
        part.key = `${id}:${tier}:${slot}`;
        const want = roadSet(id, tier, part.key);
        want?.setWetness(coastWetness(preset, look!.wetness));
        if (want !== part.laid && racing) return false;
        const state = want ? tier! : roads.get(part.key) === 'failed' ? 'fallback' : 'procedural';
        if (dataset[status] !== state) dataset[status] = state;
        if (want === part.laid) return false;
        pave((part.laid = want)?.material ?? null);
        sweep();
        return !!want;
      },
    };
    return part;
  }
  const ground = surface('ground', 'neonGround', neon && (material => neon.pave(material)));
  const helix = surface('helix', 'spiralRoad', spiral && (material => spiral.pave(material)));
  const tourRoad = surface('tour', 'tokyoRoad', tour?.detailedLook.pave);
  const tourLining = surface('lining', 'tokyoLining', tour?.detailedLook.line);
  const surfaces = [ground, helix, tourRoad, tourLining];

  /** Tokyo's road-furniture decals: two maps and no packed map, so not a road set. Laid only outside a race, like a surface;
   *  `update` is true when the set just joined the scene and needs the warmup. A failed load draws no decals. */
  const decals = (() => {
    let set: TokyoRoadDecals | 'loading' | 'failed' | undefined, laid: TokyoRoadDecals | null = null;
    function evictUnused(): void {
      if (!laid && typeof set === 'object') { set.dispose(); set = undefined; }
    }
    const wanted = (look: TrackLook | undefined, tier: MaterialTier | null) => !!tour && !!road && !!tier && !!look?.decals;
    return {
      pending: (look: TrackLook | undefined, tier: MaterialTier | null): boolean => wanted(look, tier) && set !== 'failed' && (typeof set !== 'object' || set !== laid),
      update(look: TrackLook | undefined, tier: MaterialTier | null, racing: boolean): boolean {
        if (!tour || !road) return false;
        const id = wanted(look, tier) ? look!.decals! : null;
        if (id && !set) {
          set = 'loading';
          void loadTokyoRoadDecals(id, road.load, road.anisotropy).then(made => {
            if (controller.signal.aborted) made?.dispose(); else set = made ?? 'failed';
          }, () => { set = 'failed'; });
        }
        const want = id && typeof set === 'object' ? set : null;
        if (want !== laid && racing) return false;
        if (want === laid) { if (!id && !filmRoadLease) evictUnused(); return false; }
        tour.detailedLook.marks((laid = want)?.material ?? null);
        if (!id && !filmRoadLease) evictUnused();
        const state = want ? 'on' : set === 'failed' ? 'fallback' : 'procedural';
        if (dataset.tokyoDecals !== state) dataset.tokyoDecals = state;
        return !!want;
      },
      evictUnused,
      dispose(): void { if (laid) tour?.detailedLook.marks(null); laid?.dispose(); if (typeof set === 'object' && set !== laid) set.dispose(); laid = null; set = undefined; },
    };
  })();

  /** Keep at most the three Medium sets around for a quick opening replay, never in the visible scene. */
  function retainFilmRoads(): void {
    if (filmRoadLease || !road || !tour) return;
    filmRoadLease = setTimeout(() => {
      filmRoadLease = undefined;
      sweep();
      decals.evictUnused();
    }, 60_000);
  }

  /** Mirror only while the KTX2 asphalt that samples it is on the road; never while a swap waits for the race end. */
  function updateMirror(onRoad: boolean, quality: VfxQuality, preset: string, racing: boolean, wetness?: TrackLook['wetness'], gain = 1): void {
    const strength = onRoad ? wetReflectionStrength(quality, preset, wetness) * gain : 0;
    reflection?.setStrength(strength);
    if (strength > 0 && (!mirrored || (racing && !wasRacing))) retag = true;
    mirrored = strength > 0; wasRacing = racing;
  }

  return {
    /** Ready only after selected assets are installed or their loads have failed. Call after updating the look. */
    /** Start selected-map downloads immediately; leave model attachment and material swaps to update(). */
    prefetch(trackId: string, quality: VfxQuality, ultra = false): void {
      const look = detailedTrackLook(trackId, quality);
      if (!look || !road) return;
      for (const model of requiredScenery) model?.update(look, true); // true prevents attaching to the previous track
      const tier = coastRoadTier(quality, ultra);
      if (!tier) return;
      for (const slot of ['road', 'ground', 'helix', 'tour', 'lining'] as const) {
        const id = look[slot];
        if (!id) continue;
        if (slot === 'ground' && !neon || slot === 'helix' && !spiral || (slot === 'tour' || slot === 'lining') && !tour) continue;
        const key = `${id}:${tier}${slot === 'road' ? '' : ':' + slot}`;
        roadSet(id, tier, key);
      }
      decals.update(look, tier, true); // true: start the fetch, lay nothing
    },
    sceneryPending(trackId: string, quality: VfxQuality, ultra = false): boolean {
      const look = detailedTrackLook(trackId, quality);
      if (!look) return false;
      const tier = coastRoadTier(quality, ultra);
      return !!sky?.pending || !!sea?.pending || requiredScenery.some(model => (model !== shops || tourKit?.attached) && model?.pending(look))
        || roadPending(look.road, tier, `${look.road}:${tier}`, road?.mesh.material)
        || surfaces.some(part => part.pending(look, tier)) || decals.pending(look, tier);
    },
    /** Per frame; true when new materials joined the scene and the caller must run its shader warmup. */
    update(trackId: string, quality: VfxQuality, racing: boolean, preset = 'track', ultra = false, route?: ClassicRoad, distance = 0, seed?: number, time = NaN, reducedMotion = false, filmTokyo = false): boolean {
      if (filmTokyo && trackId === 'tokyo' && quality === 'medium') retainFilmRoads();
      const look = detailedTrackLook(trackId, quality);
      const joined = scan.update(look, racing), sailing = boats?.update(look, racing) ?? false;
      const built = cityKit?.update(look, racing) ?? false, marked = landmarks?.update(look, racing) ?? false;
      // All or nothing: half a kit never replaces the procedural city. `route` is the authored loop (not practice).
      const kitted = !!route && !!cityKit?.attached && cityKit.wanted(look) && !!landmarks?.attached;
      const drawn = scan.attached && scan.wanted(look) || kitted;
      if (mountains) mountains.material.visible = !drawn;
      if (city && trackLook(trackId)?.scenery) city.visible = !drawn; // world.js sets it on a track change only
      if (drawn !== bare) show(towers, !(bare = drawn));
      if (kitted !== dressed) show(replaced, !(dressed = kitted));
      if (poles) poles.material.visible = !drawn; // after `replaced`, which lists the posts for the Neon kits
      if (kitted) neon?.update(route, distance, quality, seed); else neon?.hide();
      sky?.update(trackId, preset, quality, ultra); // its program exists from creation: nothing to warm up
      sea?.update(trackId, preset, quality); // after the sky: the water shows only under the dome it mirrors
      const sunny = tokyoSunny(trackId, preset);
      daylight?.update(sunny, trackId === 'tokyo'); // after the sky: the sun disc shows only with its dome
      const raised = spiralKit?.update(look, racing) ?? false;
      // After the sky: the dome moves under the course only once it shows.
      spiral?.update(trackId, preset, quality, !!spiralKit?.attached && spiralKit.wanted(look), ultra);
      const laid = ground.update(look, quality, racing, preset, ultra), decked = helix.update(look, quality, racing, preset, ultra);
      const tourJoined = tourKit?.update(look, racing) ?? false, infraJoined = infraKit?.update(look, racing) ?? false;
      const shopsJoined = tourKit?.attached && shops?.update(look, racing);
      const kitStreet = !!tourKit?.attached && tourKit.wanted(look);
      const propsJoined = yataiKit?.update(look, racing) ?? false, roadsideJoined = roadsideKit?.update(look, racing) ?? false;
      tour?.detailedLook.show(kitStreet, sunny);
      const boxed = trackId === 'tokyo' && !(kitStreet && yataiKit?.attached) && !tourKit?.pending(look) && !yataiKit?.pending(look);
      const stalled = vendors?.update(boxed, distance, seed !== undefined, quality, racing, sunny, time, reducedMotion) ?? false;
      const housed = homesKit?.update(look, racing) ?? false; // endless (seed set) has no authored lanes
      homes?.update(trackId === 'tokyo' && seed === undefined, quality, distance, sunny, !!homesKit?.attached && homesKit.wanted(look));
      const tourPaved = tourRoad.update(look, quality, racing, preset, ultra);
      const tourLined = tourLining.update(look, quality, racing, preset, ultra);
      if (tour) tintRoad(tour.road.material as unknown as { color: Color }, sunny); // after the set joins: every tier's road
      const marksLaid = decals.update(look, look ? coastRoadTier(quality, ultra) : null, racing);
      return updateRoad(look, quality, racing, preset, ultra) || laid || decked || raised || joined || sailing || built || marked || tourJoined || !!shopsJoined || infraJoined || propsJoined || stalled || tourPaved || tourLined || marksLaid || housed || roadsideJoined;
    },
    dispose(): void {
      controller.abort(); clearTimeout(filmRoadLease); filmRoadLease = undefined;
      boats?.dispose(); scan.dispose(); landmarks?.dispose(); cityKit?.dispose(); neon?.dispose(); spiralKit?.dispose(); tourKit?.dispose(); shops?.dispose(); yataiKit?.dispose(); roadsideKit?.dispose(); infraKit?.dispose(); homesKit?.dispose(); homes?.dispose();
      if (mountains) mountains.material.visible = true;
      if (poles) poles.material.visible = true;
      if (bare) { city && (city.visible = true); show(towers, true); }
      if (dressed) show(replaced, true);
      if (road) { road.mesh.material = procedural!; road.mesh.onBeforeRender = onBeforeRender; }
      decals.dispose(); vendors?.dispose();
      if (tour) { tour.detailedLook.pave(null); tour.detailedLook.line(null); tour.road.onBeforeRender = beforeTourRender; }
      reflection?.dispose(); sea?.dispose(); spiral?.dispose(); sky?.dispose();
      for (const entry of roads.values()) if (typeof entry === 'object') entry.dispose();
      roads.clear();
    },
  };
}

interface Ktx2TextureLoader { loadAsync(url: string): Promise<Texture> }
interface WorldRenderer { capabilities: { getMaxAnisotropy(): number; maxTextureSize: number } }

/** World wiring: the track model cache is loaded on demand and shares the renderer's KTX2 transcoder. */
export function createWorldCoastAssets(renderer: WorldRenderer,
  targets: { scene: Object3D & Pick<Scene, 'background' | 'fog'>; spiral: SpiralParts; scenery: Scenery & { group: { position: Vector3 } }; road: Road['mesh'] } & Pick<Parameters<typeof createCoastSky>[0], 'sky' | 'sun'> & Pick<Parameters<typeof createCoastSea>[0], 'sea' | 'seaLines'> & Pick<Deps, 'mountains' | 'poles' | 'city' | 'towers' | 'replaced' | 'tour'>,
  dataset: Deps['dataset'], baseUrl = import.meta.env.BASE_URL) {
  const loadKtx2 = createKtx2Provider(renderer, baseUrl);
  let models: Promise<ModelCache> | undefined;
  const loadModel: ModelCache['load'] = async (id, options) => {
    models ??= import('./asset-model-loader.ts').then(({ createModelCache }) => createModelCache({ baseUrl, loadKtx2 }));
    return (await models).load(id, options);
  };
  const loadTexture = (url: string) => waitForSceneTexture(loadKtx2().then(loader =>
    (loader as unknown as Ktx2TextureLoader).loadAsync(modelUrl(url, baseUrl))));
  const road: Road = {
    mesh: targets.road,
    anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()), // grazing-angle asphalt; Medium+ only
    load: file => loadTexture(file.url),
  };
  const sky = createCoastSky({ sky: targets.sky, sun: targets.sun, load: loadTexture, maxTextureSize: renderer.capabilities.maxTextureSize, dataset });
  const sea = createCoastSea({ sea: targets.sea, seaLines: targets.seaLines, dome: sky.dome, origin: targets.scenery.group.position, load: loadTexture, dataset });
  const daylight = createTokyoDaylight({ sky: (targets.sky.material as unknown as { uniforms: DaylightTargets['sky'] }).uniforms, ground: targets.sea.material.uniforms as unknown as DaylightTargets['ground'], disc: targets.sun, dome: sky.dome });
  return createCoastAssets({ scenery: targets.scenery, boatClock: targets.sea.material.uniforms.time!, road, sky, sea, daylight, mountains: targets.mountains, poles: targets.poles, city: targets.city, towers: targets.towers, neon: createNeonScenery(targets.scene), replaced: targets.replaced, spiral: createSpiralLook({ parts: targets.spiral, dome: sky.dome, home: targets.sky, scene: targets.scene, clock: targets.sea.material.uniforms.time! }), tour: targets.tour, vendors: createTokyoVendorFallback(targets.scene, dataset), dataset, reflection: createWetReflection(), cache: withGreenery({ load: loadModel }) });
}
