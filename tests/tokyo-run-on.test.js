import test from 'node:test';
import assert from 'node:assert/strict';
import { createRace, stepRace, requestRaceReset, setLayoutSeed, CAR_HEIGHT, ROAD_LIMIT } from '../src/game.js';
import { createRace as createAppRace } from '../src/race-factory.ts';
import { propTouches } from '../src/car-collisions.js';
import { CAR_HALF_WIDTH } from '../src/road-falls.ts';
import { TOKYO_RAIL, TOKYO_RAIL_LINE, TOKYO_RUN_ON, TOKYO_RUN_ON_SOLID, TOKYO_TRAIN, tokyoRunOnCentre } from '../src/tokyo-layout.ts';
import { TOKYO_TRAIN_SPEED, tokyoTrainState } from '../src/tokyo-train-motion.ts';

// The rail viaduct runs on past both deck ends along the curving line (owner, 2026-12-06): where a car can reach it,
// its top is driven like the deck and its girder is solid from below and the sides. Rule: .claude/rules/drivable-structures.md.
const DECK = TOKYO_TRAIN.height, UNDER = DECK - TOKYO_RUN_ON.depth, MAX_FLIGHT = 12, RATES = [30, 60, 120];
const BAND = TOKYO_RUN_ON.halfWidth + CAR_HALF_WIDTH;
const inBand = (at, x) => Math.abs(x - tokyoRunOnCentre(at)) < BAND;

function fresh(options = {}) {
  const race = createRace('tokyo', { mode: 'custom', rivals: 0, traffic: 'off', items: false, ...options });
  race.phase = 'racing';
  Object.assign(race, { rings: [], pickups: [], traffic: [], rivals: [], hazards: [], props: [] });
  return race;
}
const insideGirder = car => inBand(car.distance, car.x) && car.altitude + CAR_HEIGHT > UNDER + 1e-9 && car.altitude < DECK - 1e-9 &&
  car.distance >= TOKYO_RUN_ON_SOLID.from && car.distance < TOKYO_RUN_ON_SOLID.to;

test('the solid band ends where the viaduct leaves the road: no reachable car beyond it, the drawn edge on the road edge', () => {
  const edge = ROAD_LIMIT + CAR_HALF_WIDTH; // the farthest a car body reaches from the road centre
  assert.ok(TOKYO_RUN_ON_SOLID.from > TOKYO_RAIL_LINE.from && TOKYO_RUN_ON_SOLID.to < TOKYO_RAIL_LINE.to);
  for (const at of [TOKYO_RUN_ON_SOLID.from, TOKYO_RUN_ON_SOLID.to]) {
    assert.ok(Math.abs(tokyoRunOnCentre(at) + TOKYO_RUN_ON.halfWidth + edge) < 1e-9, `drawn right edge meets the road edge at ${at}`);
    for (let x = -ROAD_LIMIT; x <= ROAD_LIMIT; x += .1) for (const out of [0, 5, 50]) {
      const beyond = at < TOKYO_RAIL.from ? at - out : at + out;
      assert.ok(!inBand(beyond, x), `no reachable car at ${beyond.toFixed(1)} m, x ${x.toFixed(1)}`);
    }
  }
  assert.ok(inBand(TOKYO_RAIL.from - 80, -ROAD_LIMIT) && inBand(TOKYO_RAIL.to + 80, -ROAD_LIMIT), 'reachable just inside the band');
});

