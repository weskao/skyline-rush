import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { Box3, Matrix4, Object3D, Vector3 } from 'three';
import { parseGlb } from '../scripts/assets/check-glb.mjs';
import { RACE_TRACKS, setLayoutSeed, stepRace } from '../src/game.js';
import { bumpCars } from '../src/car-collisions.js';
import { createRace } from '../src/race-factory.ts';
import { stepRaceWorld } from '../src/race-rivals.js';
import { createTrafficVehiclePool } from '../src/tokyo-traffic-models.ts';
import { TRAFFIC_MIX, TRAFFIC_VEHICLES, tokyoTrafficPreRoll, trafficVehicleAt } from '../src/tokyo-traffic-vehicles.ts';
import { vehicleContactSize } from '../src/vehicle-contact-size.js';

const POOL = 36; // instances per vehicle in the traffic render pool (world.js sizes the fleet for 108 cars, three styles)
const OTHER_MAPS = [...Object.keys(RACE_TRACKS).filter(id => id !== 'tokyo'), 'frostbite-canyon', 'monsoon-ruins',
  'volcanic-crown', 'stormline-megacity', 'dune-tempest', 'skyfall-archipelago', 'harbor-circuit'];
const boundsOf = id => new URL(`../assets-src/${id}/bounds.json`, import.meta.url);
const kinds = race => race.traffic.map(car => car.kind).filter(Boolean);
const count = (race, id) => kinds(race).filter(kind => kind === id).length;
const tokyo = (options = {}, seed = 7) => {
  setLayoutSeed(() => seed);
  try { return createRace('tokyo', options); }
  finally { setLayoutSeed(); }
};

for (const id of ['tokyo-bus', 'tokyo-taxi']) test(`${id}: the one vehicle definition carries the size its model was built to`, () => {
  const bounds = JSON.parse(readFileSync(boundsOf(id), 'utf8'));
  const vehicle = TRAFFIC_VEHICLES[id];
  for (const key of ['length', 'width', 'height', 'wheelbase', 'wheelRadius']) assert.equal(vehicle[key], bounds[key], key);
  assert.deepEqual(vehicle.body, { halfWidth: bounds.width / 2, front: bounds.front ?? -bounds.noseZ, rear: bounds.rear ?? bounds.tailZ, height: bounds.height });
});

// Isuzu Erga (2,490 mm) and Toyota Crown Comfort (1,695 mm). Mirrors are excluded from body/contact width.
for (const [id, expectedWidth] of [['tokyo-bus', 2.49], ['tokyo-taxi', 1.695]]) {
  test(`${id}: full, Low, fallback and road contact use the real body width`, async () => {
    const { body, glb, lowGlb } = TRAFFIC_VEHICLES[id];
    const assertWidth = (width, label) =>
      assert.ok(Math.abs(width - expectedWidth) < 0.01, `${label}: ${width.toFixed(3)} m, expected ${expectedWidth} m`);
    for (const file of [glb, lowGlb]) {
      const { scene } = await parseGlb(readFileSync(new URL(`../public/${file}`, import.meta.url)));
      assertWidth(new Box3().setFromObject(scene.getObjectByName('body'), true).getSize(new Vector3()).x, file);
    }
    assertWidth(body.halfWidth * 2, 'road contact');
    const pool = createTrafficVehiclePool(new Object3D(), 1, { fetch: async () => new Response(null, { status: 404 }) });
    try {
      await pool.preload('low');
      pool.begin('low');
      assert.equal(pool.add(id, new Matrix4()), true);
      pool.end();
      const fallback = pool.group.getObjectByName(`${id}:lit0`).geometry;
      fallback.computeBoundingBox();
      assertWidth(fallback.boundingBox.getSize(new Vector3()).x, 'fallback');
    } finally {
      pool.dispose();
    }
  });
}

