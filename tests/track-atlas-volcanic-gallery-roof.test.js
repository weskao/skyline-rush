import assert from 'node:assert/strict';
import test from 'node:test';
import { Mesh, Raycaster, Vector3 } from 'three';
import { createVolcanicCrownChunk } from '../src/courses/volcanic-crown-scene.ts';
import { sampleVolcanicRoute, VOLCANIC_CROWN_EDGES } from '../src/courses/volcanic-crown.ts';

const EDGE = 'ground-2', half = VOLCANIC_CROWN_EDGES.find(e => e.id === EDGE).width / 2;
const spot = (s, lateral, height) => {
  const f = sampleVolcanicRoute(EDGE, s);
  return { at: new Vector3(...f.point).addScaledVector(new Vector3(...f.right), lateral)
    .addScaledVector(new Vector3(...f.up), height), f };
};
const walls = chunks => chunks.flatMap(c => c.group.children.filter(o => o.name.endsWith('-terrain')));

test('the steam gallery is closed by one rock roof high above the flight limit, in the shoulder draw it already had', () => {
  const chunks = [4, 5, 6, 7].map(i => createVolcanicCrownChunk(EDGE, i, 'high'));
  const low = createVolcanicCrownChunk(EDGE, 5, 'low');
  const ray = new Raycaster();
  try {
    const rock = walls(chunks);
    for (let s = 965; s < 1755; s += 11) for (const lane of [-half, 0, half]) {
      const { at, f } = spot(s, lane, 1);
      ray.set(at, new Vector3(...f.up));
      const hit = ray.intersectObjects(rock)[0];
      assert.ok(hit, `open sky at ${s} m, lateral ${lane}`);
      assert.ok(hit.distance > 29.2 && hit.distance < 42, `roof ${hit.distance} m above ${s} m`);
    }
    // From the chase eye the rock must fill the view above the road, not only the zenith.
    let open = 0, rays = 0;
    for (const s of [1010, 1100, 1190, 1280, 1370, 1460]) for (const yaw of [-.35, -.2, 0, .2]) for (const pitch of [.16, .26, .38]) {
      const { at, f } = spot(s, 0, 2.5);
      ray.set(at, new Vector3(...f.forward).multiplyScalar(Math.cos(yaw)).addScaledVector(new Vector3(...f.right), Math.sin(yaw))
        .addScaledVector(new Vector3(...f.up), Math.tan(pitch)).normalize());
      rays++; if (!ray.intersectObjects(rock).length) open++;
    }
    assert.equal(open, 0, `${open} of ${rays} views still end in the sky`);
    for (const chunk of [...chunks, low]) {
      const parts = chunk.group.children.filter(o => o.name.endsWith('-terrain'));
      assert.equal(parts.length, 2, 'no roof draw of its own');
      for (const part of parts) {
        assert.ok(part instanceof Mesh && !part.material.transparent);
        assert.ok(part.geometry.getAttribute('position').count / 3 < 900);
      }
    }
    const { at, f } = spot(1300, 0, 1);
    ray.set(at, new Vector3(...f.up));
    assert.ok(ray.intersectObjects(walls([low])).length, 'the solid silhouette is the same on every tier');
  } finally { [...chunks, low].forEach(c => c.dispose()); }
});

test('no triangle of the gallery shoulders has zero area', () => {
  const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
  for (const i of [4, 5, 6, 7]) {
    const chunk = createVolcanicCrownChunk(EDGE, i, 'high');
    try {
      for (const { name, geometry } of walls([chunk])) {
        const points = geometry.getAttribute('position');
        for (let n = 0; n < points.count; n += 3) {
          [a, b, c].forEach((v, j) => v.fromBufferAttribute(points, n + j));
          assert.ok(!a.equals(b) && !b.equals(c) && !a.equals(c), `${name} of chunk ${i}, triangle ${n / 3}`);
        }
      }
    } finally { chunk.dispose(); }
  }
});
