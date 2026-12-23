import assert from 'node:assert/strict';
import test from 'node:test';
import { createStormlineFloodway } from '../src/courses/stormline-floodway.ts';
import { sampleStormlineRoad, stormlineRoadLength } from '../src/courses/stormline-course-graph.ts';
import { STORMLINE_MEGACITY } from '../src/courses/stormline-megacity.ts';

const EDGE = 'flood-street', length = stormlineRoadLength(EDGE);
const frames = id => Array.from({ length: Math.ceil(stormlineRoadLength(id)) }, (_, s) => ({ s, ...sampleStormlineRoad(id, s) }));
const nearest = (rows, x, z) => rows.reduce((a, b) =>
  (a.point[0]-x)**2+(a.point[2]-z)**2 < (b.point[0]-x)**2+(b.point[2]-z)**2 ? a : b);

// Vertices of the right bank and the outlet, in the frame of the flood street.
function appended(floodway) {
  const g = floodway.mesh.geometry, p = g.attributes.position, road = frames(EDGE);
  const { from, outletFrom, to } = g.userData.rightBank;
  return { from, outletFrom, rows: Array.from({ length: to - from }, (_, n) => {
    const i = from + n, x = p.getX(i), y = p.getY(i), z = p.getZ(i), { s, point, right } = nearest(road, x, z);
    return { i, s, x, y, z, lateral: (x - point[0]) * right[0] + (z - point[2]) * right[2] };
  }) };
}

test('a battered concrete bank with amber lamps runs on the right of the flood street, below the bridge deck', () => {
  const floodway = createStormlineFloodway();
  try {
    const { outletFrom, rows } = appended(floodway), g = floodway.mesh.geometry;
    const bank = rows.filter(r => r.i < outletFrom), deck = frames('skyway-cut');
    for (let s = 230; s < length - 110; s += 10)
      assert.ok(bank.some(r => r.y > 3.4 && r.s >= s && r.s < s + 130), `${s}: no bank within 130 m`);
    for (const { s, x, y, z, lateral } of bank) {
      assert.ok(lateral > 13 && lateral < 13 + 9 && y < 4.7, `${s}: ${lateral} ${y} leaves the bank envelope`);
      const above = nearest(deck, x, z), under = Math.hypot(above.point[0] - x, above.point[2] - z) < 11.5;
      assert.ok(!under || above.point[1] - y > 1.2, `${s}: the bank touches the bridge deck`);
    }
    const color = g.attributes.color;
    assert.ok(bank.filter(r => color.getX(r.i) > 1.5).length / 4 > 25, 'lamps in the bank');
  } finally { floodway.dispose(); }
});

test('the flood channel ends in an outlet: headwall, piers, rack and lamps around the open mouth, clear of every lane', () => {
  const floodway = createStormlineFloodway();
  try {
    const { outletFrom, rows } = appended(floodway), g = floodway.mesh.geometry;
    const outlet = rows.filter(r => r.i >= outletFrom), color = g.attributes.color;
    assert.ok(Math.max(...outlet.map(r => r.y)) > 4, 'the headwall stands above the channel lintel');
    assert.ok(outlet.filter(r => color.getX(r.i) > 1.5).length >= 12, 'three lamps');
    const lanes = STORMLINE_MEGACITY.edges.map(({ id, width }) => ({ id, reach: width / 2 + 1.5, rows: frames(id) }));
    for (const { x, z, lateral, s } of outlet) {
      assert.ok(lateral < -16.5 && s > length - 6);
      for (const { id, reach, rows: lane } of lanes) {
        const { point } = nearest(lane, x, z);
        assert.ok(Math.hypot(point[0] - x, point[2] - z) > reach, `the outlet stands in ${id}`);
      }
    }
    floodway.update(length, 1, false, 'low');
    assert.ok(g.drawRange.count <= g.userData.rightBank.firstIndex, 'Low keeps its channel');
  } finally { floodway.dispose(); }
});
