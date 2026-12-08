import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { TOKYO_INFRA_BOXES, TOKYO_LENS_NODES, tokyoInfraCables, tokyoSignalPhase, tokyoStreetInfraPlan } from '../src/tokyo-street-infra-plan.ts';
import { TOKYO_INFRA_WINDOW, createTokyoStreetInfra, tokyoInfraWindow } from '../src/tokyo-street-infra.ts';
import { tokyoResidentialPoles } from '../src/tokyo-residential-poles.ts';

const bounds = JSON.parse(readFileSync(new URL('../assets-src/tokyo-street-infra/bounds.json', import.meta.url)));
const plan = tokyoStreetInfraPlan();
const NODES = Object.keys(bounds.nodes);

/** A stand-in for the parsed GLB: every node the kit ships, the bus shelter as a group of two meshes. */
function fakeGlb() {
  const root = new THREE.Group();
  for (const name of NODES) {
    const node = name === 'bus_shelter' ? new THREE.Group() : new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
    if (!node.isMesh) for (let i = 0; i < 2; i++) node.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial()));
    node.name = name;
    root.add(node);
  }
  return root;
}
const materials = [];
const material = (hex, glow) => { const made = new THREE.MeshStandardMaterial({ color: hex }); made.userData.glow = !!glow; materials.push(made); return made; };
function layer() {
  const parent = new THREE.Group(), infra = createTokyoStreetInfra(material);
  parent.add(infra.root);
  return { parent, infra };
}
const pools = (infra, mode) => infra.root.children.filter(mesh => mesh.isInstancedMesh && mesh.userData.mode === mode);
const drawn = (infra, mode) => pools(infra, mode).filter(mesh => mesh.visible && infra.root.visible).reduce((sum, mesh) => sum + mesh.count, 0);
const inWindow = (distance, quality, items = [...plan, ...tokyoResidentialPoles()]) => {
  const [from, to] = tokyoInfraWindow(distance, quality);
  return items.filter(item => item.at >= from && item.at <= to);
};

test('the fallback lens boxes are where the shipped GLB has its lenses', () => {
  for (const [node, { box }] of Object.entries(TOKYO_LENS_NODES)) {
    assert.deepEqual(box, [...bounds.nodes[node].min, ...bounds.nodes[node].max], node);
  }
  assert.deepEqual(Object.keys(TOKYO_LENS_NODES).sort(), NODES.filter(name => !(name in TOKYO_INFRA_BOXES)).sort());
});

test('Low draws the fallback boxes for every piece in the window, before any GLB', () => {
  const { infra } = layer();
  infra.update('tokyo', 1500, 'low', false, false);
  assert.equal(infra.root.visible, true);
  assert.equal(drawn(infra, 'glb'), 0);
  const items = inWindow(1500, 'low');
  const boxes = items.reduce((sum, item) => sum + TOKYO_INFRA_BOXES[item.piece].length, 0);
  const structure = pools(infra, 'fallback').filter(mesh => !mesh.userData.lens).reduce((sum, mesh) => sum + mesh.count, 0);
  assert.ok(items.length > 20, `${items.length} items near 1500 m`);
  assert.equal(structure, boxes);
  // Every lit material the fallback needs exists from construction, so the warm-up compiles it before GO.
  assert.ok(pools(infra, 'fallback').some(mesh => mesh.userData.lens) && pools(infra, 'fallback').every(mesh => mesh.material));
});

test('Medium and High draw the attached kit, and fall back on Low, detach or a failed attach', () => {
  const { infra } = layer();
  infra.attach(fakeGlb());
  for (const quality of ['medium', 'high']) {
    infra.update('tokyo', 1500, quality, false, false);
    const proxies = quality === 'medium' ? ['tactile_pad', 'guardrail_w', 'utility_pole', 'curve_mirror'] : [];
    assert.ok(pools(infra, 'fallback').every(mesh => !mesh.count || proxies.includes(mesh.userData.piece)), quality);
    const shelters = inWindow(1500, quality).filter(item => item.piece === 'bus_shelter').length;
    const shelterPools = pools(infra, 'glb').filter(mesh => mesh.userData.piece === 'bus_shelter');
    assert.equal(shelterPools.length, 2, 'one pool per mesh of a multi-mesh node');
    for (const mesh of shelterPools) assert.equal(mesh.count, shelters, quality);
    assert.ok(drawn(infra, 'glb') > 20, quality);
  }
  infra.update('tokyo', 1500, 'low', false, false);
  assert.equal(drawn(infra, 'glb'), 0);
  assert.ok(drawn(infra, 'fallback') > 0);
  infra.update('tokyo', 1500, 'high', false, false);
  infra.detach();
  infra.update('tokyo', 1500, 'high', false, false);
  assert.equal(pools(infra, 'glb').length, 0, 'detach frees the GLB pools');
  assert.ok(drawn(infra, 'fallback') > 0);
  const broken = fakeGlb(); broken.remove(broken.getObjectByName('utility_pole'));
  assert.throws(() => infra.attach(broken), /utility_pole/);
  assert.equal(pools(infra, 'glb').length, 0, 'a failed attach leaves no half kit');
});

