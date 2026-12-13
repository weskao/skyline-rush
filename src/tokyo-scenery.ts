import {
  Box3, BufferGeometry, DynamicDrawUsage, Float32BufferAttribute, Group, InstancedMesh,
  LineBasicMaterial, LineSegments, Matrix4, Mesh, MeshBasicMaterial, Object3D, Vector3,
  type Material, type MeshStandardMaterial,
} from 'three';
import { TOKYO_MEDIUM_PIECES, TOKYO_PIECES, TOKYO_ROADSIDE_PIECES } from './model-manifest-tokyo.ts';
import { TOKYO_RAIL_LINE, TOKYO_TOWER, TOKYO_TRAIN, tokyoRailLateral, tokyoRailSlope, type TokyoPlacement } from './tokyo-layout.ts';
import { tokyoLayout } from './tokyo-clearance.ts';
import { createTokyoPlacer } from './tokyo-placement.ts';
import { REFLECT_LAYER } from './wet-reflection.ts';
import { tokyoUtilityCableRuns, tokyoUtilityDistrict } from './tokyo-utility-cables.ts';
import type { TokyoConcrete } from './tokyo-concrete.ts';
import { createTokyoDeckDetail } from './tokyo-deck-detail.ts';
import { tokyoTrainShift, tokyoTrainState, type TokyoTrainState } from './tokyo-train-motion.ts';
import { createTokyoShops, isTokyoShops } from './tokyo-shops.ts';
import { createTokyoRoadsideKit, isTokyoRoadside } from './tokyo-roadside-kit.ts';
import { SCENERY_CHUNK_METRES } from './world-tour-scenery.js';
import { tokyoLampGain } from './world-tour-lighting.ts';
import { createTokyoYatai } from './tokyo-yatai.ts';
import { tokyoStreetLifePlan } from './tokyo-yatai-plan.ts';
import { tokyoFallbackShops } from './tokyo-shops-plan.ts';

const WINDOW = 65;
const CONCRETE_PIECES = ['rail_span', 'rail_span_portal']; // the deck cars drive on and its portal
const BACK = 200;
const AHEAD = 1200;
let drafts: TokyoPlacement[] = []; // the resolved layout, read when the first scenery is created
const roadsidePieces = { train: 'commuter_car', 'rail-viaduct': 'street_viaduct', vending: 'street_vending', 'tokyo-lamp': 'street_lamp' } as const;
type Piece = (typeof TOKYO_PIECES)[number];
type KitMesh = Mesh<BufferGeometry, MeshStandardMaterial>;
type Pool = { sources: KitMesh[]; instances: InstancedMesh[]; count: number };

function windowCapacity(piece: Piece): number {
  if (piece === 'commuter_car') return TOKYO_TRAIN.cars;
  const stations = drafts.filter(item => item.piece === piece).map(item => item.at).sort((a, b) => a - b);
  let first = 0, largest = 0;
  for (const [last, station] of stations.entries()) {
    while (station - stations[first]! > BACK + AHEAD) first += 1;
    largest = Math.max(largest, last - first + 1);
  }
  return largest;
}

