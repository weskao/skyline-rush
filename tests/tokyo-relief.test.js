import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Box3, Raycaster, Vector3 } from 'three';
import { parseGlb } from '../scripts/assets/check-glb.mjs';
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

// Area two same-facing triangles share once projected onto their (near-)common plane: Sutherland-Hodgman clip.
function sharedArea(a, b, normal) {
  const u = new Vector3().crossVectors(normal, Math.abs(normal.x) < .9 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0)).normalize();
  const v = new Vector3().crossVectors(normal, u);
  const flat = tri => tri.map(p => [p.dot(u), p.dot(v)]);
  let poly = flat(a);
  const clip = flat(b);
  for (let i = 0; i < 3 && poly.length; i++) {
    const [ax, ay] = clip[i], [bx, by] = clip[(i + 1) % 3];
    const side = ([x, y]) => (bx - ax) * (y - ay) - (by - ay) * (x - ax);
    const next = [];
    for (let j = 0; j < poly.length; j++) {
      const p = poly[j], q = poly[(j + 1) % poly.length], sp = side(p), sq = side(q);
      if (sp >= 0) next.push(p);
      if (sp * sq < 0) { const t = sp / (sp - sq); next.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]); }
    }
    poly = next;
  }
  let area = 0;
  for (let i = 0; i < poly.length; i++) { const [x0, y0] = poly[i], [x1, y1] = poly[(i + 1) % poly.length]; area += x0 * y1 - x1 * y0; }
  return Math.abs(area) / 2;
}

test('no commuter car face is layered over another one: the moving train never z-fights at any distance', async () => {
  // Trap: glass, stripes and end decals stood 1 mm off the body, and int16 quantization (0.36 mm steps) collapsed
  // them onto it, so the windows shimmered near and far. A same-facing face within 5 cm (24-bit depth at ~290 m)
  // of an overlapping one is a layer, not relief.
  const kit = await source();
  for (const name of ['commuter_car', 'commuter_car_medium']) {
    const tris = [];
    for (const mesh of meshes(kit.getObjectByName(name))) {
      const position = mesh.geometry.attributes.position, index = mesh.geometry.index;
      for (let i = 0; i < index.count; i += 3) {
        const tri = [0, 1, 2].map(k => new Vector3().fromBufferAttribute(position, index.getX(i + k)).applyMatrix4(mesh.matrixWorld));
        const normal = new Vector3().crossVectors(tri[1].clone().sub(tri[0]), tri[2].clone().sub(tri[0]));
        if (normal.length() < 1e-8) continue;
        normal.normalize();
        tris.push({ tri, normal, offset: normal.dot(tri[0]) });
      }
    }
    const layered = [];
    for (let i = 0; i < tris.length; i++) {
      for (let j = i + 1; j < tris.length; j++) {
        const a = tris[i], b = tris[j];
        if (a.normal.dot(b.normal) < .999 || Math.abs(a.offset - b.offset) > .05) continue;
        if (sharedArea(a.tri, b.tri, a.normal) > 1e-4) layered.push(`${a.tri[0].toArray().map(n => n.toFixed(3))} / gap ${Math.abs(a.offset - b.offset).toFixed(4)} m`);
      }
    }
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
