import test from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, Raycaster, Vector3 } from 'three';
import { createStormlineChunk } from '../src/courses/stormline-scenery.ts';
import { sampleStormlineRoad, stormlineRoadLength } from '../src/courses/stormline-course-graph.ts';
import { STORMLINE_MEGACITY } from '../src/courses/stormline-megacity.ts';
import { BAY, stormlineServiceDecks } from '../src/courses/stormline-service-decks.ts';

const STREETS = ['downcity-s', 'hairpin-east'], CHUNK = 240;
const half = id => STORMLINE_MEGACITY.edges.find(edge => edge.id === id).width / 2;
const at = (id, s, x) => { const { point, right } = sampleStormlineRoad(id, s); return new Vector3(point[0] + right[0] * x, point[1], point[2] + right[2] * x); };
const build = (id, from, to, quality = 'high') => createStormlineChunk(id, from, to, sampleStormlineRoad, quality);
const wall = (chunk, id) => chunk.group.getObjectByName(`stormline:deck-parapet:${id}`);
const triangles = mesh => {
  const p = mesh.geometry.attributes.position, c = mesh.geometry.attributes.color, x = mesh.geometry.index;
  return Array.from({ length: x.count / 3 }, (_, i) => [0, 1, 2].map(k => {
    const n = x.getX(i * 3 + k);
    return [p.getX(n), p.getY(n), p.getZ(n), c.getX(n)].map(v => v.toFixed(3)).join();
  }).join('|'));
};

test('midcity streets have stacked decks on pier rows with service rooms, in the kerb wall draw', () => {
  for (const id of STREETS) {
    const length = stormlineRoadLength(id), bays = stormlineServiceDecks(id);
    assert.ok(bays.length * BAY > length * .4, `${id}: only ${bays.length} bays`);
    assert.ok(new Set(bays.map(b => b.side)).size === 2);
    assert.ok(bays.filter(b => b.tall).length > bays.length * .5, `${id}: most bays have both storeys`);
    for (let from = 0; from < length; from += CHUNK) {
      const to = Math.min(length, from + CHUNK), chunk = build(id, from, to), low = build(id, from, to, 'low');
      try {
        const mesh = wall(chunk, id), p = mesh.geometry.attributes.position, here = bays.filter(b => b.s >= from && b.s < to);
        assert.ok(!mesh.material.transparent && mesh.material.depthWrite);
        assert.ok(mesh.geometry.index.count / 3 < 1900, `${id} ${from}: ${mesh.geometry.index.count / 3} triangles`);
        assert.equal(wall(low, id), undefined);
        for (const { s, side, tall } of here) {
          const mid = at(id, s + BAY / 2, side * (half(id) + 11)), heights = [];
          for (let i = 0; i < p.count; i++) if ((p.getX(i) - mid.x) ** 2 + (p.getZ(i) - mid.z) ** 2 < 9 ** 2) heights.push(p.getY(i) - mid.y);
          assert.ok(heights.some(y => y < 0), `${id} ${s}: nothing stands on the ground`);
          assert.ok(heights.some(y => y > 5 && y < 6.2) && (!tall || heights.some(y => y > 10 && y < 11)), `${id} ${s}: two stacked slabs`);
          assert.ok(Math.max(...heights) < 11.2);
        }
      } finally { chunk.dispose(); low.dispose(); }
    }
  }
});

test('a deck never moves or doubles when the stream window is cut elsewhere', () => {
  for (const id of STREETS) {
    const cut = stormlineServiceDecks(id)[3].s + 5, parts = [build(id, 0, cut), build(id, cut, 720), build(id, 0, 720)];
    try {
      const [a, b, whole] = parts.map(chunk => triangles(wall(chunk, id)).filter(t => t.split('|').every(v => +v.split(',')[1] > 1.2)));
      assert.ok(whole.length > 100);
      assert.deepEqual([...a, ...b].sort(), whole.sort());
    } finally { parts.forEach(chunk => chunk.dispose()); }
  }
});

