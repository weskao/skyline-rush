// Tokyo residential lanes runtime: GLB pools streamed in a window, a procedural fallback for Low and failed loads.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, BoxGeometry, Color, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D } from 'three';
import { TOKYO_HOME_PIECES, TOKYO_HOMES_MODEL, TOKYO_YARD_PIECES, tokyoHomeMedium } from '../src/tokyo-homes-manifest.ts';
import { TOKYO_HOME_BOUNDS, tokyoHomesPlan } from '../src/tokyo-homes.ts';
import { createTokyoHomesLayer, TOKYO_HOMES_WINDOW } from '../src/tokyo-homes-layer.ts';
import { createTokyoPlacer } from '../src/tokyo-placement.ts';

const plan = tokyoHomesPlan();
const houses = new Set(TOKYO_HOME_PIECES);
const walls = new Set(['wall_block', 'wall_board', 'wall_gate', 'jp_wall', 'jp_wall_corner', 'jp_pillar', 'jp_gate']);
const inWindow = (item, distance, quality) => {
  const origin = Math.floor(distance / TOKYO_HOMES_WINDOW.cell) * TOKYO_HOMES_WINDOW.cell;
  return item.at >= origin - TOKYO_HOMES_WINDOW.back && item.at <= origin + TOKYO_HOMES_WINDOW.ahead[quality];
};

/** A stand-in for the shipped GLB: every manifest node holds a plain mesh and a lamp mesh. */
function fakeKit() {
  const source = new Group(), geometry = new BoxGeometry(1, 1, 1);
  const plain = new MeshStandardMaterial({ name: 'Street structure' });
  const lamp = new MeshStandardMaterial({ name: 'Amber fixtures', emissive: new Color('#ffaa55'), emissiveIntensity: 2 });
  for (const name of TOKYO_HOMES_MODEL.nodes) {
    const node = new Group(); node.name = name;
    const body = new Mesh(geometry, plain); body.position.set(.5, 1, 0);
    node.add(body, new Mesh(geometry, lamp));
    source.add(node);
  }
  let disposed = 0;
  geometry.addEventListener('dispose', () => disposed++);
  plain.addEventListener('dispose', () => disposed++);
  lamp.addEventListener('dispose', () => disposed++);
  return { source, lamp, borrowedDisposals: () => disposed };
}
const pools = (layer, name) => layer.root.children.filter(child => child.isInstancedMesh && child.name === name);

test('tokyo-homes-layer: the roadside scan fallback keeps its roof inside the scanned lot', () => {
  const distance = 1949, quality = 'low', layer = createTokyoHomesLayer(new Object3D());
  layer.update(true, quality, distance, false, false);
  const nearby = plan.items.filter(item => houses.has(item.piece) && inWindow(item, distance, quality));
  const [roof] = pools(layer, 'Tokyo homes fallback roofs');
  const [minX, minZ, maxX, maxZ] = TOKYO_HOME_BOUNDS.home_japanese;
  roof.geometry.computeBoundingBox();
  for (const [index, item] of nearby.entries()) {
    if (item.piece !== 'home_japanese') continue;
    const house = new Object3D(), matrix = new Matrix4();
    createTokyoPlacer()(house, item);
    roof.getMatrixAt(index, matrix);
    const bounds = new Box3().copy(roof.geometry.boundingBox).applyMatrix4(matrix.premultiply(house.matrix.invert()));
    assert.ok(bounds.min.x >= minX - .01 && bounds.max.x <= maxX + .01 && bounds.min.z >= minZ - .01 && bounds.max.z <= maxZ + .01);
  }
  layer.dispose();
});

test('tokyo-homes-layer: the fallback draws the plan on Low before any GLB, inside the streaming window', () => {
  const parent = new Object3D(), layer = createTokyoHomesLayer(parent);
  assert.equal(layer.root.parent, parent);
  assert.equal(layer.root.visible, false);
  assert.ok(pools(layer, 'Tokyo homes fallback bodies').length && pools(layer, 'Tokyo homes fallback roofs').length,
    'both fallback pools exist from creation, so the warmup compiles them');
  layer.update(true, 'low', 2000, false, false);
  assert.equal(layer.root.visible, true);
  const [bodies] = pools(layer, 'Tokyo homes fallback bodies'), [roofs] = pools(layer, 'Tokyo homes fallback roofs');
  const near = plan.items.filter(item => inWindow(item, 2000, 'low'));
  assert.equal(bodies.count, near.filter(item => houses.has(item.piece) || walls.has(item.piece)).length);
  assert.equal(roofs.count, near.filter(item => houses.has(item.piece)).length);
  assert.ok(roofs.count > 20, `${roofs.count} houses near 2,000 m`);
  layer.update(false, 'low', 2000, false, false);
  assert.equal(layer.root.visible, false);
  layer.dispose();
  assert.equal(layer.root.parent, null);
});

