// Skyfall landmark kit runtime: Medium and High draw the Blender kit in place of the procedural buildings with the
// procedural matrices; Low never draws it; the kit's cache-owned geometry and material survive chunk unloads.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createSkyfallWorld } from '../src/courses/skyfall-world.ts';
import { SKYFALL_KIT_NODES, createSkyfallKitLoader, skyfallKitFrom } from '../src/courses/skyfall-kit.ts';
import { createCourseRaceScene } from '../src/course-race-scene.ts';
import { SKYFALL_ARCHIPELAGO_ID, SKYFALL_ARCHIPELAGO_RACE } from '../src/courses/skyfall-archipelago-race.ts';
import { createCourseRuntime } from '../src/course-race.ts';

/** A stand-in GLB scene: one mesh per node, each with its own (dequantization-like) node transform. */
function fakeSource() {
  const root = new THREE.Group(), material = new THREE.MeshStandardMaterial({ name: 'skyfall_landmarks' });
  SKYFALL_KIT_NODES.forEach((name, i) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), material);
    mesh.name = name; mesh.position.set(i * .01, 0, 0); mesh.scale.setScalar(1 + i * .001);
    root.add(mesh);
  });
  return root;
}
const kitMeshes = group => { const out = []; group.traverse(o => { if (o.userData.skyfallKit) out.push(o); }); return out; };
// instance matrices are float32: compare to the float64 product within float32 precision
const near = (a, b) => a.elements.every((v, i) => Math.abs(v - b.elements[i]) <= 1e-6 * Math.max(1, Math.abs(b.elements[i])));

test('Medium and High draw each building as its kit node with the procedural matrices; the procedural part is hidden', () => {
  for (const quality of ['medium', 'high']) {
    const kit = skyfallKitFrom(fakeSource());
    const world = createSkyfallWorld(new THREE.Scene(), quality, kit);
    try {
      world.setFocus([{ edgeId: 'midway-one', localS: 660 }]);
      const parts = [];
      world.group.traverse(o => { if (o.userData.kitNode || o.userData.kitPieces) parts.push(o); });
      const names = new Set(parts.map(o => o.userData.kitNode ?? 'bridge'));
      for (const name of ['sky_ring_105', 'sky_ring_84', 'sky_ring_69', 'checkpoint_ring', 'bridge_rib', 'relic_pillar', 'bridge'])
        assert.ok(names.has(name), `${quality}: no procedural ${name}`);
      // The finish gantry owns the detailed skyline: no gold finish ring, procedural or kit, on Medium/High.
      assert.ok(!names.has('finish_ring'), `${quality}: the finish gantry needs no duplicate gold ring`);
      assert.ok(!world.group.getObjectByName('Skyfall kit finish_ring'), `${quality}: no kit finish ring is drawn`);
      for (const part of parts) {
        assert.equal(part.visible, false, `${quality}: ${part.name} still drawn under its kit node`);
        const mine = part.parent.children.filter(o => o.userData.skyfallKit);
        if (part.userData.kitPieces) {
          const pieces = part.userData.kitPieces;
          assert.equal(pieces.length, 81, 'every bridge box becomes a kit piece');
          for (const node of new Set(pieces.map(p => p.node))) {
            const mesh = mine.find(m => m.name === `Skyfall kit ${node}`);
            const own = pieces.filter(p => p.node === node), m = new THREE.Matrix4();
            assert.equal(mesh.count, own.length);
            own.forEach((p, i) => { mesh.getMatrixAt(i, m); assert.ok(near(m, p.matrix.clone().multiply(kit.get(node).local)), `${node} ${i}`); });
          }
          continue;
        }
        const mesh = mine.find(m => m.name === `Skyfall kit ${part.userData.kitNode}` && m.position.equals(part.position));
        assert.ok(mesh?.isInstancedMesh, `${quality}: ${part.userData.kitNode} has no kit mesh beside it`);
        assert.ok(mesh.quaternion.equals(part.quaternion) && mesh.scale.equals(part.scale));
        const local = kit.get(part.userData.kitNode).local, m = new THREE.Matrix4(), p = new THREE.Matrix4();
        assert.equal(mesh.count, part.isInstancedMesh ? part.count : 1);
        for (let i = 0; i < mesh.count; i++) {
          mesh.getMatrixAt(i, m);
          if (part.isInstancedMesh) part.getMatrixAt(i, p); else p.identity();
          assert.ok(near(m, p.multiply(local)), `${part.userData.kitNode} instance ${i}`);
        }
      }
    } finally { world.dispose(); }
  }
});

test('a ready kit does not allocate hidden procedural deck buffers; an unavailable kit still draws both deck meshes', () => {
  for (const quality of ['medium', 'high']) {
    for (const available of [true, false]) {
      const kit = available ? skyfallKitFrom(fakeSource()) : null;
      const world = createSkyfallWorld(new THREE.Scene(), quality, kit);
      try {
        for (let visit = 0; visit < 2; visit++) {
          world.setFocus([{ edgeId: 'midway-one', localS: 660 }]);
          const decks = [];
          world.group.traverse(o => { if (o.name === 'Skyfall cable-stayed deck structure') decks.push(o); });
          assert.equal(decks.length, 2);
          for (const deck of decks) {
            assert.equal(deck.visible, !available);
            if (available) {
              assert.equal(!!deck.geometry, false, 'the cached kit requires only placement matrices, not a hidden buffer');
              assert.equal(deck.userData.kitPieces.length, 81);
              assert.equal(deck.parent.children.filter(o => /^Skyfall kit bridge_(beam|pylon|socket|cable)$/.test(o.name)).length, 4);
            } else {
              assert.equal(deck.geometry.index.count / 3, 2556);
              assert.equal(deck.geometry.attributes.color.count, deck.geometry.attributes.position.count);
            }
          }
          world.setFocus([{ edgeId: 'c-air', localS: 400 }]);
        }
      } finally { world.dispose(); }
    }
  }
});

