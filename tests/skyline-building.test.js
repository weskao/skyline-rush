import test from 'node:test';
import assert from 'node:assert/strict';
import { skylineMassing, SKYLINE_TRIM } from '../src/skyline-building.ts';
import { updateSkyline, shadeSkylinePool } from '../src/skyline-scenery.ts';
import * as THREE from 'three';
import { classicRoadRoute } from '../src/classic-road-routes.ts';
import { seededRng } from '../src/rng.ts';

const massing = i => skylineMassing(12 + i * 7 % 24, 18 + i * 31 % 145, 16, seededRng(0, 'massing:' + i));

test('a skyline building is a body with cornices, a belt, a ledge and a set-back crown, never one box', () => {
  for (let i = 0; i < 160; i++) {
    const width = 12 + i * 7 % 24, height = 18 + i * 31 % 145, parts = massing(i);
    assert.equal(parts.length, 1 + SKYLINE_TRIM);
    const [body, store, belt, ledge, crown, roof] = parts;
    assert.ok(body.w === width && body.d === 16 && body.y === body.h / 2, `${i}: the body fills the plot from the ground`);
    for (const band of [store, belt, ledge]) assert.ok(band.w > body.w && band.d > body.d, `${i}: a band overhangs the body`);
    assert.ok(crown.w < body.w && crown.d < body.d, `${i}: the crown sets back`);
    assert.ok(Math.abs(crown.y - crown.h / 2 - body.h) < 1e-9 && Math.abs(roof.y - roof.h / 2 - (crown.y + crown.h / 2)) < 1e-9, `${i}: stacked, not floating`);
    assert.ok(roof.y + roof.h / 2 >= height, `${i}: as tall as its plot`);
    for (const p of parts) {
      assert.ok(p.w > 0 && p.h > 0 && p.d > 0, `${i}: sizes stay above zero`);
      assert.ok(p.y - p.h / 2 >= -1e-9, `${i}: nothing below the ground`);
      assert.ok(Math.abs(p.x) + p.w / 2 <= width / 2 + .5 && Math.abs(p.z) + p.d / 2 <= 8.5, `${i}: inside the plot plus a cornice`);
    }
  }
});

test('neighbouring skyline buildings differ in silhouette', () => {
  const shape = i => { const [, , , , crown, roof] = skylineMassing(24, 90, 16, seededRng(0, 'massing:' + i));
    return [crown.x, crown.w, roof.w, roof.h].map(v => Math.round(v)).join(); };
  assert.ok(new Set(Array.from({ length: 12 }, (_, i) => shape(i))).size >= 6, 'crowns and roofs vary per plot');
});

function skyline(route, distance) {
  const placed = { buildings: [], windows: [], trim: [] }, mesh = name => ({ name, instanceMatrix: {} });
  const data = Array.from({ length: 160 }, (_, i) => ({ x: (i % 2 ? -1 : 1) * (110 + i * 37 % 550), d: i * 39 % 2200, w: 12 + i * 7 % 24, h: 18 + i * 31 % 145 }));
  const city = { position: { x: 0, z: 0, set(x, _, z) { this.x = x; this.z = z; } } };
  const put = (target, index, x, y, z, width, height, depth) => { placed[target.name][index] = { x, y, z, width, height, depth }; };
  updateSkyline(city, mesh('buildings'), mesh('windows'), data, put, distance, route.point(distance)[0], undefined, route, mesh('trim'));
  return placed;
}
const overlaps = (a, b) => ['x', 'y', 'z'].every((axis, k) => { const size = ['width', 'height', 'depth'][k];
  return Math.abs(a[axis] - b[axis]) < (a[size] + b[size]) / 2 - 1e-6; });

test('the skyline pools draw the trim of every building, standing on its body and clear of its windows', () => {
  for (const [id, distance] of [['neon', 2400], ['neon', 6500], ['coast', 1200]]) {
    const { buildings, windows, trim } = skyline(classicRoadRoute(id), distance);
    assert.equal(trim.length, 160 * SKYLINE_TRIM, `${id}: ${SKYLINE_TRIM} trim parts per building`);
    for (let i = 0; i < 160; i++) {
      const body = buildings[i], parts = trim.slice(i * SKYLINE_TRIM, (i + 1) * SKYLINE_TRIM);
      if (body.y < -500) { assert.ok(parts.every(p => p.y < -500), 'a parked building parks its trim'); continue; }
      const crown = parts[3];
      assert.ok(Math.abs(crown.y - crown.height / 2 - (body.y + body.height / 2)) < 1e-9, `${id}: crown ${i} stands on its body`);
      assert.ok(crown.width < body.width || crown.depth < body.depth, `${id}: crown ${i} sets back`);
      for (const p of parts) assert.ok(Math.abs(p.x - body.x) <= body.width / 2 + .5 && Math.abs(p.z - body.z) <= body.depth / 2 + .5, `${id}: trim ${i} on its plot`);
      for (let j = 0; j < 18; j++) assert.ok(!parts.some(p => overlaps(p, windows[i * 18 + j])), `${id}: no trim of building ${i} covers window ${j}`);
    }
  }
});

test('the skyline pool shades its trim as lighter concrete over the glass bodies, in one draw', () => {
  const pool = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial(), 160 * (1 + SKYLINE_TRIM));
  assert.equal(shadeSkylinePool(pool, 160), pool);
  const shade = i => pool.instanceColor.getX(i);
  for (let i = 0; i < 160; i++) assert.equal(shade(i), 1, `body ${i} keeps the track's glass colour`);
  for (let i = 160; i < pool.count; i++) assert.ok(shade(i) > 1.5, `trim ${i} reads lighter than the glass`);
});