test('both vehicles name their GLBs by the path contract, full and low', () => {
  assert.deepEqual(Object.keys(TRAFFIC_VEHICLES), ['tokyo-bus', 'tokyo-taxi']);
  for (const [id, vehicle] of Object.entries(TRAFFIC_VEHICLES)) {
    assert.equal(vehicle.id, id);
    assert.equal(vehicle.glb, `models/${id}/${id}.glb`);
    assert.equal(vehicle.lowGlb, `models/${id}/${id}-low.glb`);
  }
});

test('each Tokyo spawn cycle keeps three buses, five taxis and a majority of ordinary traffic', () => {
  assert.deepEqual(Object.keys(TRAFFIC_MIX), ['tokyo']);
  const { cycle } = TRAFFIC_MIX.tokyo;
  for (const seed of [0, 19, 12345, 0xffffffff]) {
    const kinds = Array.from({ length: cycle }, (_, index) => trafficVehicleAt('tokyo', seed, index)?.id);
    assert.equal(kinds.filter(kind => kind === 'tokyo-bus').length, 3);
    assert.equal(kinds.filter(kind => kind === 'tokyo-taxi').length, 5);
    assert.ok(kinds.filter(kind => kind === undefined).length > cycle / 2);
  }
});

for (const trackId of OTHER_MAPS) test(`${trackId}: neither vehicle can spawn`, () => {
  for (let seed = 0; seed < 50; seed++) for (let index = 0; index < 220; index++)
    assert.equal(trafficVehicleAt(trackId, seed * 2654435761 >>> 0, index), null);
  const modes = trackId === 'harbor-circuit' ? ['circuit'] : ['classic', 'custom', 'endless'];
  for (const mode of modes) {
    const race = createRace(trackId, { mode, traffic: 'heavy' });
    assert.equal(race.trackId, trackId);
    assert.ok(race.traffic.every(car => !('kind' in car) && !('body' in car)), mode);
    const sizes = race.traffic.map(car => vehicleContactSize(race, car));
    assert.ok(sizes.every(size => size.halfWidth === 1.15 && size.front < 2.3), 'ordinary traffic keeps its contact box');
  }
});

test('Tokyo Endless streams its own traffic and gets neither vehicle', () => {
  assert.deepEqual(kinds(createRace('tokyo', { mode: 'endless' })), []);
});

test('the real Tokyo race puts several buses and several taxis on the road together, for every seed', () => {
  assert.ok(kinds(createRace('tokyo')).length > 0, 'the app race factory assigns them');
  for (let seed = 0; seed < 200; seed++) {
    const race = tokyo({}, seed * 40503 >>> 0);
    assert.ok(count(race, 'tokyo-bus') >= 2 && count(race, 'tokyo-taxi') >= 2, `seed ${seed}: ${count(race, 'tokyo-bus')} buses, ${count(race, 'tokyo-taxi')} taxis`);
    assert.ok(kinds(race).length < race.traffic.length / 2, 'ordinary traffic is still the majority');
    for (const car of race.traffic) assert.equal(car.body, car.kind ? TRAFFIC_VEHICLES[car.kind].body : undefined);
  }
  assert.notDeepEqual(tokyo({}, 1).traffic.map(car => car.kind), tokyo({}, 2).traffic.map(car => car.kind), 'the seed moves them');
});

test('normal Tokyo traffic brings both vehicle kinds within 320 m in every kilometre at race pace', () => {
  const dt = 1 / 60, pace = 60;
  for (const seed of [12340, 12341, 12345, 12351]) {
    const race = tokyo({ mode: 'custom', traffic: 'normal', rivals: 0 }, seed);
    const sectors = Array.from({ length: 10 }, () => new Set());
    race.phase = 'racing';
    race.player.speed = pace;
    for (let frame = 0; frame * dt * pace < race.length; frame++) {
      const distance = frame * dt * pace;
      Object.assign(race.player, { distance, x: 0 });
      race.elapsed = frame * dt;
      if (frame % 12 === 0) for (const car of race.traffic) {
        const gap = car.distance - distance;
        if (car.kind && car.speed > 0 && gap >= 0 && gap <= 320) sectors[Math.floor(distance / 1000)].add(car.kind);
      }
      stepRaceWorld(race, dt);
    }
    for (const [sector, seen] of sectors.entries()) for (const id of Object.keys(TRAFFIC_VEHICLES)) {
      assert.ok(seen.has(id), `seed ${seed}, kilometre ${sector + 1}: no ${id} within 320 m ahead`);
    }
  }
});

