import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, Scene, Vector3 } from 'three';
import { createCanyonEscarpment } from '../src/canyon-escarpment.ts';
import { classicRoadRoute } from '../src/classic-road-routes.ts';

const road = classicRoadRoute('canyon');
const lanes = Array.from({ length: 1001 }, (_, i) => road.point(3600 + i * 2));
const screeOf = scene => scene.children[0]?.children.find(mesh => mesh.name === 'Canyon fallen rock');
/** Every drawn stone: its station, side, distance from the road centre, foot and top above the road there. */
function stones(scree) {
  const matrix = new Matrix4(), v = new Vector3(), p = scree.geometry.getAttribute('position');
  return Array.from({ length: scree.count }, (_, slot) => {
    scree.getMatrixAt(slot, matrix);
    const points = Array.from({ length: p.count }, (_, i) => v.fromBufferAttribute(p, i).applyMatrix4(matrix).toArray());
    const [x, , z] = v.setFromMatrixPosition(matrix).toArray();
    let near = 0, best = Infinity;
    for (const [i, [a, b]] of lanes.entries()) { const d = (a - x) ** 2 + (b - z) ** 2; if (d < best) { best = d; near = i; } }
    const metres = 3600 + near * 2, [rx, rz] = road.point(metres, 1), [cx, cz] = lanes[near], y = road.elevation(metres);
    return { metres, side: Math.sign((x - cx) * (rx - cx) + (z - cz) * (rz - cz)), lateral: Math.sqrt(best),
      foot: Math.max(...points.slice(0, 6).map(q => q[1])) - y, top: Math.max(...points.map(q => q[1])) - y, points };
  });
}

test('fallen rock lies along the foot of both walls after the landing', () => {
  const scene = new Scene(), cliff = createCanyonEscarpment(scene);
  try {
    for (const quality of ['medium', 'high']) {
      cliff.update(road, 4500, quality);
      const scree = screeOf(scene);
      assert.ok(scree?.visible, `${quality} has fallen rock`);
      const all = stones(scree);
      for (const [side, last] of [[-1, 5100], [1, 4980]]) for (let s = 4140; s < last; s += 60) {
        const here = all.filter(stone => stone.side === side && stone.metres >= s && stone.metres < s + 60);
        assert.ok(here.length >= (quality === 'high' ? 3 : 1), `${quality} ${side} ${s}: ${here.length} stones`);
      }
      for (const { metres, lateral, foot, top, points } of all) {
        assert.ok(foot < -6.4, `the foot at ${metres} m is under the sand: ${foot}`);
        // Seen over the kerb by the chase camera, 4.5 m above the road.
        assert.ok(top > 4.5 - 3.74 * lateral / 12.4 + .5, `the stone at ${metres} m shows over the kerb: ${top}`);
        assert.ok(lanes.every(([x, z]) => points.every(q => (x - q[0]) ** 2 + (z - q[2]) ** 2 > 17 ** 2)), `${metres} m clears the road`);
      }
    }
  } finally { cliff.dispose(); }
});

test('the fallen rock shares the wall material, is one small batch and leaves Low and the other stretches as they were', () => {
  const scene = new Scene(), cliff = createCanyonEscarpment(scene);
  try {
    cliff.update(road, 4500, 'high');
    const wall = scene.children[0], scree = screeOf(scene), triangles = () => scree.count * scree.geometry.index.count / 3;
    assert.equal(scree.material, wall.material);
    assert.ok(triangles() < 6000, `${triangles()} triangles`);
    const high = triangles();
    cliff.update(road, 4500, 'medium');
    assert.ok(triangles() <= high / 2 + 40, 'Medium draws half');
    cliff.update(road, 4500, 'low');
    assert.equal(scree.visible, false);
    for (const away of [2000, 3000, 5400, 8000]) { cliff.update(road, away, 'high'); assert.equal(scree.visible, false, `${away} m`); }
    let freed = 0; scree.geometry.addEventListener('dispose', () => freed++);
    cliff.dispose();
    assert.equal(freed, 1);
    assert.equal(scene.children.length, 0);
  } finally { cliff.dispose(); }
});
