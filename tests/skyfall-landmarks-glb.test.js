// Skyfall Archipelago landmark kit: the shipped GLB against its node contract (assets-src/skyfall-landmarks/
// contract.json, written by build.py) and against the procedural parts it replaces on Medium/High. Every node is drawn
// with its procedural part's own matrix (src/courses/skyfall-kit.ts), so a node inside that part's envelope keeps the
// procedural footprint and its clearance from every lane.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { Box3, Vector3 } from 'three';
import { MODEL_MANIFEST } from '../src/model-manifest.ts';
import { SKYFALL_KIT_ID, SKYFALL_KIT_NODES, skyfallKitFrom } from '../src/courses/skyfall-kit.ts';
import { checkGlb, glbJson, parseGlb, summarize } from '../scripts/assets/check-glb.mjs';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url));
const contract = JSON.parse(read('assets-src/skyfall-landmarks/contract.json'));
const entry = MODEL_MANIFEST[SKYFALL_KIT_ID];
const CAPS = { sky_ring_105: 4200, sky_ring_84: 4200, sky_ring_69: 4200, checkpoint_ring: 2400, finish_ring: 2400, bridge_rib: 800,
  relic_pillar: 900, bridge_beam: 400, bridge_pylon: 400, bridge_socket: 240, bridge_cable: 120 };
const NAMES = Object.keys(CAPS);

/** Inside the procedural part (`slack` covers meshopt's 14-bit position grid of each node's box). */
const ENVELOPE = {
  ring: r => (p, s) => Math.hypot(p.x, p.y) <= r + 8 + s && Math.abs(p.z) <= 8.1 + s,         // TorusGeometry(r, 8) + rim torus
  gate: (p, s) => Math.hypot(p.x, p.y) >= 20.2 - s && Math.hypot(p.x, p.y) <= 23.8 + s && Math.abs(p.z) <= 1.8 + s,   // (22, 1.8)
  bridge_rib: (p, s) => Math.abs(p.x) <= 1.12 + s && p.y >= -0.12 - s && p.y <= 1.12 + s && Math.abs(p.z) <= 0.12 + s,
  relic_pillar: (p, s) => Math.abs(p.y) <= 0.5 + s && Math.hypot(p.x, p.z) <= 1 - 0.3 * (p.y + 0.5) + s,   // CylinderGeometry(0.7, 1, 1, 6)
  box: (p, s) => Math.abs(p.x) <= 0.5 + s && Math.abs(p.y) <= 0.5 + s && Math.abs(p.z) <= 0.5 + s,           // BoxGeometry(1, 1, 1)
};
const envelope = name => name.startsWith('sky_ring_') ? ENVELOPE.ring(Number(name.slice(9)))
  : name.endsWith('_ring') ? ENVELOPE.gate : ENVELOPE[name] ?? ENVELOPE.box;

const loaded = (async () => {
  const buffer = read(contract.glb);
  const gltf = await parseGlb(buffer);
  gltf.scene.updateMatrixWorld(true);
  return { buffer, gltf, json: glbJson(buffer) };
})();

function points(gltf, name) {
  const mesh = gltf.scene.getObjectByName(name), { position } = mesh.geometry.attributes;
  const list = Array.from({ length: position.count }, (_, i) => new Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld));
  const index = mesh.geometry.index;
  return { mesh, list, triangles: (index ?? position).count / 3, box: new Box3().setFromPoints(list) };
}

test('the manifest entry and the shipped GLB agree, inside the budgets', async () => {
  assert.ok(entry, 'skyfall-landmarks manifest entry');
  assert.equal(`public/${entry.url}`, contract.glb);
  assert.ok(existsSync(new URL(`../${contract.glb}`, import.meta.url)), `${contract.glb} is missing`);
  const { buffer } = await loaded;
  assert.deepEqual(checkGlb(await summarize(buffer), entry), []);
  assert.equal(createHash('sha256').update(buffer).digest('hex'), entry.glb.sha256);
  assert.equal(buffer.length, entry.glb.bytes);
  assert.equal(createHash('sha256').update(read(entry.source.master)).digest('hex'), entry.source.masterSha256);
  assert.equal(createHash('sha256').update(read(entry.source.script)).digest('hex'), entry.source.scriptSha256);
  assert.deepEqual(entry.nodes, NAMES);
  assert.deepEqual([...SKYFALL_KIT_NODES], NAMES, 'the runtime asks for exactly the shipped nodes');
  assert.deepEqual(entry.materials, [contract.material]);
});