test('the densest Tokyo traffic never asks for more of one vehicle than the render pool holds', () => {
  let cars = 0;
  for (let seed = 0; seed < 40; seed++) {
    const race = tokyo({ mode: 'custom', traffic: 'heavy' }, seed);
    cars = Math.max(cars, race.traffic.length);
    for (const id of Object.keys(TRAFFIC_VEHICLES)) assert.ok(count(race, id) <= POOL, `${id}: ${count(race, id)}`);
  }
  // Any fleet the world can draw (108 cars), whatever the seed.
  for (let seed = 0; seed < 20; seed++) for (const id of Object.keys(TRAFFIC_VEHICLES))
    assert.ok(Array.from({ length: 108 }, (_, i) => trafficVehicleAt('tokyo', seed, i)).filter(v => v?.id === id).length <= POOL);
  assert.ok(cars >= 50, `${cars} cars checked`);
});

test('spawn spacing follows the vehicle length: no two cars in one lane start inside each other', () => {
  for (const options of [{}, { mode: 'custom', traffic: 'heavy' }]) for (let seed = 0; seed < 20; seed++) {
    const race = tokyo(options, seed), sorted = [...race.traffic].sort((a, b) => a.distance - b.distance);
    for (let i = 0; i < sorted.length; i++) for (let j = i + 1; j < sorted.length; j++) {
      const a = vehicleContactSize(race, sorted[i]), b = vehicleContactSize(race, sorted[j]);
      if (Math.abs(sorted[i].x - sorted[j].x) >= a.halfWidth + b.halfWidth) continue;
      assert.ok(sorted[j].distance - sorted[i].distance >= a.front + b.rear + TRAFFIC_VEHICLES['tokyo-bus'].length, 'a bus length of clear road between them');
    }
  }
});

test('countdown traffic appears in motion, closing on the exact GO pose without advancing physics', () => {
  const race = tokyo(), physical = race.traffic.map(car => ({ ...car }));
  for (const car of race.traffic) {
    const first = tokyoTrafficPreRoll(car, car, -3, {});
    const beforeGo = tokyoTrafficPreRoll(car, car, -.01, {});
    const go = tokyoTrafficPreRoll(car, car, 0, {});
    assert.equal(first.x, car.x);
    assert.ok(first.distance > 80, 'clear of the starting grid');
    assert.ok(first.distance < beforeGo.distance && beforeGo.distance < go.distance);
    assert.ok(Math.abs(go.distance - beforeGo.distance - car.speed * .01) < 1e-10);
    assert.equal(go.distance, car.distance);
  }
  assert.deepEqual(race.traffic, physical);
});

// One vehicle alone on an empty Tokyo finish straight, `from` metres before the finish line.
function scene(kind, from, playerGap, lateral = 0) {
  const race = tokyo();
  const car = race.traffic.find(item => item.kind === kind) ?? race.traffic.find(item => !item.kind);
  Object.assign(race, { phase: 'racing', elapsed: 30, rivals: [], props: [], traffic: [car], pickups: [], rings: [], hazards: [], moveProps: undefined });
  Object.assign(car, { distance: race.length - from, x: 2.5, homeX: 2.5, speed: 20, cruise: 20, cooldown: 0 });
  Object.assign(race.player, { distance: car.distance - playerGap, x: 2.5 + lateral, speed: 40, altitude: 0, cooldown: 0 });
  return { race, car, player: race.player };
}
function firstContact(kind, from, playerGap, lateral) {
  const { race, car, player } = scene(kind, from, playerGap, lateral);
  for (let step = 0; step < 90 && !player.impact && race.phase === 'racing'; step++) stepRace(race, {}, 1 / 60);
  return player.impact && { kind: player.impact.kind, gap: Math.round((car.distance - player.distance) * 1e4) / 1e4, intensity: Math.round(player.impact.intensity * 100) / 100 };
}

