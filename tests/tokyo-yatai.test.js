import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Group, Matrix4, MeshBasicMaterial } from 'three';
import { parseGlb } from '../scripts/assets/check-glb.mjs';
import { TOKYO_YATAI_MODEL, TOKYO_STALLS, TOKYO_STALL_FAR } from '../src/tokyo-yatai-manifest.ts';
import { tokyoYataiPlan } from '../src/tokyo-yatai-plan.ts';
import { createTokyoYatai } from '../src/tokyo-yatai.ts';
import { tokyoLampGain } from '../src/world-tour-lighting.ts';

const load = async () => (await parseGlb(readFileSync(new URL(`../public/${TOKYO_YATAI_MODEL.url}`, import.meta.url)))).scene;
const plan = tokyoYataiPlan();
const instanced = layer => layer.root.children.filter(child => child.isInstancedMesh);
const ready = async () => { const layer = createTokyoYatai(); layer.attach(await load()); layer.show(true); return layer; };
// A car standing at a stall with another 170..500 m ahead: that one is drawn as its far node.
const stalls = plan.filter(item => item.far);
const busiest = stalls.find(a => stalls.some(b => b.at > a.at + 170 && b.at < a.at + 500)).at - 10;

test('one instanced pool per primitive of every node, none drawn until a window is streamed', async () => {
  const layer = await ready();
  const names = new Set(instanced(layer).map(mesh => mesh.name));
  for (const node of plan.map(item => item.node)) assert.ok(names.has(node), `no pool for ${node}`);
  for (const stall of TOKYO_STALLS) assert.ok(names.has(TOKYO_STALL_FAR[stall]), `no far pool for ${stall}`);
  assert.ok(instanced(layer).every(mesh => mesh.count === 0 && !mesh.visible));
  assert.deepEqual(layer.stats, { instances: 0, draws: 0, triangles: 0 });
  layer.detach();
});

test('streaming keeps every pool inside its buffer with finite poses and scales above zero', async () => {
  const layer = await ready();
  const matrix = new Matrix4();
  for (const quality of ['medium', 'high']) {
    for (let distance = 0; distance < 9200; distance += 97) {
      layer.stream(distance, quality);
      for (const mesh of instanced(layer)) {
        assert.ok(mesh.count <= mesh.instanceMatrix.count, `${mesh.name} overflows at ${distance}`);
        assert.equal(mesh.visible, mesh.count > 0);
        for (let i = 0; i < mesh.count; i++) {
          mesh.getMatrixAt(i, matrix);
          assert.ok(matrix.elements.every(Number.isFinite) && matrix.determinant() > 0, `${mesh.name} #${i} at ${distance}`);
        }
      }
    }
  }
  layer.detach();
});

test('High swaps a stall for its far node past the near band; Medium draws fewer stalls and no more triangles', async () => {
  const layer = await ready();
  layer.stream(busiest, 'high');
  const high = layer.stats;
  const counts = name => instanced(layer).find(mesh => mesh.name === name)?.count ?? 0;
  const far = TOKYO_STALLS.reduce((sum, stall) => sum + counts(TOKYO_STALL_FAR[stall]), 0);
  const near = TOKYO_STALLS.reduce((sum, stall) => sum + counts(stall), 0);
  assert.ok(near > 0 && far > 0, `near ${near} far ${far} at ${busiest}`);
  layer.stream(busiest, 'medium');
  const medium = layer.stats;
  assert.ok(medium.instances <= high.instances && medium.triangles <= high.triangles, JSON.stringify({ medium, high }));
  assert.ok(high.draws <= 30, `${high.draws} draws`);
  layer.detach();
});

test('the worst window on the course stays inside the kit triangle budget per tier', async () => {
  const layer = await ready();
  const worst = { medium: 0, high: 0 };
  for (const quality of Object.keys(worst)) {
    for (let distance = 0; distance < 9200; distance += 32) { layer.stream(distance, quality); worst[quality] = Math.max(worst[quality], layer.stats.triangles); }
  }
  assert.ok(worst.high <= 12_000 && worst.medium <= worst.high, JSON.stringify(worst));
  layer.detach();
});

test('a window is rewritten only when its cell or tier changes', async () => {
  const layer = await ready();
  layer.stream(busiest, 'high');
  const pool = instanced(layer).find(mesh => mesh.count > 0), version = pool.instanceMatrix.version;
  layer.stream(busiest + 1, 'high');
  assert.equal(pool.instanceMatrix.version, version, 'same cell rewrote the buffer');
  layer.stream(busiest + 400, 'high');
  assert.ok(pool.instanceMatrix.version > version || pool.count === 0, 'a new cell did not rewrite');
  layer.detach();
});

test('lamps read their baked corner colours and dim in daylight; plain materials stay lit', async () => {
  const layer = await ready();
  const lamps = instanced(layer).filter(mesh => mesh.material instanceof MeshBasicMaterial);
  assert.ok(lamps.length > 0 && lamps.every(mesh => mesh.material.vertexColors), 'lantern glow needs vertexColors');
  const lamp = lamps[0].material, night = lamp.color.getHex();
  layer.show(true, true);
  assert.notEqual(lamp.color.getHex(), night);
  assert.ok(Math.abs(tokyoLampGain(lamp.name, true) - .12) < 1e-9);
  layer.show(true, false);
  assert.equal(lamp.color.getHex(), night);
  layer.detach();
});

test('hidden and unattached layers draw nothing; detach is idempotent and empties the root', async () => {
  const empty = createTokyoYatai();
  empty.show(true);
  assert.equal(empty.active, false);
  empty.stream(busiest, 'high');
  assert.equal(empty.stats.draws, 0);
  const layer = await ready();
  layer.stream(busiest, 'high');
  layer.show(false);
  assert.equal(layer.root.visible, false);
  layer.detach();
  layer.detach();
  assert.equal(layer.root.children.length, 0);
  assert.equal(layer.active, false);
});

test('a kit missing a node throws at attach so the loader falls back', async () => {
  const layer = createTokyoYatai();
  assert.throws(() => layer.attach(new Group()), /Missing Tokyo yatai model/);
  assert.equal(layer.root.children.length, 0);
});

test('the Tokyo layer carries the props: drawn with the kit, hidden without it, gone on detach', async () => {
  const { createTokyoScenery } = await import('../src/tokyo-scenery.ts');
  const { TOKYO_MODEL } = await import('../src/model-manifest-tokyo.ts');
  const kit = (await parseGlb(readFileSync(new URL(`../public/${TOKYO_MODEL.url}`, import.meta.url)))).scene;
  const drawn = layer => { let count = 0; layer.root.traverse(o => { if (o.isInstancedMesh && o.name.startsWith('yatai_') && o.count > 0) count += o.count; }); return count; };
  const layer = createTokyoScenery();
  layer.attach(await load(), 'props');
  layer.show(true);
  assert.equal(layer.active, false, 'the host streams only an active layer');
  assert.equal(drawn(layer), 0, 'props alone (no Tokyo kit) must not draw');
  layer.attach(kit);
  layer.show(true);
  layer.stream(busiest, 'high', 0, 0);
  assert.ok(drawn(layer) > 0, 'props not drawn with the kit');
  layer.detach();
  assert.equal(drawn(layer), 0);
  assert.equal(layer.root.children.some(child => child.isInstancedMesh), false);
});
