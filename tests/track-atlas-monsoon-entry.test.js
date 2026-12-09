import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createMonsoonRuinsChunk } from '../src/courses/monsoon-ruins-scene.ts';
import { monsoonTerrainHeight, sampleMonsoonRoute } from '../src/courses/monsoon-ruins.ts';

const terrain = chunk => chunk.group.children.filter(o => o.name === 'monsoon-jungle-river-valley-terrain');
const baseCount = (from, to) => (Math.ceil((to - from) / 15) + 1) * 10;
const ornamentStations = [368, 736, 1104, 1564, 2208];
const ruinStations = Array.from({length:27}, (_,i)=>184+i*92);

test('Monsoon entry terraces bake grounded stone, hanging vines and foliage into the original shoulder draws', () => {
  const first = createMonsoonRuinsChunk({ from: 180, to: 400, quality: 'low' });
  const shifted = createMonsoonRuinsChunk({ from: 184, to: 396, quality: 'low' });
  const outside = createMonsoonRuinsChunk({ from: 2710, to: 2930, quality: 'low' });
  try {
    for (const [i, mesh] of terrain(first).entries()) {
      const side = i * 2 - 1, attr = mesh.geometry.getAttribute('position');
      const colors = mesh.geometry.getAttribute('color');
      const start = baseCount(180, 400);
      assert.equal(mesh.material.transparent, false);
      assert.equal(colors.count, attr.count);
      assert.ok(attr.count > start, 'the authored mesh is cached in the existing draw even on Low');
      // Two left walls (one recessed arch), one right wall; the recess is +40 triangles.
      assert.equal(mesh.geometry.index.count / 3 - 18 * 15, i === 0 ? 240 : 100);
      const again = terrain(shifted)[i].geometry.getAttribute('position').array.slice(baseCount(184, 396) * 3);
      assert.deepEqual(attr.array.slice(start * 3), again, 'ground dressing is independent of streaming windows');
      const reference = i === 0 ? [184, 368] : [276];
      let below = 0, above = 0, plant = 0, stone = 0;
      for (let n = start; n < attr.count; n++) {
        const point = new THREE.Vector3().fromBufferAttribute(attr, n);
        const anchor = reference.map(s => {
          const f = sampleMonsoonRoute('ground', s);
          return { s, start: new THREE.Vector3(...f.point), right: new THREE.Vector3(...f.right) };
        }).sort((a, b) => a.start.distanceToSquared(point) - b.start.distanceToSquared(point))[0];
        const lateral = point.clone().sub(anchor.start).dot(anchor.right);
        assert.ok(lateral * side > 17.5, 'geometry remains outside the 27 m driving ribbon');
        const height = point.y - monsoonTerrainHeight(anchor.s, lateral);
        if (height < -.25) below++;
        if (height > 2.2) above++;
        if (colors.getY(n) > colors.getX(n) * 1.6) plant++;
        if (Math.abs(colors.getY(n) - colors.getX(n)) < .07) stone++;
      }
      assert.ok(below && above && plant && stone, 'buried footing, raised ruins, stone and tropical greens');
    }
    assert.equal(terrain(first).length, 2);
    assert.ok(terrain(outside).every(m => m.geometry.getAttribute('position').count === baseCount(2710, 2930)));
    const road = first.group.getObjectByName('monsoon-course-mud-road');
    assert.equal(road.geometry.getAttribute('color'), undefined);
  } finally {
    first.dispose(); shifted.dispose(); outside.dispose();
  }
});

test('the entire dressed entry keeps both lane edges unobstructed across real 240 m streaming boundaries', () => {
  const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, -1, 0), 0, 9);
  let addedTriangles = 0, samples = 0;
  for (let from = 0; from < 2613; from += 240) {
    const to = from + 240, chunk = createMonsoonRuinsChunk({ from, to, quality: 'low' });
    try {
      const banks = terrain(chunk);
      const extra = banks.reduce((sum, bank) => sum + bank.geometry.index.count / 3 - 18 * 16, 0);
      const here = ruinStations.filter(s => s >= from && s < to);
      const portals = [144, 538, 806, 1310].filter(s => s >= from && s < to).length;
      const expected = here.length * 100 + here.filter(s => ornamentStations.includes(s)).length * 40 + portals * 148;
      assert.equal(extra, expected, `chunk ${from} has the intended solid walls and recessed entries`);
      assert.ok(extra <= 488);
      addedTriangles += extra;
      for (let s = from + .5; s < to; s += 4) {
        const f = sampleMonsoonRoute('ground', s);
        for (const lateral of [-13.3, -6.5, 0, 6.5, 13.3]) {
          ray.ray.origin.set(f.point[0] + f.right[0] * lateral, f.point[1] + 9.2,
            f.point[2] + f.right[2] * lateral);
          assert.deepEqual(ray.intersectObjects(banks, false), [], `bank above roadway at ${s}m, ${lateral}m`);
          samples++;
        }
      }
    } finally {
      chunk.dispose();
    }
  }
  assert.equal(addedTriangles, 3492);
  assert.equal(samples, 3300);
});