test('the player meets the bus at the box its bounds describe', () => {
  const { race, car, player } = scene('tokyo-bus', 500, 12);
  assert.deepEqual(vehicleContactSize(race, car), TRAFFIC_VEHICLES['tokyo-bus'].body);
  const reach = vehicleContactSize(race, player).front + TRAFFIC_VEHICLES['tokyo-bus'].body.rear;
  const hit = firstContact('tokyo-bus', 500, 12);
  assert.equal(hit?.kind, 'vehicle');
  assert.ok(Math.abs(hit.gap - reach) < 0.05, `stopped ${hit.gap} m behind the pivot; the rear bumper is ${reach} m away`);
  const width = vehicleContactSize(race, player).halfWidth + TRAFFIC_VEHICLES['tokyo-bus'].body.halfWidth;
  assert.equal(firstContact('tokyo-bus', 500, 3, width + 0.05), null, 'alongside, clear of the flank');
  assert.equal(firstContact('tokyo-bus', 500, 3, width - 0.08)?.kind, 'vehicle', 'the flank is solid out to the body width');
});

for (const kind of ['tokyo-bus', 'tokyo-taxi', undefined]) test(`${kind ?? 'ordinary traffic'}: collision is the same before and after the finish line`, () => {
  const start = 2.79 + (kind ? TRAFFIC_VEHICLES[kind].body.rear : 2.2) + 1; // 1 m off the rear bumper: contact comes before the line
  const before = firstContact(kind, 500, start), across = firstContact(kind, -3, start); // the vehicle's pivot 3 m past the line
  assert.ok(before, 'the player reaches it');
  assert.deepEqual(across, before);
  // Traffic that has run on past the finish still meets other traffic with the same boxes.
  const pair = from => {
    const { race, car } = scene(kind, from, 500), other = { x: car.x, distance: car.distance - 6, speed: 30, cruise: 30, altitude: 0, cooldown: 0 };
    race.traffic.push(other);
    bumpCars(race, other, car);
    return [other.cooldown > 0, car.cooldown > 0, other.x - car.x];
  };
  assert.deepEqual(pair(-40), pair(2000));
  assert.equal(pair(2000)[0], (car => (car.body?.rear ?? 2.2) + 2.2 > 6)({ body: kind && TRAFFIC_VEHICLES[kind].body }), '6 m behind the pivot touches a bus, not a car');
});

test('two ordinary cars still bump at 4.4 m and 1.7 m, as before', () => {
  const { race } = scene(undefined, 2000, 500);
  const touch = (gap, lateral) => {
    const a = { x: 0, distance: 1000, speed: 30, altitude: 0, cooldown: 0 }, b = { x: lateral, distance: 1000 + gap, speed: 20, altitude: 0, cooldown: 0 };
    bumpCars(race, a, b);
    return a.cooldown > 0;
  };
  assert.deepEqual([touch(4.39, 0), touch(4.41, 0), touch(-4.39, 0), touch(-4.41, 0), touch(0, 1.69), touch(0, 1.71)], [true, false, true, false, true, false]);
});

test('traffic and a bus share the road without driving through each other', () => {
  const { race, car: bus } = scene('tokyo-bus', 2000, 500);
  const chaser = { x: bus.x, homeX: bus.x, distance: bus.distance - 40, speed: 32, cruise: 32, altitude: 0, cooldown: 0 };
  race.traffic.push(chaser);
  const body = TRAFFIC_VEHICLES['tokyo-bus'].body;
  for (let step = 0; step < 600; step++) {
    stepRaceWorld(race, 1 / 60);
    const gap = bus.distance - chaser.distance;
    assert.ok(!(gap < 2.2 + body.rear && gap > -(2.2 + body.front) && Math.abs(chaser.x - bus.x) < 0.85 + body.halfWidth), `inside the bus at step ${step}`);
  }
  assert.ok(chaser.distance > bus.distance + body.front + 2.2, 'the faster car got past');
  assert.equal(chaser.cooldown, 0, 'without a knock');
});