test('Low is unchanged: no kit mesh even when a kit is offered, every procedural building drawn', () => {
  const world = createSkyfallWorld(new THREE.Scene(), 'low', skyfallKitFrom(fakeSource()));
  try {
    world.setFocus([{ edgeId: 'midway-one', localS: 660 }]);
    assert.equal(kitMeshes(world.group).length, 0);
    world.group.traverse(o => { if (o.userData.kitNode || o.userData.kitPieces) assert.equal(o.visible, true, o.name); });
  } finally { world.dispose(); }
});

test('chunk unloads and world disposal free kit instance buffers only, never the cache-owned geometry or material', () => {
  const source = fakeSource(), kit = skyfallKitFrom(source);
  let freed = 0;
  for (const { geometry, material } of kit.values()) for (const r of [geometry, material]) r.addEventListener('dispose', () => freed++);
  const world = createSkyfallWorld(new THREE.Scene(), 'high', kit);
  world.setFocus([{ edgeId: 'midway-one', localS: 660 }]);
  let instances = 0;
  for (const mesh of kitMeshes(world.group)) mesh.addEventListener('dispose', () => instances++);
  const drawn = kitMeshes(world.group).length;
  world.setFocus([{ edgeId: 'c-air', localS: 400 }]);
  world.dispose();
  assert.equal(freed, 0, 'a kit geometry or material was disposed by the world');
  assert.equal(instances, drawn, 'every kit InstancedMesh releases its instance buffers');
});

test('the course scene holds GO while the kit loads on Medium/High, dresses the world once it lands, and keeps Low procedural', async () => {
  let resolve;
  const calls = [];
  const load = id => { calls.push(id); return new Promise(r => { resolve = r; }); };
  const scene = new THREE.Scene(), course = createCourseRaceScene(scene, load);
  const runtime = createCourseRuntime(SKYFALL_ARCHIPELAGO_RACE, [{ id: 'YOU', distance: 0, x: 0 }]);
  const race = { trackId: SKYFALL_ARCHIPELAGO_ID, elapsed: 0, course: runtime, phase: 'countdown' };
  try {
    assert.equal(course.pending(SKYFALL_ARCHIPELAGO_ID, 'low'), false, 'Low never asks for the kit');
    assert.deepEqual(calls, []);
    assert.equal(course.pending('coast', 'high'), false);
    assert.equal(course.pending(SKYFALL_ARCHIPELAGO_ID, 'high'), true);
    assert.equal(course.pending(SKYFALL_ARCHIPELAGO_ID, 'high'), true);
    assert.deepEqual(calls, ['skyfall-landmarks'], 'one fetch');
    let released = 0;
    resolve({ kind: 'model', id: 'skyfall-landmarks', instance: () => fakeSource(), release: () => released++ });
    await new Promise(r => setTimeout(r, 0));
    assert.equal(course.pending(SKYFALL_ARCHIPELAGO_ID, 'high'), false);
    assert.equal(course.update(race, 'high', 0), true, 'new kit materials: warm the shaders before GO');
    assert.ok(kitMeshes(scene).length > 0);
    assert.equal(course.update(race, 'high', 0), false);
    assert.equal(course.update(race, 'low', 0), false);
    assert.equal(kitMeshes(scene).length, 0, 'Low drops the kit');
    course.update({ ...race, trackId: 'coast' }, 'high', 0);
    assert.equal(released, 1, 'leaving Skyfall gives the GLB back to its cache');
  } finally { course.dispose(); }
});

test('a kit that lands mid-race waits for the race to end; a failed load keeps the procedural buildings', async () => {
  const runtime = createCourseRuntime(SKYFALL_ARCHIPELAGO_RACE, [{ id: 'YOU', distance: 0, x: 0 }]);
  const race = { trackId: SKYFALL_ARCHIPELAGO_ID, elapsed: 3, course: runtime, phase: 'racing' };
  const scene = new THREE.Scene();
  const late = createCourseRaceScene(scene, async () => ({ kind: 'model', id: 'skyfall-landmarks', instance: () => fakeSource(), release() {} }));
  try {
    late.update(race, 'medium', 3);
    await new Promise(r => setTimeout(r, 0));
    assert.equal(late.update(race, 'medium', 3), false);
    assert.equal(kitMeshes(scene).length, 0, 'no new material mid-race');
    assert.equal(late.update({ ...race, phase: 'finished' }, 'medium', 3), true);
    assert.ok(kitMeshes(scene).length > 0);
  } finally { late.dispose(); }
  const failed = createCourseRaceScene(new THREE.Scene(), async () => ({ kind: 'fallback', id: 'skyfall-landmarks', fallback: 'procedural-scenery', reason: 'missing' }));
  try {
    failed.pending(SKYFALL_ARCHIPELAGO_ID, 'high');
    await new Promise(r => setTimeout(r, 0));
    assert.equal(failed.pending(SKYFALL_ARCHIPELAGO_ID, 'high'), false, 'a failure does not hold the race');
    assert.equal(failed.update({ ...race, phase: 'countdown' }, 'high', 0), false);
  } finally { failed.dispose(); }
});

test('the kit loader drops a result that lands after release', async () => {
  let resolve, released = 0;
  const loader = createSkyfallKitLoader(() => new Promise(r => { resolve = r; }));
  loader.pending();
  loader.release();
  resolve({ kind: 'model', id: 'skyfall-landmarks', instance: () => fakeSource(), release: () => released++ });
  await new Promise(r => setTimeout(r, 0));
  assert.equal(loader.kit(), null);
  assert.equal(released, 1);
});