test('decks keep off every street, tower and shelter and never stand between the car and the bend ahead', () => {
  const roads = STORMLINE_MEGACITY.edges.flatMap(({ id, width }) => Array.from({ length: Math.ceil(stormlineRoadLength(id) / 4) },
    (_, i) => ({ id, s: i * 4, reach: width / 2 + 5, p: sampleStormlineRoad(id, i * 4).point })));
  const boxes = STORMLINE_MEGACITY.edges.flatMap(({ id }) => {
    const chunk = build(id, 0, stormlineRoadLength(id)), mesh = chunk.group.getObjectByName(`stormline:buildings:${id}`), rows = [];
    for (let i = 0; i < (mesh?.count ?? 0); i++) {
      const m = new Matrix4(); mesh.getMatrixAt(i, m);
      const size = new Vector3().setFromMatrixScale(m), pos = new Vector3().setFromMatrixPosition(m);
      if (pos.y - size.y / 2 < 11) rows.push({ pos, reach: Math.hypot(size.x, size.z) / 2, inv: m.invert(), size });
    }
    chunk.dispose(); return rows;
  });
  for (const id of STREETS) for (const { s, side } of stormlineServiceDecks(id)) {
    for (const along of [0, 4, 8, BAY]) for (const extra of [5.9, 9, 12, 16.2]) {
      const q = at(id, s + along, side * (half(id) + extra));
      for (const r of roads) if (r.id !== id || Math.abs(r.s - s) > 90)
        assert.ok((q.x - r.p[0]) ** 2 + (q.z - r.p[2]) ** 2 > r.reach ** 2, `${id} ${s}: on ${r.id} ${r.s}`);
      for (const b of boxes) if ((q.x - b.pos.x) ** 2 + (q.z - b.pos.z) ** 2 < b.reach ** 2) {
        const v = new Vector3(q.x, b.pos.y, q.z).applyMatrix4(b.inv);
        assert.ok(Math.abs(v.x) > .5 || Math.abs(v.z) > .5, `${id} ${s}: inside a building`);
      }
    }
    const front = at(id, s + BAY / 2, side * (half(id) + 6));
    for (let from = Math.max(0, s - 84); from < s; from += 6) {
      const a = at(id, from, 0), to = Math.min(stormlineRoadLength(id), from + 100), b = at(id, to, 0);
      const t = Math.min(1, Math.max(0, front.clone().sub(a).dot(b.clone().sub(a)) / b.clone().sub(a).lengthSq()));
      assert.ok(a.lerp(b, t).distanceTo(front) > 9, `${id} ${s}: hides the road ${to - from} m ahead of ${from}`);
    }
  }
});

test('no deck covers a roadside sign from the approaching car', () => {
  const ray = new Raycaster(), hidden = [];
  for (const id of STREETS) {
    const length = stormlineRoadLength(id), chunk = build(id, 0, length), decks = wall(chunk, id), signs = [];
    chunk.group.updateMatrixWorld(true);
    chunk.group.traverse(o => { if (o.name === `stormline:billboard:${id}`) signs.push(o); });
    assert.ok(signs.length > 1);
    for (const sign of signs) {
      let near = { d: Infinity };
      for (let s = 0; s < length; s += 4) { const d = at(id, s, 0).distanceTo(sign.position); if (d < near.d) near = { d, s }; }
      for (let back = 40; back <= 140; back += 20) {
        if (near.s < back) continue;
        const eye = at(id, near.s - back, 0); eye.y += 2.5;
        for (const x of [-5.5, 0, 5.5]) for (const y of [-3.2, 0, 3.2]) {
          const goal = new Vector3(x, y, 0).applyMatrix4(sign.matrixWorld), gap = goal.distanceTo(eye);
          ray.set(eye, goal.sub(eye).normalize()); ray.far = gap - 1;
          if (ray.intersectObject(decks, false).length) hidden.push(`${id} sign ${near.s} from ${back} m`);
        }
      }
    }
    chunk.dispose();
  }
  assert.deepEqual([...new Set(hidden)], []);
});