test('(a) a car drives off the deck end onto the run-on deck and from the run-on deck onto the deck, at deck height, no hit, no drop', () => {
  for (const hz of RATES) {
    const dt = 1 / hz;
    // Past 5300 along the tracks: x -4 stays inside the band until it curves away 69.7 m out.
    let race = fresh(), car = race.player;
    Object.assign(car, { distance: TOKYO_RAIL.to - 20, x: -4, altitude: DECK, verticalSpeed: 0, speed: 30, landing: null });
    while (car.distance < TOKYO_RAIL.to + 60) {
      stepRace(race, { throttle: true }, dt);
      assert.equal(car.altitude, DECK, `on the run-on deck at ${car.distance.toFixed(1)} m, ${hz} Hz`);
    }
    assert.equal(car.landing, null, 'never left the deck');
    assert.equal(car.collisions, 0);
    // (b) carried on straight, the band curves away from under the car: an ordinary drop to the road.
    for (let i = 0; i < 4 * hz && car.altitude > 0; i++) stepRace(race, { throttle: true }, dt);
    assert.equal(car.altitude, 0, `dropped to the road at ${hz} Hz`);
    assert.ok(car.landing && car.distance > TOKYO_RAIL.to + 69, 'a normal touchdown past the band');
    assert.equal(car.recovery, undefined);
    // From the run-on side onto the deck at 4880: the portal is open inside the band.
    race = fresh(); car = race.player;
    Object.assign(car, { distance: TOKYO_RAIL.from - 60, x: -4, altitude: DECK, verticalSpeed: 0, speed: 30, landing: null });
    while (car.distance < TOKYO_RAIL.from + 40) {
      stepRace(race, { throttle: true }, dt);
      assert.equal(car.altitude, DECK, `on the viaduct at ${car.distance.toFixed(1)} m, ${hz} Hz`);
    }
    assert.equal(car.collisions, 0, 'no wall at the joint');
    assert.equal(car.landing, null);
  }
});

test('(b) steering out of the run-on band is an ordinary drop to the road', () => {
  // Steer off the band, then straight (held steering would meet the road edge before touchdown). Past 5300 leave by
  // its right side. Before 4880 the band sweeps right across the road faster than a car steers, so a car leaving by
  // the right is caught again: leave by the left, from 4840, to land before the fascia (a wall outside the band).
  for (const hz of RATES) for (const [start, side] of [[TOKYO_RAIL.to + 10, 1], [TOKYO_RAIL.from - 40, -1]]) {
    const dt = 1 / hz, race = fresh(), car = race.player;
    Object.assign(car, { distance: start, x: tokyoRunOnCentre(start) + side * (BAND - 1), altitude: DECK, verticalSpeed: 0, speed: 10, landing: null });
    assert.ok(inBand(start, car.x) && Math.abs(car.x) <= ROAD_LIMIT);
    for (let i = 0; i < 3 * hz && car.altitude > 0; i++) stepRace(race, { throttle: true, steer: inBand(car.distance, car.x) ? side : 0 }, dt);
    assert.equal(car.altitude, 0, `back on the road at ${hz} Hz from ${start}`);
    assert.ok(car.landing, 'a normal touchdown');
    assert.ok(!inBand(car.landing.distance, car.landing.x) || car.landing.distance >= TOKYO_RUN_ON_SOLID.to, 'landed outside the band');
    assert.equal(car.collisions, 0);
  }
});

test('(c) the run-on girder stops a car flying up into it; the road beneath is free; beside it the air is open', () => {
  for (const hz of RATES) for (const start of [TOKYO_RAIL.to + 2, TOKYO_RAIL.from - 70]) {
    const dt = 1 / hz;
    let race = fresh(), car = race.player;
    Object.assign(car, { distance: start, x: -4, altitude: 0, verticalSpeed: 0, speed: 20, fuel: 100 });
    let pinned = false;
    for (let i = 0; i < 2 * hz; i++) {
      stepRace(race, { fly: true }, dt);
      assert.ok(!insideGirder(car), `never inside the girder at ${car.distance.toFixed(1)} m, ${car.altitude.toFixed(3)} m, ${hz} Hz`);
      if (inBand(car.distance, car.x) && car.distance < TOKYO_RUN_ON_SOLID.to && car.distance >= TOKYO_RUN_ON_SOLID.from) {
        assert.ok(car.altitude + CAR_HEIGHT <= UNDER + 1e-9, 'held under the girder');
        pinned ||= Math.abs(car.altitude + CAR_HEIGHT - UNDER) < 1e-9;
      }
    }
    assert.ok(pinned, `reached the underside at ${hz} Hz from ${start}`);
    race = fresh(); car = race.player;
    Object.assign(car, { distance: start, x: -4, altitude: 0, verticalSpeed: 0, speed: 30 });
    for (let i = 0; i < 2 * hz; i++) { stepRace(race, { throttle: true }, dt); assert.equal(car.altitude, 0, 'driving beneath'); }
    assert.equal(car.collisions, 0, 'the road beneath is free');
    race = fresh(); car = race.player;
    Object.assign(car, { distance: TOKYO_RAIL.to + 10, x: 9, altitude: 0, verticalSpeed: 0, speed: 30, fuel: 100 });
    for (let i = 0; i < hz; i++) stepRace(race, { fly: true, throttle: true }, dt); // FLY thrust needs 18 m/s
    assert.ok(car.altitude > DECK, 'beside the band the car climbs freely');
  }
});

