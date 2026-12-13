// Tokyo Afterdark road relief: manholes, grates, expansion joints and repair patches from the baked decal atlas
// (assets-src/tokyo-road-decals). The plan is keyed by absolute station, so 120 m chunks agree at their borders.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import '../src/world-tour-scene.js'; // first: tokyo-streets > tokyo-roadside > tokyo-clearance cycles back to the scene, which must lead
import { RACE_TRACKS } from '../src/game.js';
import { SCENERY_CHUNK_METRES } from '../src/world-tour-scenery.js';
import { DECAL_CELLS, tokyoRoadDecalMesh, tokyoRoadDecalPlan } from '../src/tokyo-road-decals.ts';
import { detailedTrackLook, trackLook } from '../src/track-look.ts';
import { buildShaderRack } from '../src/world-tour-shader-rack.ts';
import { createSceneryKit } from '../src/world-tour-scenery.js';
import { createTunnelKit } from '../src/world-tour-tunnels.js';

const atlas = JSON.parse(readFileSync(new URL('../assets-src/tokyo-road-decals/atlas.json', import.meta.url), 'utf8'));
const LENGTH = RACE_TRACKS.tokyo.length;
const key = d => `${d.cell}@${d.at.toFixed(4)}/${d.lateral.toFixed(4)}`;
const material = () => new THREE.MeshStandardMaterial({ map: new THREE.Texture(), normalMap: new THREE.Texture() });

test('the cell table is the baked atlas.json', () => {
  assert.deepEqual(JSON.parse(JSON.stringify(DECAL_CELLS)), atlas.cells);
});

test('the plan is deterministic and identical across any chunk split', () => {
  assert.deepEqual(tokyoRoadDecalPlan(0, 2400), tokyoRoadDecalPlan(0, 2400));
  const whole = tokyoRoadDecalPlan(0, LENGTH).map(key);
  const pieces = [];
  for (let start = 0; start < LENGTH; start += SCENERY_CHUNK_METRES) pieces.push(...tokyoRoadDecalPlan(start, start + SCENERY_CHUNK_METRES).map(key));
  assert.deepEqual(pieces.sort(), whole.sort());
  assert.equal(new Set(whole).size, whole.length, 'no duplicate placement');
  const odd = [...tokyoRoadDecalPlan(37, 91), ...tokyoRoadDecalPlan(91, 340)].map(key);
  assert.deepEqual(odd.sort(), tokyoRoadDecalPlan(37, 340).map(key).sort());
});

test('every decal sits on the road inside its window and the track, and the mix is the one asked for', () => {
  const plan = tokyoRoadDecalPlan(-500, LENGTH + 500);
  assert.ok(plan.length > 0);
  for (const d of plan) {
    assert.ok(d.at >= 0 && d.at <= LENGTH, `${key(d)} is on the track`);
    const [w, l] = DECAL_CELLS[d.cell].metres;
    const reach = Math.abs(w / 2 * Math.cos(d.yaw)) + Math.abs(l / 2 * Math.sin(d.yaw));
    assert.ok(Math.abs(d.lateral) + reach <= 15, `${key(d)} stays inside the 15 m kerb line`);
    assert.ok(Number.isFinite(d.yaw));
  }
  for (const cell of Object.keys(DECAL_CELLS)) assert.ok(plan.some(d => d.cell === cell), cell);
  const per1000 = cell => plan.filter(d => d.cell === cell).length / (LENGTH / 1000);
  assert.ok(per1000('manhole') >= 10 && per1000('manhole') <= 20, 'a manhole every 60-90 m');
  assert.ok(per1000('grate') >= 35 && per1000('grate') <= 45, 'a grate near each gutter every ~48 m');
  assert.ok(per1000('joint') >= 8 * 7 && per1000('joint') <= 8 * 10, 'a joint of 8 cells about every 120 m');
  assert.ok(per1000('patch') >= 10 && per1000('patch') <= 20, '1-2 patches per ~100 m');
  assert.ok(plan.filter(d => d.cell === 'grate').every(d => Math.abs(Math.abs(d.lateral) - 14.3) < .01), 'grates sit at the gutter');
});

test('no decal is placed where a section removes the road', () => {
  assert.ok(RACE_TRACKS.tokyo.sections.every(s => s.type !== 'gap'), 'Tokyo has no gap to skip');
});

test('a chunk mesh is one draw: finite, upward-facing, lifted a hair, UVs inside their cells', () => {
  const mat = material();
  const mesh = tokyoRoadDecalMesh(mat, 1200, 1320);
  assert.ok(mesh.isMesh && mesh.material === mat, 'the one shared material');
  assert.equal(mesh.userData.ownGeometry, true);
  const { position, normal, uv } = mesh.geometry.attributes;
  assert.ok(position.count > 0 && position.count % 4 === 0);
  assert.equal(mesh.geometry.index.count, position.count / 4 * 6);
  assert.ok(Array.from(position.array).every(Number.isFinite));
  assert.ok(mesh.geometry.boundingSphere.radius > 0);
  const cells = Object.values(DECAL_CELLS);
  for (let i = 0; i < uv.count; i += 4) {
    assert.ok(cells.some(({ uv: [u0, v0, u1, v1] }) => [0, 1, 2, 3].every(j => {
      const u = uv.getX(i + j), v = uv.getY(i + j);
      return u >= u0 - 1e-6 && u <= u1 + 1e-6 && v >= v0 - 1e-6 && v <= v1 + 1e-6;
    })), `quad ${i / 4} stays inside one cell`);
  }
  for (let i = 0; i < normal.count; i++) assert.ok(normal.getY(i) > .5, 'normals point up');
  assert.equal(tokyoRoadDecalMesh(mat, LENGTH + 400, LENGTH + 520), null, 'nothing past the track');
});

test('Tokyo names the set on Medium and above only; the shader rack warms the decal material', () => {
  assert.equal(trackLook('tokyo').decals, 'tokyo-road-decals');
  assert.equal(detailedTrackLook('tokyo', 'low'), undefined);
  const kit = createSceneryKit(), tunnelKit = createTunnelKit(kit), mat = material();
  const has = rack => { let found = false; rack.traverse(o => { if (o.isMesh && o.material === mat) found = true; }); return found; };
  assert.ok(has(buildShaderRack('tokyo', kit, tunnelKit, mat)), 'rack carries a decal sample');
  assert.ok(!has(buildShaderRack('tokyo', kit, tunnelKit)), 'no set, no sample');
});