test('pieces are placed on the road frame, only inside the window, rewritten per sector', () => {
  const { infra } = layer();
  infra.attach(fakeGlb());
  infra.update('tokyo', 2000, 'high', false, false);
  const poles = pools(infra, 'glb').find(mesh => mesh.userData.piece === 'utility_pole');
  assert.equal(poles.count, inWindow(2000, 'high').filter(item => item.piece === 'utility_pole').length);
  const version = poles.instanceMatrix.version;
  infra.update('tokyo', 2001, 'high', false, false);
  assert.equal(poles.instanceMatrix.version, version, 'no upload inside one sector');
  infra.update('tokyo', 2000 + TOKYO_INFRA_WINDOW.sector, 'high', false, false);
  assert.ok(poles.instanceMatrix.version > version);
  const matrix = new THREE.Matrix4(), p = new THREE.Vector3();
  for (let i = 0; i < poles.count; i++) {
    poles.getMatrixAt(i, matrix);
    p.setFromMatrixPosition(matrix);
    assert.ok([p.x, p.y, p.z].every(Number.isFinite) && p.length() > 0);
  }
});

test('Medium draws distant roadside detail as proxies and restores the GLB on approach', () => {
  const { infra } = layer();
  infra.attach(fakeGlb());
  const count = (mode, piece) => pools(infra, mode)
    .filter(mesh => mesh.userData.piece === piece).reduce((sum, mesh) => sum + mesh.count, 0);
  infra.update('tokyo', 0, 'medium', false, false);
  for (const piece of ['tactile_pad', 'guardrail_w', 'utility_pole', 'curve_mirror']) {
    const distant = inWindow(0, 'medium').filter(item => item.piece === piece).length;
    assert.ok(distant > 0, piece);
    assert.equal(count('glb', piece), 0, piece);
    assert.equal(count('fallback', piece), distant * TOKYO_INFRA_BOXES[piece].length, piece);
  }
  infra.update('tokyo', 600, 'medium', false, false);
  const crossing = inWindow(600, 'medium').filter(item => item.piece === 'tactile_pad').length;
  assert.ok(crossing > 0);
  assert.equal(count('glb', 'tactile_pad'), crossing);
  assert.equal(count('fallback', 'tactile_pad'), 0);
  infra.update('tokyo', 1200, 'medium', false, false);
  assert.equal(count('glb', 'curve_mirror'), 1, 'the wide proxy must not replace a shortcut mirror');
  assert.equal(count('fallback', 'curve_mirror'), 0);
  infra.update('tokyo', 0, 'high', false, false);
  assert.equal(count('glb', 'tactile_pad'), crossing);
  assert.equal(count('fallback', 'tactile_pad'), 0);
  infra.dispose();
});

test('the first left alley has one close-up drain and tubular railing draw only on High', () => {
  const { infra } = layer();
  const corner = plan.find(item => item.piece === 'corner_drain_guard');
  assert.ok(corner, 'missing continuous drain and tubular rail at the first left alley');
  assert.ok(corner.at > 618 && corner.at < 625 && corner.lateral < 0);
  assert.equal(bounds.nodes[corner.piece].draws, 1);
  const visible = () => infra.root.children.filter(mesh => mesh.userData.piece === corner.piece && mesh.visible && mesh.count);
  infra.attach(fakeGlb());
  for (const quality of ['medium', 'high', 'low', 'medium', 'high']) {
    infra.update('tokyo', 622, quality, false, false);
    assert.deepEqual(visible().map(mesh => mesh.count), quality === 'high' ? [1] : [], quality);
  }
  infra.update('tokyo', 2000, 'high', false, false);
  assert.deepEqual(visible(), []);
  infra.detach();
  infra.update('tokyo', 622, 'high', false, false);
  assert.deepEqual(visible(), []);
});

test('hidden off Tokyo and in Endless', () => {
  const { infra } = layer();
  infra.update('tokyo', 1500, 'high', true, false);
  assert.equal(infra.root.visible, false);
  infra.update('alpine', 1500, 'high', false, false);
  assert.equal(infra.root.visible, false);
  infra.update('tokyo', 1500, 'high', false, false);
  assert.equal(infra.root.visible, true);
});

