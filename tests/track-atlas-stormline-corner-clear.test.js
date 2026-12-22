import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene, Vector3 } from 'three';
import { createStormlineRaceScene } from '../src/stormline-megacity-race-scene.ts';
import { STORMLINE_COURSE_GRAPH, sampleStormlineRoad, stormlineRoadLength } from '../src/courses/stormline-course-graph.ts';

// Whatever borders one street has to stop where the street it turns out of, or into, begins.
const BORDER = /kerb-rails|kerb-glow|deck-parapet|floodway/, CELL = 20;
const lanes = new Map(), cellOf = (x, z) => `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
for (const id of STORMLINE_COURSE_GRAPH.groundRoute) {
  const half = STORMLINE_COURSE_GRAPH.edges.find(edge => edge.id === id).width / 2;
  for (let s = 0; s <= stormlineRoadLength(id); s++) {
    const { point: [x, y, z], right } = sampleStormlineRoad(id, s), lane = { id, s, half, x, y, z, right };
    for (let i = -1; i <= 1; i++) for (let k = -1; k <= 1; k++) {
      const key = cellOf(x + i * CELL, z + k * CELL);
      if (!lanes.has(key)) lanes.set(key, []);
      lanes.get(key).push(lane);
    }
  }
}
/** Metres inside the kerb of another street at this point, 0 when it is clear. */
function overlap(point, own) {
  let deepest = 0, where = '';
  for (const { id, s, half, x, y, z, right } of lanes.get(cellOf(point.x, point.z)) ?? []) {
    if (id === own || Math.abs(point.y - y) > 3) continue;
    const dx = point.x - x, dz = point.z - z, inside = half - Math.abs(dx * right[0] + dz * right[2]);
    if (Math.abs(dx * right[2] - dz * right[0]) <= .6 && inside > deepest) { deepest = inside; where = `${id} ${s} m`; }
  }
  return { deepest, where };
}

test('kerb lines, deck parapets and the flood bank never run across the street they join', () => {
  const race = createStormlineRaceScene(new Scene()), crossing = new Map(), a = new Vector3(), b = new Vector3(), at = new Vector3();
  let checked = 0;
  try {
    race.group.updateMatrixWorld(true);
    race.group.traverse(mesh => {
      const own = mesh.name.includes('floodway') ? 'flood-street' : mesh.name.split(':')[2];
      if (!BORDER.test(mesh.name) || !STORMLINE_COURSE_GRAPH.groundRoute.includes(own)) return;
      const { position } = mesh.geometry.attributes, order = mesh.geometry.index, corners = mesh.isLineSegments ? 2 : 3;
      for (let i = 0; i < order.count; i++) {
        a.fromBufferAttribute(position, order.getX(i)).applyMatrix4(mesh.matrixWorld);
        b.fromBufferAttribute(position, order.getX(i % corners === corners - 1 ? i + 1 - corners : i + 1)).applyMatrix4(mesh.matrixWorld);
        const reach = a.distanceTo(b);
        if (reach < .001) continue;
        checked++;
        for (let d = 0; d <= reach; d += Math.max(.5, reach / 16)) {
          // Joining streets differ by up to 1 m in half-width; anything deeper is a crossing.
          const { deepest, where } = overlap(at.lerpVectors(a, b, d / reach), own);
          if (deepest > 1.1 && deepest > (crossing.get(mesh.name)?.deepest ?? 0)) crossing.set(mesh.name, { deepest, where });
        }
      }
    });
  } finally { race.dispose(); }
  assert.ok(checked > 5000);
  assert.deepEqual([...crossing].map(([name, { deepest, where }]) => `${name}: ${deepest.toFixed(1)} m over ${where}`), []);
});
