import { Box3, Group, Raycaster, Vector3, type Intersection, type Mesh, type Scene } from 'three';
import type { ModelCache, ModelHandle } from './asset-model-loader.ts';
import { MODEL_MANIFEST } from './model-manifest.ts';
import { atlasPlans, type AtlasAnchor } from './track-atlas-placement.ts';
import { terrainHeight } from './world-tour-scenery.js';
import type { VfxQuality } from './vfx-settings.ts';

type Point = { x: number; y: number; z: number };
interface Request { id: string; controller: AbortController }
interface Installed { id: string; model: ModelHandle; stations: Group[] }
interface Placed { station: number; anchor: AtlasAnchor; ground: number; backdrop: boolean }
interface Options {
  baseUrl: string;
  loadCache?: () => Promise<ModelCache>;
}

const localBackdrop = new Set(['canyon', 'aurora', 'taipei', 'cosmic']);
const terrainNames: Readonly<Record<string, RegExp>> = {
  'dune-tempest': /^Dune sand terrain$/,
  'monsoon-ruins': /^monsoon-jungle-river-valley-terrain$/,
  'skyfall-archipelago': /^Skyfall playable island terraces$/,
  'volcanic-crown': /^(left|right)-terrain$/,
  'stormline-megacity': /^city-floor$/,
  'frostbite-canyon': /^canyon-terrain$/,
};

