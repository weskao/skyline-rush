import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Box3 } from 'three';
import { propTouches } from '../src/car-collisions.js';
import { createCheckpointRush } from '../src/checkpoint-rush.ts';
import { ROAD_LIMIT, startRace, stepRace } from '../src/game.js';
import { createRace } from '../src/race-factory.ts';
import { RACE_TRACKS } from '../src/race-tracks.ts';
import { detailPlan, landmarkSafePlan, roadObstacles } from '../src/world-tour-scene.js';
import { createSceneryKit, isSolidProp, propParts } from '../src/world-tour-scenery.js';
import { solidParts } from '../src/world-tour-solid-parts.js';
import { createTunnelKit } from '../src/world-tour-tunnels.js';

// The drawn stone, measured from the real pieces instead of from the filter's own numbers.
const kit = createSceneryKit(), tunnels = createTunnelKit(kit);
const place = kit.place;
const walls = [];
kit.place = (piece, _id, distance) => {
  for (const mesh of piece.children) {
    const box = new Box3().setFromObject(mesh);
    if (box.min.y < 1 && box.max.y > 10) walls.push({ inner: Math.min(Math.abs(box.min.x), Math.abs(box.max.x)),
      outer: Math.max(Math.abs(box.min.x), Math.abs(box.max.x)), side: Math.sign(box.min.x), from: distance - box.max.z, to: distance - box.min.z });
  }
  return piece;
};
for (let chunk = 0; chunk <= 83; chunk++) tunnels.buildChunk('taipei', chunk, RACE_TRACKS.taipei.sections);
kit.place = place;
const cutsWall = item => propParts(item.kind).some(b => {
  const x = [b.min.x, b.max.x].map(v => item.side * (item.side * item.offset + v * item.size)).sort((a, c) => a - c);
  const from = item.distance - b.max.z * item.size, to = item.distance - b.min.z * item.size;
  return walls.some(w => w.side === item.side && x[0] < w.outer - .05 && x[1] > w.inner + .05 && from < w.to && to > w.from);
});
const plan = (quality, finite = true) => Array.from({ length: 84 }, (_, c) => detailPlan('taipei', c, quality, true, finite)).flat();
const key = item => [item.slot, item.kind, item.side, item.distance].join();

const spot = i => `${i.kind} ${i.distance.toFixed(0)}`;
// A car can hit the road half of these two (climbing out past the tunnel ceiling, and at the kerb of the open
// Hyperdrive bore), so they stay drawn where they are solid.
const REACHABLE = ['banyan 3137', 'bus-stop 3553'];
const authored = Array.from({ length: 84 }, (_, c) => landmarkSafePlan('taipei', c)).flat();
const allSolids = authored.flatMap(i => solidParts('taipei', i));
const box = p => [p.kind, p.from, p.to, p.left, p.right, p.bottom, p.top].join();

test('no street tree, crown, shelter or shop front grows through the sunken road walls', () => {
  assert.ok(walls.length > 80, 'measured the real wall pieces');
  for (const quality of ['high', 'medium', 'low'])
    assert.deepEqual(plan(quality).filter(cutsWall).map(spot), REACHABLE, quality);
});

test('every prop clear of the stone and Endless stay as they were', () => {
  const street = Array.from({ length: 84 }, (_, c) => landmarkSafePlan('taipei', c, false, true)).flat();
  const kept = new Set(plan('high').map(i => [i.slot, i.side, i.distance].join()));
  const lost = street.filter(i => !kept.has([i.slot, i.side, i.distance].join()));
  assert.ok(lost.length > 0 && lost.every(cutsWall), lost.map(key).join(' '));
  assert.deepEqual(lost.filter(isSolidProp).map(spot), ['banyan 2864'], 'only the sealed crown was solid');
  assert.deepEqual(plan('high', false).map(key), street.map(key));
});

test('only the crown no car can meet leaves the obstacles', () => {
  const now = new Set(roadObstacles('taipei').map(box)), gone = allSolids.filter(p => !now.has(box(p)));
  assert.deepEqual(gone.map(p => `${p.kind} ${p.from.toFixed(0)}`), ['banyan 2861']);
  assert.equal(now.size, allSolids.length - 1);
  assert.deepEqual(createCheckpointRush(RACE_TRACKS.taipei, roadObstacles('taipei')).gates, createCheckpointRush(RACE_TRACKS.taipei, allSolids).gates);

  // Drive the real car along that wall, from the road and from the 12 m flight maximum, with and without the crown.
  const [crown] = gone, race = createRace('taipei');
  startRace(race);
  for (let i = 0; i < 3.2 * 60; i++) stepRace(race, {}, 1 / 60);
  for (const list of [race.traffic, race.rivals, race.hazards, race.pickups, race.rings]) list.length = 0; // nothing used up between runs
  const fresh = structuredClone(race.player);
  const drive = (props, target, start, altitude, speed, fly, dt) => {
    race.player = Object.assign(structuredClone(fresh), { distance: target.from + start, x: -ROAD_LIMIT, altitude, speed, steering: -1 });
    race.props = props;
    const trace = []; let touched = false;
    while (race.player.distance < target.to + 6 && trace.length < 2000) {
      const before = race.player.distance;
      stepRace(race, { throttle: true, fly, boost: fly, steer: -1 }, dt);
      touched ||= propTouches(target, race.player, before);
      trace.push([race.player.distance, race.player.x, race.player.altitude, race.player.speed, race.player.collisions]);
    }
    return { trace, touched };
  };
  const wayOut = allSolids.find(p => p.kind === 'banyan' && p.from > 3130 && p.from < 3140);
  let climbed = false;
  for (const start of [-110, -60, -20]) for (const altitude of [0, 2.8, 12]) for (const speed of [18, 40, 102]) for (const fly of [false, true]) for (const dt of [1 / 60, .1]) {
    const with_ = drive([crown], crown, start, altitude, speed, fly, dt), without = drive([], crown, start, altitude, speed, fly, dt);
    assert.deepEqual({ ...with_ }, { ...without }, `${start} m, ${altitude} m high, ${speed} m/s`);
    assert.equal(with_.touched, false);
    climbed ||= drive([], wayOut, start, altitude, speed, fly, dt).touched;
  }
  assert.ok(climbed, 'the crown past the tunnel ceiling can be met, so its collision stays');
});
