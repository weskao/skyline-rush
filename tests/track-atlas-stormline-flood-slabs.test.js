import test from 'node:test';
import assert from 'node:assert/strict';
import { InstancedMesh, Matrix4, Mesh, Raycaster, Vector3 } from 'three';
import { createStormlineChunk } from '../src/courses/stormline-scenery.ts';
import { sampleStormlineRoad, stormlineRoadLength } from '../src/courses/stormline-course-graph.ts';
import { STORMLINE_MEGACITY } from '../src/courses/stormline-megacity.ts';

const STREETS = ['hairpin-west', 'north-arterial'], CHUNK = 240;
const widthOf = id => STORMLINE_MEGACITY.edges.find(edge => edge.id === id).width;
const chunks = (id, quality) => Array.from({ length: Math.ceil(stormlineRoadLength(id) / CHUNK) }, (_, i) =>
  createStormlineChunk(id, i * CHUNK, Math.min(stormlineRoadLength(id), (i + 1) * CHUNK), sampleStormlineRoad, quality));
const bankOf = (chunk, id) => chunk.group.getObjectByName(`stormline:deck-parapet:${id}`);
const drawn = group => { let n = 0; group.traverse(o => { if (o.visible && (o.isMesh || o.isLine)) n++; }); return n; };

// Every flat panel or lamp corner, in the road frame of the nearest station.
function corners(mesh, id, from, to) {
  const frames = [];
  for (let s = Math.max(0, from - 6); s <= to + 18; s += 1) frames.push({ s, f: sampleStormlineRoad(id, Math.min(s, stormlineRoadLength(id))) });
  const p = mesh.geometry.attributes.position, rows = [];
  for (let i = 0; i < p.count; i++) {
    let best = Infinity, hit;
    for (const row of frames) {
      const d = (row.f.point[0] - p.getX(i)) ** 2 + (row.f.point[2] - p.getZ(i)) ** 2;
      if (d < best) { best = d; hit = row; }
    }
    const { point, right } = hit.f;
    rows.push({ i, s: hit.s, y: p.getY(i) - point[1],
      x: (p.getX(i) - point[0]) * right[0] + (p.getZ(i) - point[2]) * right[2] });
  }
  return rows;
}

test('the streets after the flood channel keep a battered concrete bank beside the car', () => {
  const lanes = STORMLINE_MEGACITY.edges.flatMap(({ id, width }) => {
    const length = stormlineRoadLength(id), n = Math.ceil(length / 2);
    return Array.from({ length: n + 1 }, (_, i) => ({ id, s: length * i / n, reach: (width / 2 + 1.5) ** 2, p: sampleStormlineRoad(id, length * i / n).point }));
  });
  for (const id of STREETS) {
    const half = widthOf(id) / 2, length = stormlineRoadLength(id), tall = new Set(), low = new Set(), lamps = new Set();
    for (const [n, chunk] of chunks(id, 'medium').entries()) {
      const plain = createStormlineChunk(id, n * CHUNK, Math.min(length, (n + 1) * CHUNK), sampleStormlineRoad, 'low');
      try {
        const mesh = bankOf(chunk, id), rails = chunk.group.getObjectByName(`stormline:kerb-rails:${id}`);
        assert.ok(mesh instanceof Mesh && mesh.visible, `${id} chunk ${n}: the roadside is bare`);
        assert.equal(rails.visible, false, 'the bank takes over the rail draw');
        assert.ok(!mesh.material.transparent && mesh.material.depthWrite && !mesh.material.map);
        const { position, normal, color } = mesh.geometry.attributes;
        assert.ok(position.count === normal.count && position.count === color.count);
        assert.ok(mesh.geometry.index.count / 3 < 1900, `${id} chunk ${n}: ${mesh.geometry.index.count / 3} triangles`);
        const near = lanes.filter(({ id: other, s, p }) => {
          mesh.geometry.computeBoundingSphere();
          const { center, radius } = mesh.geometry.boundingSphere;
          return (p[0] - center.x) ** 2 + (p[2] - center.z) ** 2 < (radius + 30) ** 2 && (other !== id || s >= 0);
        });
        for (const { i, s, x, y } of corners(mesh, id, n * CHUNK, Math.min(length, (n + 1) * CHUNK))) {
          assert.ok(Math.abs(x) > half - .01, `${id} ${s}: ${x} is on the road`);
          assert.ok(Math.abs(x) < half + 8 && y < 4.7, `${id} ${s}: outside the bank envelope`);
          if (color.getX(i) > 1.5) lamps.add(`${x > 0 ? 'R' : 'L'}${Math.round((s - 6) / 24)}`);
          if (Math.abs(x) < half + 1.5) continue;
          const px = position.getX(i), pz = position.getZ(i);
          const lane = near.find(({ reach, p }) => (p[0] - px) ** 2 + (p[2] - pz) ** 2 < reach);
          assert.equal(lane, undefined, `${id} ${s}: the bank stands in ${lane?.id}`);
          if (y > 1) (x > 0 ? tall : low).add(Math.floor(s / 12));
        }
        assert.equal(bankOf(plain, id), undefined);
        assert.ok(plain.group.getObjectByName(`stormline:kerb-rails:${id}`).visible);
        const draws = drawn(chunk.group);
        chunk.setSubstationLow(true);
        assert.ok(rails.visible && !mesh.visible);
        assert.equal(drawn(chunk.group), draws, `${id} chunk ${n}: the bank adds a draw`);
      } finally { chunk.dispose(); plain.dispose(); }
    }
    for (let s = 12; s < length - 130; s += 12) {
      assert.ok([1, 2, 3, 4, 5, 6].some(k => tall.has(Math.floor(s / 12) + k)), `${id} ${s}: no right bank within 72 m`);
      assert.ok([1, 2, 3, 4, 5, 6].some(k => low.has(Math.floor(s / 12) + k)), `${id} ${s}: no left bank within 72 m`);
    }
    assert.ok(tall.size < length / 12 * .9 && low.size < length / 12 * .7, 'both banks stay broken in length');
    assert.ok(lamps.size > length / 24 * 1.8, `${id}: ${lamps.size} kerb lamps`);
  }
});

