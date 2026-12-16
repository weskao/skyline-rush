import { Box3, BoxGeometry, Color, CylinderGeometry, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial, Raycaster, Vector3, type BufferGeometry, type Intersection, type Scene } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ModelCache, ModelHandle } from './asset-model-loader.ts';
import { MODEL_MANIFEST } from './model-manifest.ts';
import { atlasPlans, type AtlasAnchor } from './track-atlas-placement.ts';
import { terrainHeight } from './world-tour-scenery.js';
import type { VfxQuality } from './vfx-settings.ts';

type Point = { x: number; y: number; z: number };
const separation = (anchor: AtlasAnchor, metres: number, origin: Point, graph: boolean) =>
  graph ? (anchor.x - origin.x) ** 2 + (anchor.y - origin.y) ** 2 + (anchor.z - origin.z) ** 2
    : (anchor.metres - metres) ** 2;
interface Request { id: string; controller: AbortController }
interface Installed { id: string; model: ModelHandle; stations: Group[]; prepare: (() => void)[]; rebasedGeometry: BufferGeometry[] }
interface Placed { station: number; anchor: AtlasAnchor; ground: number; backdrop: boolean }
interface Options {
  baseUrl: string;
  loadCache?: () => Promise<ModelCache>;
}

const localBackdrop = new Set(['canyon', 'aurora', 'taipei', 'cosmic']);
const earthTrim: Readonly<Record<string,string>> = { canyon: '#934f39', aurora: '#536579' };
const streetFooting: Readonly<Record<string,string>> = { taipei: '#42474b', cosmic: '#3b3d59' };
const bankFooting: Readonly<Record<string,string>> = { 'skyfall-archipelago': '#606f6b', 'volcanic-crown': '#2b2429' };

const ROUTE_BANK_RISE = 23;

/** Raise the street-facing body out of the road silhouette. Fuse its submerged
 * foundation into one existing opaque primitive, preserving material and draw budgets. */