export function createTrackAtlasScene(scene: Scene, { baseUrl, loadCache }: Options) {
  const root = new Group();
  root.name = 'Track atlas landmark detail';
  root.visible = false;
  scene.add(root);
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0), 0, 120);
  const surface: Mesh[] = [], hits: Intersection[] = [];
  const bounds = new Box3(), size = new Vector3(), midpoint = new Vector3();
  let cache: Promise<ModelCache> | undefined, pending: Request | undefined, installed: Installed | undefined;
  let placed: Placed | undefined, attempt = '', unavailable = '', disposed = false, viewerMetres = 0;

  function release(): void {
    pending?.controller.abort(); pending = undefined;
    root.clear();
    installed?.model.release(); installed = undefined;
    placed = undefined; attempt = ''; root.visible = false;
  }

  function load(id: string): void {
    if (!Object.hasOwn(MODEL_MANIFEST, 'track-atlas-' + id)) return;
    const request = { id, controller: new AbortController() };
    pending = request;
    cache ??= loadCache ? loadCache() : import('./asset-model-loader.ts').then(({ createModelCache }) =>
      createModelCache({ baseUrl, retainReleasedModels: () => true }));
    void cache.then(c => c.load('track-atlas-' + id, { signal: request.controller.signal }))
      .then(model => {
        if (pending !== request || disposed) {
          if (model.kind === 'model') model.release();
          return;
        }
        pending = undefined;
        if (model.kind !== 'model') { unavailable = id; return; }
        const source = model.instance();
        const stations = [];
        for (let i = 0; i < 4; i++) {
          const mesh = source.getObjectByName('station_' + i);
          if (!mesh) { model.release(); unavailable = id; return; }
          let primitives = 0, transparent = false;
          mesh.traverse(o => {
            const primitive = o as Mesh;
            if (!primitive.isMesh) return;
            for (const m of [primitive.material].flat()) { primitives++; transparent ||= m.transparent; }
          });
          if (!primitives || primitives > 2 || transparent) { model.release(); unavailable = id; return; }
          bounds.setFromObject(mesh);
          bounds.getSize(size);
          bounds.getCenter(midpoint);
          if (!(size.x > 0 && size.y > 0 && size.z > 0) || !Number.isFinite(midpoint.y)) {
            model.release(); unavailable = id; return;
          }
          // Leave the cached geometry immutable. Each group carries its own scale and centered pivot.
          const stage = new Group();
          stage.name = 'Atlas station ' + i;
          stage.add(mesh);
          mesh.position.x -= midpoint.x; mesh.position.y -= bounds.min.y; mesh.position.z -= midpoint.z;
          stage.userData.fit = Math.min(1, 19 / Math.hypot(size.x, size.z));
          stage.visible = false;
          stations.push(stage);
        }
        for (const stage of stations) root.add(stage);
        installed = { id, model, stations };
      })
      .catch(() => {
        if (pending !== request || disposed) return;
        pending = undefined;
        unavailable = id; // keep procedural scenery playable for this visit; retry next visit
      });
  }

  function choose(id: string, station: number, candidates: readonly AtlasAnchor[], metres: number, origin: Point): Placed | undefined {
    surface.length = 0;
    const names = terrainNames[id];
    if (names) scene.traverseVisible(o => {
      const mesh = o as Mesh;
      if (mesh.isMesh && names.test(mesh.name)) {
        mesh.updateWorldMatrix(true, false);
        surface.push(mesh);
      }
    });
    for (const anchor of candidates) {
      if (Math.abs(metres - anchor.metres) > 320) continue;
      if (localBackdrop.has(id)) return { station, anchor, ground: -6.06, backdrop: true };
      if (id === 'alpine' || id === 'coastal') {
        const h = terrainHeight(id, anchor.metres, anchor.side, anchor.lateral);
        if (h !== undefined) return { station, anchor, ground: anchor.y + h - .65, backdrop: false };
        continue;
      }
      if (!surface.length) continue;
      ray.ray.origin.set(anchor.x - origin.x, anchor.y - origin.y + 30, anchor.z - origin.z);
      hits.length = 0;
      ray.intersectObjects(surface, false, hits);
      const hit = hits.find(result => result.point.y + origin.y <= anchor.y + 12 && result.point.y + origin.y >= anchor.y - 68);
      if (hit) return { station, anchor, ground: origin.y + hit.point.y - .55, backdrop: false };
    }
    return undefined;
  }

  return {
    root,
    update(trackId: string, metres: number, quality: VfxQuality, origin: Point | null, active: boolean): void {
      const valid = !disposed && active && quality !== 'low' && origin && Number.isFinite(metres)
        && Object.hasOwn(MODEL_MANIFEST, 'track-atlas-' + trackId);
      if (!valid) { if (pending || installed) release(); unavailable = ''; return; }
      if (unavailable && unavailable !== trackId) unavailable = '';
      if ((installed && installed.id !== trackId) || (pending && pending.id !== trackId)) release();
      if (!installed && !pending && unavailable !== trackId) load(trackId);
      if (!installed) return;
      viewerMetres = metres;
      const plans = atlasPlans(trackId);
      let best = -1, nearest = Infinity;
      // One visible station, two material primitives at most. Between stations the detail layer is parked.
      for (let i = 0; i < plans.length; i++) {
        for (const p of plans[i]) {
          const delta = Math.abs(metres - p.metres);
          if (delta < nearest) { best = i; nearest = delta; }
        }
      }
      if (nearest > 300) best = -1;
      const key = best + ':' + Math.floor(metres / 45);
      if (placed && (placed.station !== best || Math.abs(placed.anchor.metres - metres) > 320)) placed = undefined;
      if (!placed && best !== -1 && key !== attempt) {
        attempt = key;
        placed = choose(trackId, best, plans[best], metres, origin);
      }
      root.visible = !!placed;
      if (!placed) return;
      const { station, anchor, ground, backdrop } = placed;
      for (let i = 0; i < installed.stations.length; i++) installed.stations[i].visible = i === station;
      const stage = installed.stations[station];
      stage.position.set(anchor.x - origin.x, backdrop ? ground : ground - origin.y, anchor.z - origin.z);
      stage.rotation.y = anchor.yaw;
      stage.scale.setScalar(stage.userData.fit * (quality === 'medium' ? .83 : 1));
    },
    /** The existing distant cone shifts behind the new rock/snow detail; no extra object or draw. */
    classicBackdropOffset(metres: number, lateral: number): number {
      if (!root.visible || !placed || (installed?.id !== 'canyon' && installed?.id !== 'aurora')) return lateral;
      const a = placed.anchor;
      if (Math.sign(lateral) !== a.side || Math.abs(metres - a.metres) > 48 || Math.abs(Math.abs(lateral) - a.lateral) > 23) return lateral;
      const t = Math.min(1, Math.max(0, (300 - Math.abs(viewerMetres - a.metres)) / 105));
      return lateral + a.side * 24 * (t * t * (3 - 2 * t));
    },
    dispose(): void {
      if (disposed) return;
      disposed = true; release();
      root.removeFromParent();
      void cache?.then(c => c.dispose()).catch(() => {});
    },
  };
}