test('flood bank faces point outward, clear the towers and never hide the road ahead', () => {
  const eye = new Vector3(), ahead = new Vector3(), ray = new Raycaster(), matrix = new Matrix4();
  for (const id of STREETS) {
    const length = stormlineRoadLength(id), all = chunks(id, 'medium');
    try {
      const banks = all.map(chunk => bankOf(chunk, id));
      const solids = all.flatMap(({ group }) => {
        const found = [];
        group.updateMatrixWorld(true);
        group.traverse(o => {
          if (!(o instanceof InstancedMesh)) return;
          o.geometry.computeBoundingBox();
          for (let i = 0; i < o.count; i++) {
            o.getMatrixAt(i, matrix);
            found.push({ name: o.name, i, box: o.geometry.boundingBox.clone().applyMatrix4(matrix.premultiply(o.matrixWorld)) });
          }
        });
        return found;
      });
      for (const mesh of banks) {
        const p = mesh.geometry.attributes.position, normal = mesh.geometry.attributes.normal, index = mesh.geometry.index.array;
        const a = new Vector3(), b = new Vector3(), c = new Vector3(), n = new Vector3();
        for (let t = 0; t < index.length; t += 3) {
          a.fromBufferAttribute(p, index[t]); b.fromBufferAttribute(p, index[t + 1]); c.fromBufferAttribute(p, index[t + 2]);
          n.fromBufferAttribute(normal, index[t]);
          const face = b.clone().sub(a).cross(c.clone().sub(a));
          assert.ok(face.dot(n) > 0, `${id}: triangle ${t / 3} is wound against its normal`);
        }
        for (let i = 0; i < p.count; i += 4) {
          a.fromBufferAttribute(p, i);
          const solid = solids.find(item => item.box.containsPoint(a));
          assert.equal(solid, undefined, `${id}: the bank runs into ${solid?.name} ${solid?.i}`);
        }
      }
      for (let s = 30; s < length - 150; s += 30) for (const lane of [-9, 0, 9]) {
        const from = sampleStormlineRoad(id, Math.max(0, s - 9));
        eye.set(...from.point).addScaledVector(new Vector3(...from.right), lane).y += 2.6;
        for (const far of [60, 100, 140]) {
          const to = sampleStormlineRoad(id, s + far);
          ahead.set(...to.point).y += .4;
          const reach = eye.distanceTo(ahead);
          ray.set(eye, ahead.sub(eye).normalize()); ray.far = reach;
          const hit = ray.intersectObjects(banks)[0];
          assert.equal(hit, undefined, `${id} ${s} lane ${lane}: the bank hides the road ${far} m ahead`);
        }
      }
      // Closed panels: lids look up and nothing looks into the ground.
      const lids = banks[1].geometry.attributes.normal;
      assert.ok(Array.from({ length: lids.count }, (_, i) => lids.getY(i)).filter(y => y > .99).length >= 40);
      for (const { geometry: { attributes: { normal } } } of banks) assert.ok(Math.min(...Array.from({ length: normal.count }, (_, i) => normal.getY(i))) > -.05);
    } finally { for (const chunk of all) chunk.dispose(); }
  }
});

test('flood panels keep their stations when a stream window is cut elsewhere', () => {
  const key = (from, to) => {
    const chunk = createStormlineChunk('hairpin-west', from, to, sampleStormlineRoad, 'medium');
    const { position, normal } = bankOf(chunk, 'hairpin-west').geometry.attributes, rows = [];
    // Panel lids are the only faces that look straight up beyond the kerb wall.
    for (let i = 0; i < position.count; i++) {
      if (normal.getY(i) > .99 && position.getY(i) > 1.2) rows.push([position.getX(i), position.getY(i), position.getZ(i)].map(v => v.toFixed(3)).join());
    }
    chunk.dispose();
    return rows;
  };
  const whole = key(480, 960).sort(), cut = [...key(480, 612), ...key(612, 960)].sort();
  assert.ok(whole.length > 100);
  assert.deepEqual(cut, whole);
});