test('only legal lamps are lit, on both tiers, and the lamps run on a clock that plays through the countdown', () => {
  for (const glb of [false, true]) {
    const { infra } = layer();
    if (glb) infra.attach(fakeGlb());
    const mode = glb ? 'glb' : 'fallback', phase = {};
    for (let frame = -90; frame < 46 * 30; frame++) {
      const time = frame / 30;
      infra.update('tokyo', 700, glb ? 'high' : 'low', false, false, time);
      tokyoSignalPhase(time, false, phase);
      const lit = new Set(pools(infra, mode).filter(mesh => mesh.userData.lens && mesh.visible && mesh.count).map(mesh => mesh.userData.lens));
      const expected = new Set([phase.vehicle, ...phase.walk === 'dark' ? [] : [phase.walk]]);
      assert.deepEqual(lit, expected, `${mode} at ${time.toFixed(2)} s`);
    }
  }
});

test('signal lenses follow countdown, paused redraws and GO on the scene clock', () => {
  const { infra } = layer();
  const lit = () => [...new Set(pools(infra, 'fallback').filter(mesh => mesh.userData.lens && mesh.visible && mesh.count).map(mesh => mesh.userData.lens))].sort();
  infra.update('tokyo', 700, 'low', false, false, -3);
  assert.deepEqual(lit(), ['red', 'walk']);
  infra.update('tokyo', 700, 'low', false, false, -3);
  assert.deepEqual(lit(), ['red', 'walk']);
  infra.update('tokyo', 700, 'low', false, false, -.01);
  assert.deepEqual(lit(), ['red', 'stop']);
  infra.update('tokyo', 700, 'low', false, false, 0);
  assert.deepEqual(lit(), ['green', 'stop']);
});

test('overhead wires hang between the poles on every tier, drawn as one line set', () => {
  const { infra } = layer();
  infra.update('tokyo', 1500, 'low', false, false);
  const wires = infra.root.children.filter(child => child.isLineSegments);
  assert.equal(wires.length, 1);
  assert.ok(wires[0].geometry.attributes.position.count > 1000);
  assert.equal(wires[0].material.color.getHexString(), '202630');
});

test('the residential lane adds two poles and four wire spans in the existing pools', () => {
  const { infra } = layer(), source = fakeGlb();
  infra.attach(source);
  const wires = infra.root.children.find(child => child.isLineSegments);
  assert.equal(wires.geometry.attributes.position.count - tokyoInfraCables(plan).flat().length, 4 * 12);
  for (const quality of ['low', 'medium', 'high']) {
    infra.update('tokyo', 1903, quality, false, false);
    const streetPoles = inWindow(1903, quality, plan).filter(item => item.piece === 'utility_pole').length;
    const [detailed] = pools(infra, 'glb').filter(mesh => mesh.userData.piece === 'utility_pole');
    const [shafts, crossarms] = pools(infra, 'fallback').filter(mesh => mesh.userData.piece === 'utility_pole');
    assert.equal(shafts.count, crossarms.count, quality);
    assert.equal(detailed.count + shafts.count, streetPoles + 2, quality);
  }
});

test('dispose leaves the parent and frees what the layer owns, never the GLB', () => {
  const { parent, infra } = layer();
  const source = fakeGlb();
  infra.attach(source);
  infra.update('tokyo', 1500, 'high', false, false);
  const meshes = pools(infra, 'glb'), disposed = [];
  for (const mesh of meshes) mesh.addEventListener('dispose', () => disposed.push(mesh));
  let freed = 0;
  source.traverse(node => node.isMesh && node.geometry.addEventListener('dispose', () => freed++));
  infra.dispose();
  assert.equal(parent.children.length, 0);
  assert.equal(disposed.length, meshes.length);
  assert.equal(freed, 0, 'the model cache owns the GLB geometry');
  infra.dispose(); // idempotent
});

test('the manifest entry pins the shipped GLB as check.mjs measured it, and the game registers it', async () => {
  const { TOKYO_INFRA_MODEL } = await import('../src/tokyo-street-infra-manifest.ts');
  const { MODEL_MANIFEST } = await import('../src/model-manifest.ts');
  assert.deepEqual([...TOKYO_INFRA_MODEL.nodes].sort(), [...NODES].sort());
  assert.deepEqual([...TOKYO_INFRA_MODEL.materials].sort(), [...bounds.materials].sort());
  assert.equal(TOKYO_INFRA_MODEL.glb.sha256, bounds.glbSha256);
  assert.equal(TOKYO_INFRA_MODEL.glb.bytes, bounds.bytes);
  assert.equal(TOKYO_INFRA_MODEL.source.masterSha256, bounds.sourceSha256);
  assert.deepEqual(TOKYO_INFRA_MODEL.budgets, bounds.budgets);
  assert.equal(MODEL_MANIFEST[TOKYO_INFRA_MODEL.id], TOKYO_INFRA_MODEL);
});
