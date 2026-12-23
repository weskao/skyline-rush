import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { VOLCANIC_CROWN_EDGES, sampleVolcanicRoute } from '../src/courses/volcanic-crown.ts';
import { createVolcanicCrownChunk } from '../src/courses/volcanic-crown-scene.ts';

const VENTED = [1, 2].map(i => ['ground-2', i]).concat([1, 2, 3, 4].map(i => ['ground-3', i]));

test('steam vents go on before and after the gallery, each on its own rock mouth beside the road', () => {
  for (const [edge, index] of VENTED) {
    const chunk = createVolcanicCrownChunk(edge, index, 'high'), at = `${edge} ${index}`;
    try {
      const steam = chunk.group.getObjectByName('volcanic-gallery-steam');
      assert.ok(steam, `${at}: no steam`);
      assert.equal(chunk.group.getObjectByName('heat-shimmer'), undefined, `${at}: replaces the heat card, adds no pass`);
      const bed = chunk.group.getObjectByName('basalt-road-foundation'), p = steam.geometry.attributes.position;
      const half = VOLCANIC_CROWN_EDGES.find(e => e.id === edge).width / 2, ray = new THREE.Raycaster();
      assert.equal(p.count, 8, `${at}: two vents`);
      for (let i = 0; i < p.count; i += 4) {
        const foot = new THREE.Vector3().fromBufferAttribute(p, i).lerp(new THREE.Vector3().fromBufferAttribute(p, i + 1), .5);
        // The rim stands around the foot of the plume: rock within 1.6 m on both sides, no higher than 2.6 m over the road.
        let near = Infinity, road = 0;
        for (let s = index * 240; s < index * 240 + 240; s += 2) {
          const f = sampleVolcanicRoute(edge, s), gap = Math.hypot(f.point[0] - foot.x, f.point[2] - foot.z);
          if (gap < near) { near = gap; road = f.point[1]; }
        }
        assert.ok(near > half + 5 && near < half + 9, `${at}: vent ${near - half} m from the kerb`);
        for (const dx of [-1.25, 1.25]) {
          ray.set(foot.clone().add(new THREE.Vector3(dx, 6, 0)), new THREE.Vector3(0, -1, 0));
          const hit = ray.intersectObject(bed, false)[0];
          assert.ok(hit && Math.abs(hit.point.y - foot.y) < 1.2, `${at}: the plume has no rock mouth`);
          assert.ok(hit.point.y - road < 2.6, `${at}: rock ${hit.point.y - road} m over the road`);
        }
      }
      chunk.update(12, true); assert.equal(steam.visible, false, 'reduced motion shows no steam');
    } finally { chunk.dispose(); }
  }
});

test('Low draws none of the added rock, and is culled as if it were not there', () => {
  let smaller = 0;
  for (const [edge, index] of [...VENTED, ['ground-6', 3], ['ground-9', 2]]) {
    const chunk = createVolcanicCrownChunk(edge, index, 'medium');
    try {
      const bed = chunk.group.getObjectByName('basalt-road-foundation').geometry, river = chunk.group.getObjectByName('lava-river').geometry;
      chunk.update(0, false, false, 'low');
      assert.equal(bed.drawRange.count, bed.userData.stock, `${edge} ${index}`);
      assert.equal(river.drawRange.count, river.userData.stock);
      const low = [bed, river].map(g => g.boundingSphere.radius);
      chunk.update(0, false, true, 'high');
      assert.ok(bed.drawRange.count >= bed.index.count);
      assert.ok(river.drawRange.count >= river.index.count);
      for (const [n, g] of [bed, river].entries()) {
        const full = g.boundingSphere, at = new THREE.Vector3();
        for (let v = 0; v < g.attributes.position.count; v++)
          assert.ok(full.containsPoint(at.fromBufferAttribute(g.attributes.position, v).lerp(full.center, 1e-5)), 'nothing drawn is culled');
        assert.ok(low[n] <= full.radius, 'Low is culled by what it draws');
        if (low[n] < full.radius - 1) smaller++;
      }
    } finally { chunk.dispose(); }
  }
  assert.ok(smaller > 3, 'the added rock never widens the Low bounds');
});