test('(d) outside the run-on band the 4880 face is still a wall', () => {
  for (const hz of RATES) for (const altitude of [3.4, 4.4, 5.2]) {
    const race = fresh(), car = race.player;
    Object.assign(car, { distance: TOKYO_RAIL.from - 4, x: 9, altitude, verticalSpeed: 0, speed: 50 });
    assert.ok(!inBand(car.distance, car.x));
    for (let i = 0; i < hz && car.distance < TOKYO_RAIL.from + 8; i++) stepRace(race, {}, 1 / hz);
    assert.equal(car.collisions, 1, `one wall hit at ${altitude} m, ${hz} Hz`);
    assert.ok(car.distance < TOKYO_RAIL.from || car.altitude <= 4 - CAR_HEIGHT);
  }
});

test('(e) Endless Tokyo has no run-on viaduct', () => {
  const race = fresh({ mode: 'endless' }), car = race.player;
  assert.ok(race.endless);
  Object.assign(car, { distance: TOKYO_RAIL.to + 20, x: -4, altitude: DECK, verticalSpeed: 0, speed: 30 });
  for (let i = 0; i < 180 && car.altitude > 0; i++) stepRace(race, {}, 1 / 60);
  assert.equal(car.altitude, 0, 'falls through to the road');
  Object.assign(car, { distance: TOKYO_RAIL.to + 20, x: -4, altitude: 0, verticalSpeed: 0, speed: 30, fuel: 100 });
  for (let i = 0; i < 60; i++) stepRace(race, { fly: true, throttle: true }, 1 / 60);
  assert.ok(car.altitude > DECK, 'no girder to stop it');
});

const DT = 1 / 60;
function arrival(seed, dir, station) {
  for (let step = 0; step < 60 * 1200; step++) {
    const state = tokyoTrainState(seed, step * DT);
    if (state && Math.sign(state.speed) === dir && (dir > 0 ? state.head >= station : state.head <= station)) return step * DT;
  }
  throw new Error(`no ${dir} pass reaches ${station} m`);
}
// The forward pass's head level with `station` exactly: the 60 Hz grid step overshoots by up to 0.33 m, which moved the
// first contact across the car's reach, so this case depended on where the schedule happened to fall on the grid.
function headAt(seed, station) {
  const first = arrival(seed, 1, station);
  return first - (tokyoTrainState(seed, first).head - station) / TOKYO_TRAIN_SPEED;
}
function appRace(seed = 7) {
  setLayoutSeed(() => seed);
  const race = createAppRace('tokyo', { mode: 'custom', rivals: 0, traffic: 'off', items: false });
  race.phase = 'racing';
  return race;
}