test('tokyo-homes-layer: the kit replaces the fallback on Medium+, with Medium houses on Medium', () => {
  const kit = fakeKit(), layer = createTokyoHomesLayer(new Object3D());
  layer.attach(kit.source);
  for (const quality of ['high', 'medium']) {
    layer.update(true, quality, 2400, false, true);
    assert.equal(pools(layer, 'Tokyo homes fallback bodies')[0].count, 0);
    assert.equal(pools(layer, 'Tokyo homes fallback roofs')[0].count, 0);
    const near = plan.items.filter(item => inWindow(item, 2400, quality));
    for (const piece of [...TOKYO_HOME_PIECES, ...TOKYO_YARD_PIECES]) {
      const want = near.filter(item => item.piece === piece).length;
      const drawn = houses.has(piece) && quality === 'medium' ? tokyoHomeMedium(piece) : piece;
      const meshes = pools(layer, drawn);
      assert.equal(meshes.length, 2, `${drawn}: one pool per source mesh`);
      for (const mesh of meshes) assert.equal(mesh.count, want, `${drawn} on ${quality}`);
      if (drawn !== piece) for (const mesh of pools(layer, piece)) assert.equal(mesh.count, 0, `${piece} hidden on Medium`);
    }
  }
  // The kit falls back when the look stops wanting it (Low) without detaching.
  layer.update(true, 'low', 2400, false, false);
  assert.ok(pools(layer, 'Tokyo homes fallback roofs')[0].count > 0);
  for (const mesh of pools(layer, 'home_flat')) assert.equal(mesh.count, 0);
  layer.dispose();
});

test('tokyo-homes-layer: kit instances stand where the Tokyo placer puts the plan', () => {
  const kit = fakeKit(), layer = createTokyoHomesLayer(new Object3D()), place = createTokyoPlacer(), dummy = new Object3D();
  kit.source.updateMatrixWorld(true);
  layer.attach(kit.source);
  layer.update(true, 'high', 1800, false, true);
  const item = plan.items.find(i => i.piece === 'home_kominka' && inWindow(i, 1800, 'high'));
  const index = plan.items.filter(i => i.piece === 'home_kominka' && inWindow(i, 1800, 'high')).indexOf(item);
  const [body] = pools(layer, 'home_kominka');
  place(dummy, item);
  const source = kit.source.getObjectByName('home_kominka').children[0];
  const want = new Matrix4().multiplyMatrices(dummy.matrix, source.matrixWorld), got = new Matrix4();
  body.getMatrixAt(index, got);
  got.elements.forEach((v, i) => assert.ok(Math.abs(v - want.elements[i]) < 1e-4, `element ${i}`));
  layer.dispose();
});

test('tokyo-homes-layer: lamps glow at night, dim in daylight, and enter the wet mirror', () => {
  const kit = fakeKit(), layer = createTokyoHomesLayer(new Object3D());
  layer.attach(kit.source);
  layer.update(true, 'high', 2000, false, true);
  const [, lamp] = pools(layer, 'home_flat');
  assert.ok(lamp.material instanceof MeshBasicMaterial);
  const night = lamp.material.color.r;
  assert.ok(Math.abs(night - kit.lamp.emissive.r * 2) < 1e-6);
  assert.ok(lamp.layers.mask > 1, 'reflect layer enabled');
  layer.update(true, 'high', 2000, true, true);
  assert.ok(Math.abs(lamp.material.color.r - night * .12) < 1e-6);
  layer.dispose();
});