/** Instances borrow GLB geometry from the model cache. Only local materials and instance buffers are owned here. */
export function createTokyoScenery(concrete: () => TokyoConcrete | null = () => null) {
  drafts = tokyoLayout();
  const root = new Group();
  root.name = 'Tokyo Afterdark Blender scenery';
  root.visible = false;
  const merged = new Matrix4(), dummy = new Object3D();
  const place = createTokyoPlacer();
  const shops = createTokyoShops(drafts, place);
  const fallbackPlots = new Set(tokyoFallbackShops(shops.plan).map(shop => shop.replaces));
  const newShopPlots = new Set(shops.plan.filter(shop => shop.variant).map(shop => shop.replaces));
  const props = createTokyoYatai(() => tokyoStreetLifePlan(shops.plan), undefined, (item, quality) => {
    if (item.shop) return shops.replaces(item.shop.replaces) && (quality !== 'medium' || !item.shop.highOnly);
    const host = item.host;
    return !host || !newShopPlots.has(host) || (!shops.replaces(host) && (quality !== 'medium' || !host.highOnly));
  });
  root.add(props.root);
  const blocks = createTokyoRoadsideKit(place);
  root.add(blocks.root);
  let roadsideWindow = ''; // chunk, tier and Endless of the last roadside write
  const staticPoses = new Map<TokyoPlacement, Matrix4>();
  const pools = new Map<string, Pool>();
  const roadsideModels = new Map<string, Group>();
  const lamps = new Map<Material, MeshBasicMaterial>();
  const tower = new Group();
  tower.name = 'World Tour landmark: tower';
  tower.userData.entry = { kind: 'tower', at: TOKYO_TOWER.at };
  root.add(tower, shops.root);
  let nearTower: Group | undefined, farTower: Group | undefined;
  let cables: LineSegments | undefined, deck: ReturnType<typeof createTokyoDeckDetail> | undefined;
  let enabled = false, cell = -1, tier = '', loaded = false, trainShift = 0, trainDir = 1, daylit = false;
  const trainState: TokyoTrainState = { head: 0, tail: 0, speed: 0 };
  const trains: TokyoPlacement[] = Array.from({ length: TOKYO_TRAIN.cars }, (_, index) =>
    ({ piece: 'commuter_car', at: TOKYO_TRAIN.at + index * TOKYO_TRAIN.spacing, lateral: TOKYO_TRAIN.lateral, height: TOKYO_TRAIN.height }));

  function light(material: MeshStandardMaterial) {
    if (!material.emissive?.getHex()) return material;
    let owned = lamps.get(material);
    if (!owned) {
      // The tower's floodlight is baked into its corner colours (assets-src/tokyo-afterdark/tower.py `floodlight`).
      owned = new MeshBasicMaterial({
        color: material.emissive.clone().multiplyScalar(material.emissiveIntensity * tokyoLampGain(material.name, daylit)), name: material.name, vertexColors: material.name === 'Tower wash',
      });
      lamps.set(material, owned);
    }
    return owned;
  }

  function makeModel(sources: KitMesh[], name: string): Group {
    const model = new Group();
    model.name = name;
    for (const source of sources) {
      const material = light(source.material);
      const mesh = new Mesh(source.geometry, material);
      mesh.matrix.copy(source.matrixWorld);
      mesh.matrixAutoUpdate = false;
      mesh.matrixWorldNeedsUpdate = true;
      if (material !== source.material) mesh.layers.enable(REFLECT_LAYER);
      model.add(mesh);
    }
    return model;
  }

  function fitTo(model: Group, target: Box3) {
    model.updateMatrixWorld(true);
    const bounds = new Box3().setFromObject(model);
    const fit = new Group();
    fit.add(model);
    fit.scale.copy(target.getSize(new Vector3()).divide(bounds.getSize(new Vector3())));
    fit.position.copy(target.min).sub(bounds.min.multiply(fit.scale));
    return fit;
  }

  /**
   * `runOn` (local x shifts at size 1, `tokyoRunOn` in tokyo-clearance.ts) carries a train's line on past its solid
   * envelope, away from the road and across it, so it never ends at the road edge nor runs through a building.
   */
  function roadside(kind: string, size: number, quality: string, parts: readonly Box3[], runOn: readonly number[] = []) {
    const piece = roadsidePieces[kind as keyof typeof roadsidePieces];
    if (!enabled || !piece) return undefined;
    const carName = quality === 'medium' ? TOKYO_MEDIUM_PIECES.commuter_car ?? 'commuter_car' : 'commuter_car';
    const name = piece === 'commuter_car' ? carName : piece;
    const key = kind === 'rail-viaduct' ? name + ':' + carName : name;
    let fitted = roadsideModels.get(key);
    if (!fitted) {
      let model = makeModel(pools.get(name)!.sources, name);
      if (kind === 'train') {
        model.rotation.y = Math.PI / 2;
        const first = fitTo(model, new Box3(new Vector3(-22.8, 8.78, -1.9), new Vector3(-.35, 12.32, 1.9)));
        const second = first.clone();
        second.position.x += 23.15;
        model = new Group();
        model.add(makeModel(pools.get('street_rail_bed')!.sources, 'street_rail_bed'), first, second);
      }
      if (kind === 'rail-viaduct') {
        const car = makeModel(pools.get(carName)!.sources, carName);
        car.rotation.y = Math.PI / 2;
        model.add(fitTo(car, new Box3(new Vector3(-12, 17.5, -2), new Vector3(12, 22.5, 2))));
      }
      const obstacle = new Box3();
      for (const part of parts) obstacle.union(part);
      // Trains and piers retain their legacy collision envelopes.
      fitted = new Group();
      fitted.name = 'Tokyo roadside ' + kind;
      fitted.add(kind === 'train' || kind === 'rail-viaduct' ? fitTo(model, obstacle) : model);
      roadsideModels.set(key, fitted);
    }
    const result = fitted.clone();
    result.scale.setScalar(size);
    // Not-solid spans: a ground train's are empty beds, a viaduct's carry the rest of its train.
    for (const shift of runOn) {
      const bed = fitted.children[0]!.clone();
      if (kind === 'train') bed.children[0]!.remove(...bed.children[0]!.children.slice(1));
      bed.position.x += shift;
      result.add(bed);
    }
    return result;
  }

  function detach(): void {
    shops.detach();
    props.detach();
    blocks.detach(); roadsideWindow = '';
    for (const pool of pools.values()) for (const mesh of pool.instances) { mesh.removeFromParent(); mesh.dispose(); }
    for (const lamp of lamps.values()) lamp.dispose();
    if (cables) {
      cables.removeFromParent();
      cables.geometry.dispose();
      (cables.material as LineBasicMaterial).dispose();
      cables = undefined;
    }
    if (deck) { root.remove(...deck.meshes); deck.dispose(); deck = undefined; }
    tower.clear(); pools.clear(); lamps.clear(); roadsideModels.clear();
    staticPoses.clear();
    nearTower = farTower = undefined;
    root.visible = enabled = loaded = false; cell = -1;
  }

  function attach(source: Object3D, part?: 'props'): void {
    if (part === 'props') return props.attach(source);
    if (isTokyoRoadside(source)) { blocks.attach(source); roadsideWindow = ''; return; }
    if (isTokyoShops(source)) {
      shops.attach(source);
      cell = -1;
      props.invalidate();
      return;
    }
    source.updateMatrixWorld(true);
    function sourcesOf(name: string) {
      const sources: KitMesh[] = [];
      source.getObjectByName(name)?.traverse(child => { if ((child as KitMesh).isMesh) sources.push(child as KitMesh); });
      if (!sources.length) throw new Error(`Missing Tokyo Blender model ${name}`);
      return sources;
    }
    for (const piece of TOKYO_PIECES) {
      const capacity = windowCapacity(piece);
      const medium = TOKYO_MEDIUM_PIECES[piece];
      for (const name of medium ? [piece, medium] : [piece]) {
        const sources = sourcesOf(name);
        if (piece === 'tower') { nearTower = makeModel(sources, piece); tower.add(nearTower); continue; }
        if (piece === 'tower_far') { farTower = makeModel(sources, piece); tower.add(farTower); continue; }
        const instances = sources.map(mesh => {
          const material = light(mesh.material);
          const instance = new InstancedMesh(mesh.geometry, material, capacity);
          instance.name = name;
          instance.count = 0;
          instance.instanceMatrix.setUsage(DynamicDrawUsage);
          if (material !== mesh.material) instance.layers.enable(REFLECT_LAYER);
          root.add(instance);
          return instance;
        });
        pools.set(name, { sources, instances, count: 0 });
      }
    }
    for (const name of TOKYO_ROADSIDE_PIECES) pools.set(name, { sources: sourcesOf(name), instances: [], count: 0 });
    const vertices: number[] = [];
    for (const run of tokyoUtilityCableRuns(drafts)) {
      for (let point = 1; point < run.length; point++) vertices.push(...run[point - 1]!, ...run[point]!);
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3));
    cables = new LineSegments(geometry, new LineBasicMaterial({ color: '#202630' }));
    cables.name = 'Tokyo street utility wires';
    cables.visible = false;
    root.add(cables);
    place(tower, { at: TOKYO_TOWER.at, lateral: -TOKYO_TOWER.offset });
    deck = createTokyoDeckDetail();
    root.add(...deck.meshes);
    loaded = true;
    surface();
  }

  /** The rail deck follows the concrete set as it joins or leaves; lamps keep their own material. */
  function surface(): void {
    const set = concrete();
    for (const name of CONCRETE_PIECES) {
      const pool = pools.get(name);
      if (!pool) continue;
      for (const [i, mesh] of pool.instances.entries()) {
        const base = pool.sources[i]!.material;
        mesh.material = set && !base.emissive?.getHex() ? set.deck(base) : light(base);
      }
    }
  }

  function write(pool: Pool, matrix: Matrix4): void {
    for (const [i, mesh] of pool.instances.entries()) {
      merged.multiplyMatrices(matrix, pool.sources[i]!.matrixWorld);
      mesh.setMatrixAt(pool.count, merged);
    }
    pool.count += 1;
  }

  function upload(pool: Pool): void {
    for (const mesh of pool.instances) {
      mesh.count = pool.count; mesh.visible = pool.count > 0; mesh.instanceMatrix.needsUpdate = true;
      if (mesh.visible) mesh.computeBoundingSphere();
    }
  }

  function stream(distance: number, quality: string, time = 0, seed = 0, reducedMotion = false, endless = false): void {
    streamRoadside(distance, quality, endless);
    if (cables) cables.visible = quality !== 'medium' && tokyoUtilityDistrict(distance);
    const towerDistance = Math.abs(distance - TOKYO_TOWER.at);
    tower.visible = towerDistance < 1700;
    if (nearTower && farTower) {
      nearTower.visible = towerDistance < (quality === 'medium' ? 360 : 630);
      farTower.visible = !nearTower.visible;
    }
    const window = Math.floor(distance / WINDOW), shift = tokyoTrainShift(seed, time);
    trainDir = Math.sign(tokyoTrainState(seed, time, trainState)?.speed ?? 1) || 1;
    if (window !== cell || quality !== tier) {
      cell = window; tier = quality;
      const origin = window * WINDOW;
      const ahead = quality === 'medium' ? 840 : AHEAD;
      shops.stream(origin - BACK, origin + ahead, quality);
      for (const pool of pools.values()) pool.count = 0;
      for (const item of drafts) {
        if (item.at < origin - BACK || item.at > origin + ahead) continue;
        if (fallbackPlots.has(item) || shops.replaces(item)) continue;
        if (item.highOnly && quality === 'medium') continue;
        const medium = quality === 'medium' ? TOKYO_MEDIUM_PIECES[item.piece] : undefined;
        let matrix = staticPoses.get(item);
        if (!matrix) {
          place(dummy, item);
          matrix = dummy.matrix.clone();
          staticPoses.set(item, matrix);
        }
        write(pools.get(medium ?? item.piece)!, matrix);
      }
      for (const pool of pools.values()) upload(pool);
      runTrain(shift);
    } else if (!Object.is(shift, trainShift)) runTrain(shift); // NaN (line empty) is written once, then left
    shops.ambience(time, reducedMotion);
    props.stream(distance, quality, time, reducedMotion);
  }

  /** The roadside blocks over the streets' own chunk window (world-tour-scene.js), so they show as far as the facades did. */
  function streamRoadside(distance: number, quality: string, endless: boolean): void {
    const chunk = Math.floor(Math.max(0, distance) / SCENERY_CHUNK_METRES), key = `${chunk}:${quality}:${endless}`;
    if (key === roadsideWindow || !blocks.attached) return;
    roadsideWindow = key;
    const [behind, ahead] = quality === 'medium' ? [2, 9] : [3, 10];
    blocks.stream(Math.max(0, chunk - behind) * SCENERY_CHUNK_METRES, (chunk + ahead + 1) * SCENERY_CHUNK_METRES, quality, endless);
  }

  /** The deck train on its solid parts (tokyoTrainParts at race time): rewritten only when it moved or the window changed. */
  function runTrain(shift: number): void {
    trainShift = shift;
    const origin = cell * WINDOW, ahead = tier === 'medium' ? 840 : AHEAD;
    const pool = pools.get(tier === 'medium' ? TOKYO_MEDIUM_PIECES.commuter_car ?? 'commuter_car' : 'commuter_car');
    deck?.move(shift, trainDir);
    if (!pool) return;
    pool.count = 0;
    for (let i = 0; i < trains.length; i++) {
      const car = trains[i]!;
      car.at = TOKYO_TRAIN.at + shift + i * TOKYO_TRAIN.spacing; // NaN between passes: drawn nowhere
      if (!(car.at >= origin - BACK && car.at <= origin + ahead && car.at >= TOKYO_RAIL_LINE.from && car.at <= TOKYO_RAIL_LINE.to)) continue;
      car.lateral = tokyoRailLateral(car.at); car.yaw = -Math.atan(tokyoRailSlope(car.at));
      place(dummy, car);
      write(pool, dummy.matrix);
    }
    upload(pool);
  }

  return {
    root, tower, attach, detach, roadside, stream, surface,
    get active() { return enabled; },
    get hasShopKit() { return shops.attached; },
    /** The Blender kit draws the roadside blocks: the streets leave their procedural facades out. */
    get roadsideKitted() { return blocks.kitted; },
    /** `sunny`: the lamps keep a fifth of their night glow in daylight (a colour write, on the change only). */
    show(on: boolean, sunny = false) {
      if (on !== enabled) cell = -1;
      root.visible = enabled = on && loaded;
      shops.light(sunny);
      blocks.light(sunny);
      props.show(enabled, sunny);
      if (sunny === daylit) return;
      daylit = sunny;
      for (const [source, lamp] of lamps as Map<MeshStandardMaterial, MeshBasicMaterial>)
        lamp.color.copy(source.emissive).multiplyScalar(source.emissiveIntensity * tokyoLampGain(source.name, sunny));
    },
  };
}
