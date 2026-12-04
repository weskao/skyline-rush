import {
  Box3, BufferGeometry, DynamicDrawUsage, Float32BufferAttribute, Group, InstancedMesh,
  LineBasicMaterial, LineSegments, Matrix4, Mesh, MeshBasicMaterial, Object3D, Vector3,
  type Material, type MeshStandardMaterial,
} from 'three';
import { TOKYO_MEDIUM_PIECES, TOKYO_PIECES, TOKYO_ROADSIDE_PIECES } from './model-manifest-tokyo.ts';
import { TOKYO_RAIL, TOKYO_TOWER, tokyoPlacements, type TokyoPlacement } from './tokyo-layout.ts';
import { tokyoDriverFrame } from './tokyo-shortcuts.ts';
import { trackFrame } from './track-paths.ts';
import { REFLECT_LAYER } from './wet-reflection.ts';
import { tokyoUtilityCableRuns } from './tokyo-utility-cables.ts';

const TRACK = 'tokyo';
const WINDOW = 65;
const BACK = 200;
const AHEAD = 1200;
const drafts = tokyoPlacements();
const roadsidePieces = { train: 'commuter_car', 'rail-viaduct': 'street_viaduct', vending: 'street_vending', 'tokyo-lamp': 'street_lamp' } as const;
type Piece = (typeof TOKYO_PIECES)[number];
type KitMesh = Mesh<BufferGeometry, MeshStandardMaterial>;
type Pool = { sources: KitMesh[]; instances: InstancedMesh[]; count: number };

function windowCapacity(piece: Piece): number {
  if (piece === 'commuter_car') return 3;
  const stations = drafts.filter(item => item.piece === piece).map(item => item.at).sort((a, b) => a - b);
  let first = 0, largest = 0;
  for (const [last, station] of stations.entries()) {
    while (station - stations[first]! > BACK + AHEAD) first += 1;
    largest = Math.max(largest, last - first + 1);
  }
  return largest;
}

/** Instances borrow GLB geometry from the model cache. Only local materials and instance buffers are owned here. */
export function createTokyoScenery() {
  const root = new Group();
  root.name = 'Tokyo Afterdark Blender scenery';
  root.visible = false;
  const frame = new Matrix4(), merged = new Matrix4(), dummy = new Object3D();
  const right = new Vector3(), up = new Vector3(), back = new Vector3();
  const pools = new Map<string, Pool>();
  const roadsideModels = new Map<string, Group>();
  const lamps = new Map<Material, MeshBasicMaterial>();
  const tower = new Group();
  tower.name = 'World Tour landmark: tower';
  tower.userData.entry = { kind: 'tower', at: TOKYO_TOWER.at };
  root.add(tower);
  let nearTower: Group | undefined, farTower: Group | undefined;
  let cables: LineSegments | undefined;
  let enabled = false, cell = -1, tier = '', loaded = false;
  const trains: TokyoPlacement[] = Array.from({ length: 3 }, (_, index) =>
    ({ piece: 'commuter_car', at: 4948 + index * 24, lateral: -3, height: 8.55 * TOKYO_RAIL.heightScale }));

  function light(material: MeshStandardMaterial) {
    if (!material.emissive?.getHex()) return material;
    let owned = lamps.get(material);
    if (!owned) {
      owned = new MeshBasicMaterial({ color: material.emissive.clone().multiplyScalar(material.emissiveIntensity), name: material.name });
      lamps.set(material, owned);
    }
    return owned;
  }

  function place(target: Object3D, item: TokyoPlacement): void {
    const { point, right: across, up: normal, forward } = tokyoDriverFrame(item.branch, item.at) ?? trackFrame(TRACK, item.at, true);
    right.fromArray(across); up.fromArray(normal); back.fromArray(forward).negate();
    frame.makeBasis(right, up, back);
    target.position.set(point.x, point.y, point.z).addScaledVector(right, item.lateral).addScaledVector(up, item.height ?? 0);
    target.quaternion.setFromRotationMatrix(frame);
    if (item.yaw) target.rotateY(item.yaw);
    target.scale.fromArray(item.scale ?? [1, 1, 1]);
    target.updateMatrix();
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

  function roadside(kind: string, size: number, quality: string, parts: readonly Box3[]) {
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
    return result;
  }

  function detach(): void {
    for (const pool of pools.values()) for (const mesh of pool.instances) { mesh.removeFromParent(); mesh.dispose(); }
    for (const lamp of lamps.values()) lamp.dispose();
    if (cables) {
      cables.removeFromParent();
      cables.geometry.dispose();
      (cables.material as LineBasicMaterial).dispose();
      cables = undefined;
    }
    tower.clear(); pools.clear(); lamps.clear(); roadsideModels.clear();
    nearTower = farTower = undefined;
    root.visible = enabled = loaded = false; cell = -1;
  }

  function attach(source: Object3D): void {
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
    place(tower, { piece: 'tower', at: TOKYO_TOWER.at, lateral: -TOKYO_TOWER.offset });
    loaded = true;
  }

  function write(pool: Pool, item: TokyoPlacement): void {
    place(dummy, item);
    for (const [i, mesh] of pool.instances.entries()) {
      merged.multiplyMatrices(dummy.matrix, pool.sources[i]!.matrixWorld);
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

  function stream(distance: number, quality: string, time: number, reducedMotion: boolean): void {
    if (cables) cables.visible = quality !== 'medium' && distance >= 1150 && distance < 3210;
    const towerDistance = Math.abs(distance - TOKYO_TOWER.at);
    tower.visible = towerDistance < 1700;
    if (nearTower && farTower) {
      nearTower.visible = towerDistance < (quality === 'medium' ? 360 : 630);
      farTower.visible = !nearTower.visible;
    }
    const window = Math.floor(distance / WINDOW);
    const train = pools.get(quality === 'medium' ? TOKYO_MEDIUM_PIECES.commuter_car! : 'commuter_car')!;
    if (window !== cell || quality !== tier) {
      cell = window; tier = quality;
      const origin = window * WINDOW;
      const ahead = quality === 'medium' ? 840 : AHEAD;
      for (const pool of pools.values()) if (pool !== train) pool.count = 0;
      for (const item of drafts) {
        if (item.at < origin - BACK || item.at > origin + ahead) continue;
        if (item.highOnly && quality === 'medium') continue;
        const medium = quality === 'medium' ? TOKYO_MEDIUM_PIECES[item.piece] : undefined;
        write(pools.get(medium ?? item.piece)!, item);
      }
      for (const pool of pools.values()) if (pool !== train) upload(pool);
    }
    const oldCount = train.count;
    train.count = 0;
    if (distance > 3850 && distance < 5420) {
      const offset = reducedMotion ? 58 : 220 * (.5 - .5 * Math.cos(time * .13));
      for (const item of trains) write(train, { ...item, at: item.at + offset });
    }
    if (train.count || oldCount) upload(train);
  }

  return {
    root, tower, attach, detach, roadside, stream,
    get active() { return enabled; },
    show(on: boolean) {
      if (on !== enabled) cell = -1;
      root.visible = enabled = on && loaded;
    },
  };
}