test('eleven named mesh nodes and nothing else, under their caps and as the build measured them', async () => {
  const { gltf, json } = await loaded;
  assert.deepEqual(json.nodes.map(node => node.name).sort(), [...NAMES].sort());
  assert.deepEqual([json.cameras, json.animations, json.skins, json.extensions?.KHR_lights_punctual], [undefined, undefined, undefined, undefined]);
  assert.deepEqual(Object.keys(contract.nodes), NAMES);
  for (const name of NAMES) {
    const { mesh, triangles, box } = points(gltf, name), measured = contract.nodes[name];
    assert.ok(mesh?.isMesh, `${name} is one mesh`);
    assert.ok(triangles <= CAPS[name], `${name}: ${triangles} triangles, cap ${CAPS[name]}`);
    assert.equal(triangles, measured.triangles, `${name}: contract.json is stale`);
    const slack = 2e-4 * Math.max(...['x', 'y', 'z'].map(a => box.max[a] - box.min[a])) + 1e-3;
    for (const [k, axis] of ['x', 'y', 'z'].entries()) {
      assert.ok(Math.abs(box.min[axis] - measured.min[k]) <= slack, `${name} min ${axis}: ${box.min[axis]} vs ${measured.min[k]}`);
      assert.ok(Math.abs(box.max[axis] - measured.max[k]) <= slack, `${name} max ${axis}: ${box.max[axis]} vs ${measured.max[k]}`);
    }
  }
});

test('every node stays inside the procedural part it replaces, so footprint and lane clearance are unchanged', async () => {
  const { gltf } = await loaded;
  for (const name of NAMES) {
    const { list, box } = points(gltf, name), inside = envelope(name);
    const slack = 2e-4 * Math.max(...['x', 'y', 'z'].map(a => box.max[a] - box.min[a])) + 1e-3;
    const out = list.filter(p => !inside(p, slack));
    assert.equal(out.length, 0, `${name}: ${out.length} vertices outside, e.g. ${out[0]?.toArray().map(v => v.toFixed(3))}`);
  }
  // and the envelope rejects a piece that grew: a sky ring 1 m too wide fails
  assert.equal(ENVELOPE.ring(69)({ x: 78, y: 0, z: 0 }, 0.01), false);
});

test('one material on one KTX2 atlas with an emissive map: one program for the whole kit', async () => {
  const { buffer, gltf, json } = await loaded;
  const summary = await summarize(buffer);
  assert.deepEqual(summary.colorSpaceErrors, []);
  assert.ok(summary.maxTexturePx <= 2048, `${summary.maxTexturePx} px`);
  assert.deepEqual(json.materials.map(material => material.name), ['skyfall_landmarks']);
  assert.equal(new Set(NAMES.map(name => gltf.scene.getObjectByName(name).material.uuid)).size, 1);
  assert.ok(json.meshes.every(mesh => mesh.primitives.length === 1), 'one draw per node');
  const [material] = json.materials;
  assert.ok(material.emissiveTexture && material.normalTexture && material.occlusionTexture, 'emissive, normal and ORM slots');
  assert.ok(json.textures.every(texture => texture.extensions?.KHR_texture_basisu), 'KTX2 only');
  assert.ok(!material.alphaMode || material.alphaMode === 'OPAQUE');
});

test('the lamps stay under the course bloom threshold by colour, never by blowing out', () => {
  for (const [name, lamp] of Object.entries(contract.lamps)) {
    assert.ok(Math.max(...lamp.linear) <= 1, `${name}: ${lamp.linear}`);
    assert.ok(lamp.luminance < 1.65, `${name}: luminance ${lamp.luminance}`);
  }
});

test('the runtime reads every node of the shipped GLB', async () => {
  const { gltf } = await loaded;
  const kit = skyfallKitFrom(gltf.scene);
  assert.deepEqual([...kit.keys()], NAMES);
  for (const part of kit.values()) assert.ok(part.geometry.attributes.position.count > 0);
});
