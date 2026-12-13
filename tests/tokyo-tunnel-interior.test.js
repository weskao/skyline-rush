import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createRace, startRace, stepRace, TUNNEL_CEILING, CAR_HEIGHT } from '../src/game.js';
import { RACE_TRACKS } from '../src/race-tracks.ts';
import { landmarkSafePlan, roadObstacles } from '../src/world-tour-scene.js';
import { PROP_REACH, SCENERY_CHUNK_METRES, TOKYO_TUNNEL_SHELL, createSceneryKit, propParts } from '../src/world-tour-scenery.js';
import { createTunnelKit } from '../src/world-tour-tunnels.js';

// Owner, 2026-12-09: in Tokyo's 850–1350 m tunnel, rail beds and trains came out of the left and right walls,
// and the car could not fly higher than 2.8 m under a roof drawn at about 15 m. `.claude/rules/tunnel-interior.md`.
const tunnels = RACE_TRACKS.tokyo.sections.filter(s => s.type === 'tunnel');
const [bore, underpass] = tunnels; // 850–1350 m bore; 4880–5300 m rail-deck underpass keeps its 4 m ceiling
// Owner, 2026-12-11: the 5450–6090 m Hyperdrive bore still had rail bridges and a viaduct stub crossing it (a Tokyo
// road tunnel has no railway inside). Boost tunnels draw the same wall shell, so the same rule holds there.
const bores = RACE_TRACKS.tokyo.sections.filter(s => s.type === 'tunnel' || s.type === 'boost-tunnel');
const inside = (distance, s) => distance > s.from - 8 && distance < s.to + 8;
const RAIL = new Set(['train', 'rail-viaduct']);
const nearEdge = item => Math.min(...propParts(item.kind).map(b =>
  item.side > 0 ? item.offset + b.min.x * item.size : item.offset - b.max.x * item.size));

test('no Tokyo rail line reaches inside any tunnel’s walls, Hyperdrive bores included', () => {
  const crossing = [];
  assert.equal(bores.length, 4);
  // endless=true is the plan the scene draws (it streams past the finish); false is the one the race collides with.
  for (const s of bores) for (const drawn of [false, true]) {
    for (let chunk = Math.floor((s.from - 8) / SCENERY_CHUNK_METRES); chunk * SCENERY_CHUNK_METRES < s.to + 8; chunk++)
      for (const item of landmarkSafePlan('tokyo', chunk, false, drawn))
        if (RAIL.has(item.kind) && inside(item.distance, s) && nearEdge(item) < TOKYO_TUNNEL_SHELL - 1e-6)
          crossing.push(`${item.kind} at ${item.distance.toFixed(0)} m, ${nearEdge(item).toFixed(1)} m out`);
  }
  assert.deepEqual(crossing, [], 'rail props cut through the tunnel wall');
  // The 4880–5300 m underpass carries the drivable rail deck and its train on top; no other bore has a rail obstacle.
  const solid = roadObstacles('tokyo').filter(p => /train|rail/.test(p.kind ?? '') &&
    bores.some(s => s !== underpass && p.to > s.from - 8 && p.from < s.to + 8));
  assert.deepEqual(solid.map(p => `${p.kind} ${p.from.toFixed(0)}–${p.to.toFixed(0)} m`), [], 'no rail obstacle in a bore');
});

test('the 850–1350 m tunnel’s ceiling is its drawn clearance, under every overhead part on every tier', () => {
  assert.ok(bore.ceiling > TUNNEL_CEILING, 'the bore has its own ceiling');
  const kit = createSceneryKit(), tunnelKit = createTunnelKit(kit);
  const maps = () => ({ map: new THREE.Texture(), normalMap: new THREE.Texture(), roughnessMap: new THREE.Texture(), aoMap: new THREE.Texture() });
  try {
    for (const lined of [false, true]) {
      tunnelKit.line(lined ? maps() : null);
      const root = tunnelKit.buildChunk('tokyo', Math.floor((bore.from + 30) / SCENERY_CHUNK_METRES), RACE_TRACKS.tokyo.sections);
      const segments = root.children.filter(c => c.name.startsWith('tunnel:tokyo:'));
      assert.ok(segments.length > 0);
      let lowest = Infinity, wall = 0;
      const local = new THREE.Matrix4(), box = new THREE.Box3();
      for (const seg of segments) {
        seg.updateMatrixWorld(true);
        const back = seg.matrixWorld.clone().invert();
        for (const mesh of seg.children) {
          mesh.geometry.computeBoundingBox();
          box.copy(mesh.geometry.boundingBox).applyMatrix4(local.multiplyMatrices(back, mesh.matrixWorld));
          wall = Math.max(wall, -box.min.x, box.max.x);
          if (box.min.y > TUNNEL_CEILING && box.max.x > -PROP_REACH && box.min.x < PROP_REACH) lowest = Math.min(lowest, box.min.y);
        }
      }
      assert.ok(Math.abs(wall - TOKYO_TUNNEL_SHELL) < 1e-6, `wall shell ${wall} m (lined: ${lined})`);
      assert.ok(bore.ceiling <= lowest, `ceiling ${bore.ceiling} m under the lowest overhead part ${lowest.toFixed(2)} m (lined: ${lined})`);
    }
  } finally { tunnelKit.dispose(); kit.dispose(); }
});

function flying(section, altitude) {
  const race = createRace('tokyo');
  startRace(race);
  for (let i = 0; i < 3.1 * 60; i++) stepRace(race, {}, 1 / 60);
  Object.assign(race, { rivals: [], traffic: [], props: [], hazards: [], roofs: [] });
  Object.assign(race.player, { distance: section.from + 60, x: 0, speed: 50, altitude, verticalSpeed: 6 });
  return race;
}

test('a car climbs to the 12 m flight maximum in the bore and still meets the underpass roof', () => {
  const race = flying(bore, 2);
  let top = 0;
  for (let i = 0; i < 240 && race.player.distance < bore.to - 20; i++) {
    stepRace(race, { fly: true, throttle: true }, 1 / 60);
    top = Math.max(top, race.player.altitude);
  }
  assert.equal(race.player.collisions, 0, 'no roof hit under the bore’s drawn roof');
  assert.ok(top > 10, `climbed to ${top.toFixed(2)} m`);

  const low = flying(underpass, 2);
  for (let i = 0; i < 60 && !low.player.collisions; i++) stepRace(low, { fly: true }, 1 / 60);
  assert.equal(low.player.collisions, 1, 'the rail-deck underpass keeps its low roof');
  assert.ok(low.player.altitude <= TUNNEL_CEILING - CAR_HEIGHT + 1e-9);
});