test('tokyo-homes-layer: no pool overflows anywhere on the course, on any tier', () => {
  const kit = fakeKit(), layer = createTokyoHomesLayer(new Object3D());
  layer.attach(kit.source);
  for (const [quality, glb] of [['low', false], ['medium', true], ['high', true]]) {
    for (let distance = 0; distance <= 4200; distance += 13) {
      layer.update(true, quality, distance, false, glb);
      for (const mesh of layer.root.children) if (mesh.isInstancedMesh) assert.ok(mesh.count <= mesh.instanceMatrix.count, `${mesh.name} at ${distance}`);
    }
  }
  layer.dispose();
});

test('tokyo-homes-layer: detach frees only what the layer owns and brings the fallback back', () => {
  const kit = fakeKit(), layer = createTokyoHomesLayer(new Object3D());
  layer.attach(kit.source);
  layer.update(true, 'high', 2000, false, true);
  const [, lamp] = pools(layer, 'home_flat');
  let lampDisposed = false;
  lamp.material.addEventListener('dispose', () => { lampDisposed = true; });
  layer.detach();
  assert.ok(lampDisposed, 'owned lamp material disposed');
  assert.equal(kit.borrowedDisposals(), 0, 'borrowed GLB geometry and materials are never disposed');
  assert.deepEqual(layer.root.children.filter(c => c.isInstancedMesh).map(c => c.name).sort(),
    ['Tokyo homes fallback bodies', 'Tokyo homes fallback roofs']);
  layer.update(true, 'high', 2000, false, false);
  assert.ok(pools(layer, 'Tokyo homes fallback roofs')[0].count > 0);
  layer.attach(kit.source); // attach after detach (track switch back)
  layer.update(true, 'high', 2000, false, true);
  assert.ok(pools(layer, 'home_flat')[0].count > 0);
  layer.dispose();
  assert.equal(kit.borrowedDisposals(), 0);
});

test('tokyo-homes-layer: a missing node fails the attach so the loader keeps the fallback', () => {
  const kit = fakeKit(), layer = createTokyoHomesLayer(new Object3D());
  kit.source.remove(kit.source.getObjectByName('garden_pine'));
  assert.throws(() => layer.attach(kit.source), /garden_pine/);
  layer.detach();
  layer.update(true, 'high', 2000, false, false);
  assert.ok(pools(layer, 'Tokyo homes fallback roofs')[0].count > 0);
  assert.ok(layer.root.children.every(c => !c.isInstancedMesh || c.name.startsWith('Tokyo homes fallback')));
  layer.dispose();
});

test('tokyo-homes-layer: unchanged window, tier and mode upload nothing', () => {
  const layer = createTokyoHomesLayer(new Object3D());
  layer.update(true, 'low', 2000, false, false);
  const [bodies] = pools(layer, 'Tokyo homes fallback bodies');
  const version = bodies.instanceMatrix.version;
  layer.update(true, 'low', 2010, false, false);
  assert.equal(bodies.instanceMatrix.version, version);
  layer.dispose();
});

test('coast-assets draws the lanes under the tour scenery layer on authored Tokyo only, and removes them on dispose', async () => {
  const { createCoastAssets } = await import('../src/coast-assets.ts');
  const sceneryLayer = new Group(), noop = () => {};
  const road = new Mesh(new BoxGeometry(), new MeshStandardMaterial());
  const tour = { road, sceneryLayer, detailedLook: { attachKit: noop, detachKit: noop, show: noop, pave: noop, line: noop, marks: noop } };
  const assets = createCoastAssets({ scenery: { attachModel: noop, detachModel: noop }, cache: { load: () => new Promise(noop) }, tour });
  const lanes = () => sceneryLayer.getObjectByName('Tokyo residential lanes');
  assert.ok(lanes(), 'the layer hangs under the distance-anchored scenery');
  assets.update('tokyo', 'low', false, 'track', false, undefined, 2000);
  assert.equal(lanes().visible, true);
  assert.ok(lanes().getObjectByName('Tokyo homes fallback bodies').count > 0, 'Low draws the fallback houses');
  assets.update('tokyo', 'low', false, 'track', false, undefined, 2000, 7);
  assert.equal(lanes().visible, false, 'endless has no authored lanes');
  assets.update('coast', 'low', false, 'track', false, undefined, 2000);
  assert.equal(lanes().visible, false, 'other tracks hide it');
  assets.dispose();
  assert.equal(lanes(), undefined);
});