test('(f) a car on the run-on deck meets the passing train through the shared knock, then player crash or traffic carry', () => {
  const seed = 7, station = TOKYO_RAIL.to + 30, lateral = TOKYO_TRAIN.lateral + tokyoRunOnCentre(station);
  // Player on the run-on deck in the train's path.
  let race = appRace(seed);
  race.elapsed = headAt(seed, station - 2.2) - .2;
  Object.assign(race.player, { distance: station, x: lateral, altitude: DECK, verticalSpeed: 0, speed: 2, cooldown: 0, collisions: 0 });
  for (let i = 0; i < 30 && !race.player.impact; i++) stepRace(race, {}, DT);
  assert.equal(race.player.impact?.kind, 'barrier', 'the player is hit on the run-on deck');
  assert.ok(race.player.recovery?.impact, 'and starts the crash animation');
  assert.equal(race.player.altitude, DECK, 'still on the run-on deck');
  // Traffic placed on the run-on deck: the same knock and carry.
  race = appRace(seed);
  race.elapsed = headAt(seed, station - 2.2) - .2;
  race.player.distance = 0;
  const other = { x: lateral, homeX: lateral, distance: station, speed: 2, cruise: 2, altitude: DECK, cooldown: 0, color: 0 };
  race.traffic.push(other);
  for (let i = 0; i < 30 && !other.cooldown; i++) stepRace(race, {}, DT);
  assert.ok(Math.abs(other.cooldown - 1.5) < 1e-9, 'traffic knocked by the train on the run-on deck');
  assert.ok(other.carry, 'and carried');
});

test('(g) a reset near either deck end seats the car clear of the girder and the train', () => {
  const seed = 7;
  for (const t of [arrival(seed, 1, TOKYO_RAIL.to + 40), arrival(seed, -1, TOKYO_RAIL.from - 40), arrival(seed, 1, TOKYO_RAIL.from - 60), 5]) {
    for (const station of [TOKYO_RAIL.from - 80, TOKYO_RAIL.from - 30, TOKYO_RAIL.from + 10, TOKYO_RAIL.to - 10, TOKYO_RAIL.to + 30, TOKYO_RAIL.to + 80]) {
      for (const [x, altitude] of [[-4, DECK], [-4, 0], [0, 0]]) {
        const race = appRace(seed), car = race.player;
        race.elapsed = t;
        Object.assign(car, { distance: station, x, altitude, verticalSpeed: 0, speed: 0 });
        stepRace(race, {}, DT);
        if (!car.recovery) assert.ok(requestRaceReset(race));
        while (car.recovery) {
          stepRace(race, {}, DT);
          if (!car.recovery?.reseated && car.recovery) continue;
          assert.ok(!insideGirder(car), `seat ${car.distance.toFixed(1)} m, ${car.altitude.toFixed(2)} m clear of the girder`);
          if(altitude===DECK&&inBand(station,x))assert.ok(car.altitude >= DECK, 'the landing body stays above the girder');
          else assert.ok(car.altitude + 1.8 <= UNDER, 'the landing body stays below the girder');
          assert.ok(!race.props.some(prop => propTouches(prop, car, car.distance)), `seat ${car.distance.toFixed(1)} m clear of the train`);
        }
      }
    }
  }
});

test('(h) FLY from the run-on deck reaches the 12 m flight maximum, over the train too: no structure cap', () => {
  for (const hz of RATES) {
    const dt = 1 / hz, race = fresh(), car = race.player;
    Object.assign(car, { distance: TOKYO_RAIL.to + 5, x: -4, altitude: DECK, verticalSpeed: 0, speed: 30, fuel: 100 });
    for (let i = 0; i < 2 * hz; i++) stepRace(race, { fly: true, throttle: true }, dt);
    assert.equal(car.altitude, MAX_FLIGHT, `12 m above the run-on deck at ${hz} Hz`);
  }
  const seed = 7, station = TOKYO_RAIL.to + 30, race = appRace(seed), car = race.player;
  race.elapsed = headAt(seed, station - 2.2) - .2;
  Object.assign(car, { distance: station, x: TOKYO_TRAIN.lateral + tokyoRunOnCentre(station), altitude: MAX_FLIGHT, verticalSpeed: 0, speed: 20, fuel: 100 });
  for (let i = 0; i < 60; i++) {
    stepRace(race, { fly: true, throttle: true }, DT); // FLY thrust needs 18 m/s; the train runs at 20 beneath
    assert.equal(car.altitude, MAX_FLIGHT, 'over the passing train at the flight maximum');
  }
  assert.equal(car.collisions, 0, 'the train passes beneath');
});
