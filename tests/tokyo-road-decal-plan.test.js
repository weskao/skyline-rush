// Tokyo Afterdark road relief: manholes, grates, expansion joints and repair patches from the baked decal atlas
// (assets-src/tokyo-road-decals). The plan is keyed by absolute station, so 120 m chunks agree at their borders.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { WebGLRenderList } from 'three/src/renderers/webgl/WebGLRenderLists.js';
import '../src/world-tour-scene.js'; // first: tokyo-streets > tokyo-roadside > tokyo-clearance cycles back to the scene, which must lead
import { RACE_TRACKS } from '../src/game.js';
import { SCENERY_CHUNK_METRES } from '../src/world-tour-scenery.js';
import { DECAL_CELLS, tokyoRoadDecalMesh, tokyoRoadDecalPlan } from '../src/tokyo-road-decals.ts';
import { createTokyoShortcutRoad } from '../src/tokyo-shortcut-road.ts';
import { tokyoRoadMarkingMesh } from '../src/tokyo-road-markings.ts';
import { TOKYO_BRANCH_GUIDE, TOKYO_SHORTCUTS, tokyoShortcutFrame } from '../src/tokyo-shortcuts.ts';
import { trackFrame } from '../src/track-paths.ts';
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

// At 8,087.6 m a joint crossed the wet road just after shortcut B rejoins, where the owner reported a broken seam.
test('no expansion joint crosses the road where a shortcut leaves or rejoins it; every other joint stays', () => {
  const joints = tokyoRoadDecalPlan(0, LENGTH).filter(d => d.cell === 'joint');
  for (const branch of TOKYO_SHORTCUTS) {
    const { from, to } = branch, deck = Array.from({ length: 2 * (to - from) + 1 }, (_, i) => tokyoShortcutFrame(branch, from + i / 2).point);
    for (const joint of joints) {
      const { point, right } = trackFrame('tokyo', joint.at, true), x = point.x + right[0] * joint.lateral, z = point.z + right[2] * joint.lateral;
      assert.ok(joint.at < from - TOKYO_BRANCH_GUIDE.before || joint.at > to + TOKYO_BRANCH_GUIDE.after || (joint.at > from && joint.at < to), `${key(joint)} is on the guide lines of ${branch.id}`);
      // 4.32 m of deck asphalt either side, and half a joint cell.
      assert.ok(deck.every(p => Math.hypot(p.x - x, p.z - z) > 4.32 + DECAL_CELLS.joint.metres[0] / 2), `${key(joint)} is under the deck of ${branch.id}`);
    }
  }
  assert.equal(new Set(joints.map(d => d.at)).size, 77, '83 slots, six of them at a branch');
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

// The decals write no depth, so asphalt drawn after them erases them. Each material is made when its own downloads
// finish, and three draws opaque meshes of one render order by material id: most page loads showed no joints.
test('asphalt, decals, shortcut decks, arrows: drawn in that order whichever download finishes first', () => {
  const sets = ['asphalt', 'decals', 'arrows'];
  for (const order of sets.flatMap(a => sets.filter(b => b !== a).map(b => [a, b, sets.find(c => c !== a && c !== b)]))) {
    const made = {};
    for (const set of order) made[set] = material();
    const decks = createTokyoShortcutRoad(made.asphalt), list = new WebGLRenderList(), camera = new THREE.PerspectiveCamera();
    const meshes = { asphalt: new THREE.Mesh(new THREE.PlaneGeometry(), made.asphalt), decals: tokyoRoadDecalMesh(made.decals, 7200, 7320),
      deck: decks.group.children[1], arrows: tokyoRoadMarkingMesh(made.arrows, 7200, 7440) };
    for (const mesh of Object.values(meshes)) {
      for (const [i, item] of [mesh.material].flat().entries()) list.push(mesh, mesh.geometry, item, 0, 1, mesh.geometry.groups[i] ?? null, camera);
    }
    list.sort();
    const drawn = list.opaque.map(({ object }) => Object.keys(meshes).find(name => meshes[name] === object));
    assert.deepEqual(drawn, ['asphalt', 'decals', 'deck', 'deck', 'arrows'], `loaded ${order.join(', ')}`);
    decks.dispose();
  }
});

test('Tokyo names the set on Medium and above only; the shader rack warms the decal material', () => {
  assert.equal(trackLook('tokyo').decals, 'tokyo-road-decals');
  assert.equal(detailedTrackLook('tokyo', 'low'), undefined);
  const kit = createSceneryKit(), tunnelKit = createTunnelKit(kit), mat = material();
  const has = rack => { let found = false; rack.traverse(o => { if (o.isMesh && o.material === mat) found = true; }); return found; };
  assert.ok(has(buildShaderRack('tokyo', kit, tunnelKit, mat)), 'rack carries a decal sample');
  assert.ok(!has(buildShaderRack('tokyo', kit, tunnelKit)), 'no set, no sample');
});