function groundRaisedMesh(node: import('three').Object3D, extent: Vector3, center: Vector3, floor: number, color: string, fit: number, coastWall: boolean, routeBank: boolean, routeBankRise: number): BufferGeometry | null {
  let solid: Mesh | undefined;
  node.traverse(o => {
    const m = o as Mesh;
    if (solid || !m.isMesh || Array.isArray(m.material) || !(m.material instanceof MeshStandardMaterial)
      || m.material.emissive.getHex() !== 0 || !m.geometry.attributes.color) return;
    solid = m;
  });
  if (!solid) return null;
  const mesh = solid;
  const source = mesh.geometry.clone();
  const colorAttr = source.getAttribute('color');
  const depth = (coastWall ? 26 : routeBank ? routeBankRise + 3 : 6.15) / (.83 * fit);
  // Blender atlas vertices are aligned to their parent station. Map stage-local
  // footing geometry into this primitive's local frame before merging.
  node.updateMatrixWorld(true);
  const foot = coastWall ? new BoxGeometry(1,depth,.7) : new CylinderGeometry(.45,.51,depth,8);
  foot.scale(extent.x*.96, 1, extent.z*.96);
  foot.translate(center.x, floor + .025 - depth/2, center.z);
  foot.applyMatrix4(mesh.matrixWorld.clone().invert());
  const paint = new Color(color);
  const colors = (attr: { count: number; itemSize: number }, get: (row: number, channel: number) => number) => {
    const values = new Float32Array(attr.count * attr.itemSize);
    for (let i=0;i<attr.count;i++) for (let c=0;c<attr.itemSize;c++) values[i*attr.itemSize+c]=get(i,c);
    return new Float32BufferAttribute(values,attr.itemSize);
  };
  source.setAttribute('color', colors(colorAttr,(i,c)=>colorAttr.getComponent(i,c)));
  foot.deleteAttribute('uv');
  foot.setAttribute('color', colors({ count:foot.getAttribute('position').count,itemSize:colorAttr.itemSize },
    (_i,c)=>c===0?paint.r:c===1?paint.g:c===2?paint.b:1));
  const result = mergeGeometries([source,foot]);
  source.dispose(); foot.dispose();
  if (result) mesh.geometry=result;
  return result;
}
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
  let plinth: { geometry: CylinderGeometry; material: MeshStandardMaterial } | undefined;
  let placed: Placed | undefined, attemptStation = -1, attemptBand = -1, unavailable = '', disposed = false, viewerMetres = 0;

  function release(): void {
    pending?.controller.abort(); pending = undefined;
    root.clear();
    installed?.rebasedGeometry.forEach(g => g.dispose());
    installed?.model.release(); installed = undefined;
    placed = undefined; attemptStation = attemptBand = -1; root.visible = false;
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
        const stations = [], prepare: (() => void)[] = [], rebasedGeometry: BufferGeometry[] = [];
        const reject = (): void => { rebasedGeometry.forEach(g=>g.dispose()); model.release(); unavailable = id; };
        for (let i = 0; i < 4; i++) {
          const mesh = source.getObjectByName('station_' + i);
          if (!mesh) { reject(); return; }
          let primitives = 0, transparent = false;
          mesh.traverse(o => {
            const primitive = o as Mesh;
            if (!primitive.isMesh) return;
            for (const m of [primitive.material].flat()) { primitives++; transparent ||= m.transparent; }
          });
          if (!primitives || primitives > 2 || transparent) { reject(); return; }
          const stage = new Group();
          stage.name = 'Atlas station ' + i;
          // Off-screen kits keep their parsed source only. Merge nearby geometry on first use.
          prepare[i] = () => {
            delete prepare[i];
            bounds.setFromObject(mesh);
            bounds.getSize(size);
            bounds.getCenter(midpoint);
            if (!(size.x > 0 && size.y > 0 && size.z > 0) || !Number.isFinite(midpoint.y)) return;
            // Leave the cached geometry immutable. Each group carries its own scale and centered pivot.
            const fit = Math.min(1, 19 / Math.hypot(size.x,size.z));
            const coastWall = id === 'coastal' && i === 2, routeBank = Object.hasOwn(bankFooting,id);
            const supportColor = coastWall ? '#69717b' : streetFooting[id] ?? bankFooting[id];
            // This terrace sits below the upper road at the first Skyfall split.
            // Raise its existing merged footing enough to expose the landmark,
            // with the same three metres of burial at the smallest tier scale.
            const routeBankRise = id === 'skyfall-archipelago' && i === 1 ? 34 : ROUTE_BANK_RISE;
            if (supportColor) {
              const safe = groundRaisedMesh(mesh,size,midpoint,bounds.min.y,supportColor,fit,coastWall,routeBank,routeBankRise);
              if (safe) {
                rebasedGeometry.push(safe);
                stage.userData.streetFoot = !coastWall && !routeBank;
                stage.userData.coastWall = coastWall;
                stage.userData.routeBankRise = routeBank ? routeBankRise : 0;
              }
            }
            stage.add(mesh);
            mesh.position.x -= midpoint.x; mesh.position.y -= bounds.min.y; mesh.position.z -= midpoint.z;
            stage.userData.fit = fit;
            const color = earthTrim[id];
            if (color) {
              plinth ??= { geometry: new CylinderGeometry(.46, .52, 1, 8), material: new MeshStandardMaterial({ roughness: 1, flatShading: true }) };
              plinth.material.color.set(color);
              const footing = new Mesh(plinth.geometry, plinth.material);
              footing.name = 'Rock footing to backdrop ground';
              footing.scale.set(size.x,1,size.z);
              stage.add(footing);
              stage.userData.footing = footing;
            }
          };
          stage.visible = false;
          stations.push(stage);
        }
        for (const stage of stations) root.add(stage);
        installed = { id, model, stations, prepare, rebasedGeometry };
      })
      .catch(() => {
        if (pending !== request || disposed) return;
        pending = undefined;
        unavailable = id; // keep procedural scenery playable for this visit; retry next visit
      });
  }

  function choose(id: string, station: number, candidates: readonly AtlasAnchor[], metres: number, origin: Point, graph: boolean): Placed | undefined {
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
      if (separation(anchor, metres, origin, graph) > 320 ** 2) continue;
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
    update(trackId: string, metres: number, quality: VfxQuality, origin: Point | null, active: boolean, graph = false): void {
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
          const delta = separation(p, metres, origin, graph);
          if (delta < nearest) { best = i; nearest = delta; }
        }
      }
      if (nearest > 300 ** 2) best = -1;
      const band = Math.floor(metres / 45);
      if (placed && (placed.station !== best || separation(placed.anchor, metres, origin, graph) > 320 ** 2)) placed = undefined;
      if (!placed && best !== -1 && (best !== attemptStation || band !== attemptBand)) {
        attemptStation = best; attemptBand = band;
        placed = choose(trackId, best, plans[best], metres, origin, graph);
      }
      root.visible = !!placed;
      if (!placed) return;
      const { station, anchor, ground, backdrop } = placed;
      for (let i = 0; i < installed.stations.length; i++) installed.stations[i].visible = i === station;
      const stage = installed.stations[station];
      installed.prepare[station]?.();
      if (!stage.children.length) { root.visible = false; return; }
      const scale = stage.userData.fit * (quality === 'medium' ? .83 : 1), footing = stage.userData.footing as Mesh | undefined;
      let y = backdrop ? stage.userData.streetFoot ? -.4 : ground : ground - origin.y;
      if (stage.userData.coastWall) y = Math.max(y, anchor.y - origin.y - 1.25);
      if (stage.userData.routeBankRise) y = Math.max(y, Math.min(y + stage.userData.routeBankRise, anchor.y - origin.y - .85));
      if (footing) {
        // The old Canyon/Aurora backdrop is a plane at -6 m. Seat the visible roadside
        // kit nearer the shoulder on a recessed rock plinth; don't float it above that plane.
        y = Math.max(ground + 1, Math.min(3, anchor.y - origin.y - .5));
        const height = (y - ground) / scale;
        footing.scale.y = height;
        footing.position.y = -height / 2;
      }
      stage.position.set(anchor.x - origin.x, y, anchor.z - origin.z);
      stage.rotation.y = anchor.yaw;
      stage.scale.setScalar(scale);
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
      plinth?.geometry.dispose(); plinth?.material.dispose();
      void cache?.then(c => c.dispose()).catch(() => {});
    },
  };
}
