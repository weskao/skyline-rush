import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Box3, Raycaster, Vector3 } from 'three';
import { parseGlb } from '../scripts/assets/check-glb.mjs';
import { layeredFaces } from './helpers/layered-faces.js';
import { TOKYO_MODEL } from '../src/model-manifest-tokyo.ts';
import { TOKYO_RAIL, tokyoPlacements } from '../src/tokyo-layout.ts';
import { TOKYO_BRANCH_LANE, TOKYO_SHORTCUTS } from '../src/tokyo-shortcuts.ts';

const source = async () => {
  const kit = (await parseGlb(readFileSync(new URL(`../public/${TOKYO_MODEL.url}`, import.meta.url)))).scene;
  kit.updateMatrixWorld(true);
  return kit;
};
const meshes = node => { const found = []; node.traverse(mesh => { if (mesh.isMesh) found.push(mesh); }); return found; };

test('the rail deck drives at 8.40-8.55 m unscaled across the lanes with nothing else above it', async () => {
  const span = (await source()).getObjectByName('rail_span');
  const parts = meshes(span), ray = new Raycaster(), down = new Vector3(0, -1, 0), point = new Vector3();
  let low = Infinity, high = -Infinity;
  for (let x = -12.5; x <= 12.5; x += .5) {
    for (let z = -13.9; z <= 13.9; z += .7) {
      ray.set(new Vector3(x, 20, z), down);
      const [hit] = ray.intersectObjects(parts, false);
      assert.ok(hit, `no deck under ${x}, ${z}`);
      low = Math.min(low, hit.point.y); high = Math.max(high, hit.point.y);
    }
  }
  assert.ok(low >= 8.399 && high <= 8.551, `drive surface ${low.toFixed(3)}-${high.toFixed(3)} m`);
  for (const mesh of parts) {
    const positions = mesh.geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      point.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld);
      if (Math.abs(point.x) <= 12.5) assert.ok(point.y <= 8.551, `rail_span rises to ${point.y} at x ${point.x}`);
    }
  }
});

test('both closed rail-deck ends carry a fascia from the soffit to the deck top, facing outward', async () => {
  const portal = new Box3().setFromObject((await source()).getObjectByName('rail_span_portal'));
  assert.ok(portal.min.x < -17 && portal.max.x > 17, 'the fascia spans deck and parapets');
  assert.ok(portal.min.y < 6.35 && portal.max.y > 8.39, `fascia ${portal.min.y}-${portal.max.y} m`);
  assert.ok(portal.min.z >= 14 && portal.max.z < 15, 'stands just outside the end span face');
  const rows = tokyoPlacements().filter(item => item.piece === 'rail_span_portal');
  assert.deepEqual(rows.map(item => [item.at, item.yaw ?? 0]), [[TOKYO_RAIL.from + 14, 0], [TOKYO_RAIL.to - 14, Math.PI]]);
});

test('each commuter car shows amber headlights at its head and red tail lights at its tail', async () => {
  const kit = await source();
  for (const name of ['commuter_car', 'commuter_car_medium']) {
    const lit = material => meshes(kit.getObjectByName(name)).filter(mesh => mesh.material.name === material)
      .map(mesh => new Box3().setFromObject(mesh));
    const [amber] = lit('Amber fixtures'), [red] = lit('Vermilion light');
    assert.ok(amber && red, name);
    // Kit +y (three -z) is the direction of travel.
    assert.ok(amber.min.z < -11.6 && red.max.z > 11.6, name);
    assert.ok(red.min.z > 11.5, `${name}: no red light away from the tail`);
  }
});

test('no commuter car face is layered over another one: the moving train never z-fights at any distance', async () => {
  // Trap: glass, stripes and end decals stood 1 mm off the body, and int16 quantization (0.36 mm steps) collapsed
  // them onto it, so the windows shimmered near and far. A same-facing face within 5 cm (24-bit depth at ~290 m)
  // of an overlapping one is a layer, not relief.
  const kit = await source();
  for (const name of ['commuter_car', 'commuter_car_medium']) {
    const layered = layeredFaces(meshes(kit.getObjectByName(name)));
    assert.deepEqual(layered.slice(0, 8), [], `${name}: ${layered.length} layered face pairs`);
  }
});

test('raised arrows mark the branch lane before both forks', async () => {
  const arrow = new Box3().setFromObject((await source()).getObjectByName('road_arrow'));
  assert.ok(arrow.max.y > .02 && arrow.max.y < .05, 'relief, not a floating quad');
  const rows = tokyoPlacements().filter(item => item.piece === 'road_arrow');
  for (const { from } of TOKYO_SHORTCUTS) {
    const before = rows.filter(item => item.at < from && item.at > from - 120);
    assert.equal(before.length, 2, `arrows before ${from}`);
    for (const item of before) assert.equal(item.lateral, TOKYO_BRANCH_LANE);
  }
});
