import test from 'node:test';
import assert from 'node:assert/strict';
import { stepRace, setLayoutSeed, requestRaceReset } from '../src/game.js';
import { createRace } from '../src/race-factory.ts';
import { propTouches } from '../src/car-collisions.js';
import { TOKYO_RAIL, TOKYO_RAIL_LINE, TOKYO_TRAIN, tokyoRailLateral, tokyoTrainParts } from '../src/tokyo-layout.ts';
import { TOKYO_TRAIN_SPEED, tokyoTrainShift, tokyoTrainState } from '../src/tokyo-train-motion.ts';
import { PROP_HIT_RESET } from '../src/prop-carry.ts';

// Tokyo's deck train passes through on a seeded race-time schedule (owner, 2026-12-06): it runs the whole line past
// both deck ends, hits what stands in its path through the shared knock, carries it, and the player is reset as by R.
// Rules: .claude/rules/drivable-structures.md, .claude/rules/safe-respawn.md.
const DECK = TOKYO_TRAIN.height, ROAD_EDGE = 11.05, HALF_WIDTH = 1.925, DT = 1 / 60;
const isTrain = prop => prop.kind === 'train' && prop.bottom === DECK;
const trainAt = race => race.props.filter(isTrain).map(p => [p.from, p.to, p.left, p.right]);

function fresh(seed = 7) {
  setLayoutSeed(() => seed);
  const race = createRace('tokyo', { mode: 'custom', rivals: 0, traffic: 'off', items: false });
  race.phase = 'racing';
  return race;
}

/** The first race time (on the 60 Hz grid) at which a pass running `dir` brings its head to `station`. */
function arrival(seed, dir, station) {
  for (let step = 0; step < 60 * 1200; step++) {
    const state = tokyoTrainState(seed, step * DT);
    if (state && Math.sign(state.speed) === dir && (dir > 0 ? state.head >= station : state.head <= station)) return step * DT;
  }
  throw new Error(`no ${dir} pass reaches ${station} m`);
}

test('the line runs straight along the deck and curves left beyond each end, continuous in value and slope (f)', () => {
  assert.ok(TOKYO_RAIL_LINE.from <= TOKYO_RAIL.from - 200 && TOKYO_RAIL_LINE.to >= TOKYO_RAIL.to + 200, 'hundreds of metres past both ends');
  for (let at = TOKYO_RAIL.from; at <= TOKYO_RAIL.to; at += 5) assert.equal(tokyoRailLateral(at), TOKYO_TRAIN.lateral, `on the deck at ${at} m`);
  const slope = (at, h) => (tokyoRailLateral(at + h) - tokyoRailLateral(at)) / h;
  for (const end of [TOKYO_RAIL.from, TOKYO_RAIL.to]) {
    for (const eps of [1e-3, 1e-2]) assert.ok(Math.abs(tokyoRailLateral(end + eps) - tokyoRailLateral(end - eps)) < 1e-4, `value continuous at ${end}`);
    assert.ok(Math.abs(slope(end, 1e-3) - slope(end, -1e-3)) < 1e-4, `slope continuous at ${end}`);
    const out = end === TOKYO_RAIL.to ? 1 : -1;
    for (let u = 1; u < 300; u++) {
      assert.ok(tokyoRailLateral(end + out * u) < tokyoRailLateral(end + out * (u - 1)), 'curves left (the train side), away from the road');
      assert.ok(Math.abs(slope(end + out * u, 1e-3) - slope(end + out * u, -1e-3)) < 1e-3, `C1 at ${u} m past the end`);
    }
    assert.ok(-tokyoRailLateral(end + out * 80) - HALF_WIDTH > ROAD_EDGE, 'clear of the road 80 m past the end');
    assert.ok(-tokyoRailLateral(end + out * 50) - HALF_WIDTH < ROAD_EDGE, 'still over the road near the end');
  }
});

test('the schedule is a function of the layout seed and race time only (a)', () => {
  const passes = new Map();
  for (const seed of [1, 7, 99, 123456]) {
    let previous = null, end = -Infinity, list = [];
    for (let step = 0; step <= 60 * 1000; step++) {
      const t = step * DT, state = tokyoTrainState(seed, t);
      assert.deepEqual(state, tokyoTrainState(seed, t), 'one time, one place');
      assert.equal(Number.isNaN(tokyoTrainShift(seed, t)), state === null, 'shift NaN exactly between passes');
      if (state) {
        assert.equal(Math.abs(state.speed), TOKYO_TRAIN_SPEED, 'a steady speed');
        assert.ok(Math.abs(state.head - state.tail) - (tokyoTrainParts().at(-1).to - tokyoTrainParts()[0].from) < 1e-9);
        if (!previous) {
          if (list.length) {
            const gap = t - end;
            assert.ok(gap >= 3 - 2 * DT && gap <= 9 + 2 * DT, `gap ${gap.toFixed(2)} s`);
          }
          list.push({ start: t, dir: Math.sign(state.speed), head: state.head });
        }
        else if (Math.sign(previous.speed) === Math.sign(state.speed)) assert.ok(Math.abs(state.head - previous.head - state.speed * DT) < 1e-6, 'no jump within a pass');
        end = t;
      }
      previous = state;
    }
    assert.ok(list.length >= 15, `${list.length} passes in 1000 s`);
    for (const pass of list) assert.ok(pass.dir > 0 ? pass.head <= TOKYO_RAIL_LINE.from + 1 : pass.head >= TOKYO_RAIL_LINE.to - 1, 'each pass enters at a line end');
    assert.ok(new Set(list.map(p => p.dir)).size === 2, 'both directions occur');
    passes.set(seed, list.map(p => `${p.start.toFixed(3)}:${p.dir}`).join());
  }
  assert.equal(new Set(passes.values()).size, passes.size, 'different seeds, different schedules');

  // In a race, 60 Hz stepping gives the direct evaluation, wherever the car is.
  const runs = [[0, 0, 0], [5000, 6, DECK], [9000, 0, 0]].map(([distance, x, altitude]) => {
    const race = fresh(7), seen = [];
    Object.assign(race.player, { distance, x, altitude, verticalSpeed: 0 });
    for (let i = 0; i < 60 * 90; i++) {
      stepRace(race, {}, DT);
      if (i % 30) continue;
      const shift = tokyoTrainShift(race.layoutSeed, race.elapsed), parts = race.props.filter(isTrain);
      assert.equal(race.layoutSeed, 7);
      if (Number.isNaN(shift)) assert.ok(parts.every(p => p.right < -1000), 'untouchable between passes');
      else for (const [k, part] of tokyoTrainParts(shift).entries()) {
        assert.ok(Math.abs(parts[k].from - part.from) < 1e-9, `part ${k} at its scheduled station`);
        const mid = (part.from + part.to) / 2;
        if (mid < TOKYO_RAIL_LINE.from || mid > TOKYO_RAIL_LINE.to) assert.ok(parts[k].right < -1000, 'off the line: untouchable');
        else assert.ok(parts[k].left <= tokyoRailLateral(mid) - HALF_WIDTH + 1e-9 && parts[k].right >= tokyoRailLateral(mid) + HALF_WIDTH - 1e-9, 'follows the line');
      }
      assert.ok(race.props.every((p, j) => !j || race.props[j - 1].from <= p.from), 'race.props stay sorted');
      seen.push(JSON.stringify(trainAt(race)));
    }
    return seen;
  });
  assert.deepEqual(runs[1], runs[0], 'car on the deck: same train');
  assert.deepEqual(runs[2], runs[0], 'car far past: same train');
});

/** A player stopped on the deck in the train's lane, `lead` m ahead of its head, a few frames before it arrives. */
function parked(dir, station = 5090, seed = 7) {
  const race = fresh(seed), front = dir > 0 ? station - 2.2 : station + 2.2;
  race.elapsed = arrival(seed, dir, front) - 0.2;
  Object.assign(race.player, { distance: station, x: TOKYO_TRAIN.lateral, altitude: DECK, verticalSpeed: 0, speed: 4, cooldown: 0, collisions: 0 });
  return race;
}

test('a car stopped on the deck in the train\'s path is hit through knock and carried at the train\'s speed (b)', () => {
  for (const dir of [1, -1]) {
    const race = parked(dir), car = race.player, x = car.x;
    for (let i = 0; i < 30 && !car.impact; i++) stepRace(race, {}, DT);
    assert.equal(car.impact?.kind, 'barrier', `hit by a ${dir > 0 ? 'forward' : 'backward'} train`);
    assert.equal(car.collisions, 1);
    assert.ok(car.impact.speedLost > 0 && car.speed < 4, 'speed lost through knock');
    assert.notEqual(car.x, x, 'shoved sideways through knock');
    assert.ok(car.impact.intensity >= .25, 'strong enough for the impact shake');
    const from = car.distance;
    for (let i = 0; i < 30; i++) stepRace(race, {}, DT);
    assert.ok(Math.abs(car.distance - from - dir * TOKYO_TRAIN_SPEED * 30 * DT) < 1, `carried ${(car.distance - from).toFixed(1)} m with the train`);
    assert.equal(car.altitude, DECK, 'still on the deck while carried');
    assert.equal(car.collisions, 1, 'one hit, not one per frame');
  }
});

test('the automatic reset follows the hit after PROP_HIT_RESET and behaves as R (c)', () => {
  assert.ok(PROP_HIT_RESET >= 1 && PROP_HIT_RESET <= 1.5);
  for (const dir of [1, -1]) {
    const race = parked(dir), car = race.player;
    for (let i = 0; i < 30 && !car.impact; i++) stepRace(race, {}, DT);
    let before = null;
    while (!car.recovery && race.elapsed < car.impact.time + 3) { before = { distance: car.distance, speed: car.speed }; stepRace(race, {}, DT); }
    assert.ok(car.recovery, 'reset automatically');
    const after = race.elapsed - car.impact.time;
    assert.ok(after >= PROP_HIT_RESET - DT && after <= PROP_HIT_RESET + 2 * DT, `reset ${after.toFixed(3)} s after the hit`);
    assert.equal(car.recovery.reason, 'reset', 'the R reset');
    assert.ok(car.recovery.seat.distance <= before.distance - 28 + dir * TOKYO_TRAIN_SPEED * DT + 1e-6, 'seated like R, 28 m back');
    assert.equal(requestRaceReset(race), false, 'one reset at a time, like R');
    while (car.recovery) stepRace(race, {}, DT);
    assert.equal(car.altitude, 0, 'landed on the road');
    assert.equal(car.x, 0);
    assert.ok(!race.props.some(prop => propTouches(prop, car, car.distance)), 'seated clear of every prop');
    const at = car.distance;
    stepRace(race, {}, DT);
    assert.ok(Math.abs(car.distance - at) < 2, 'no longer carried');
  }
});

// The deck end is no longer open: the run-on viaduct carries the deck on (tests/tokyo-run-on.test.js).
test('a car carried past the deck end rides onto the run-on deck without a drop, then is reset as on the deck (c)', () => {
  const race = parked(1, TOKYO_RAIL.to - 8), car = race.player;
  for (let i = 0; i < 30 && !car.impact; i++) stepRace(race, {}, DT);
  assert.ok(car.impact);
  let farthest = car.distance;
  while (race.elapsed < car.impact.time + 3) {
    stepRace(race, {}, DT);
    if (car.recovery) break;
    assert.equal(car.altitude, DECK, `on the deck at ${car.distance.toFixed(1)} m`);
    farthest = Math.max(farthest, car.distance);
  }
  assert.ok(farthest > TOKYO_RAIL.to, 'carried across the joint onto the run-on deck');
  assert.equal(car.falls, 0, 'no fall at the joint');
  assert.equal(car.recovery?.reason, 'reset', 'the R reset, as on the deck');
  while (car.recovery) stepRace(race, {}, DT);
  assert.equal(car.altitude, 0, 'back on the road');
});

test('no Tokyo reset lands in danger, across deck positions and race times (d)', () => {
  const seed = 7;
  for (const t of [arrival(seed, 1, 4900), arrival(seed, 1, 5150), arrival(seed, -1, 5200), arrival(seed, -1, 4950), 5]) {
    for (let station = TOKYO_RAIL.from - 40; station <= TOKYO_RAIL.to + 40; station += 30) for (const [x, altitude] of [[TOKYO_TRAIN.lateral, DECK], [6, DECK], [0, 0]]) {
      const race = fresh(seed), car = race.player;
      race.elapsed = t;
      Object.assign(car, { distance: station, x, altitude, verticalSpeed: 0, speed: 0 });
      stepRace(race, {}, DT);
      if (!car.recovery) assert.ok(requestRaceReset(race));
      while (car.recovery) {
        stepRace(race, {}, DT);
        if (car.recovery?.reseated || !car.recovery) assert.ok(!race.props.some(prop => propTouches(prop, car, car.distance)), `seat ${car.distance.toFixed(1)} m clear at t=${race.elapsed.toFixed(2)}`);
      }
    }
  }
});

test('a traffic car hit by the train takes the same knock and carry, and is left clear (e)', () => {
  const seed = 7, station = 5090, race = fresh(seed);
  // The head level with station − 2.2 m exactly (the grid step overshoots by up to 0.33 m, which moves the first contact
  // across the car's reach and made this case depend on where the schedule happens to fall on the 60 Hz grid).
  const first = arrival(seed, 1, station - 2.2);
  race.elapsed = first - (tokyoTrainState(seed, first).head - (station - 2.2)) / TOKYO_TRAIN_SPEED - 0.2;
  const other = { x: TOKYO_TRAIN.lateral, homeX: TOKYO_TRAIN.lateral, distance: station, speed: 2, cruise: 2, altitude: DECK, cooldown: 0, color: 0 };
  race.traffic.push(other);
  for (let i = 0; i < 30 && !other.cooldown; i++) stepRace(race, {}, DT);
  assert.ok(Math.abs(other.cooldown - 1.5) < 1e-9, 'knock started the shared 1.5 s grace');
  assert.ok(Math.abs(other.speed - 2 * .45) < .1, 'knock kept 45%');
  assert.notEqual(other.x, TOKYO_TRAIN.lateral, 'knock shoved it sideways');
  const from = other.distance;
  for (let i = 0; i < 30; i++) stepRace(race, {}, DT);
  assert.ok(Math.abs(other.distance - from - TOKYO_TRAIN_SPEED * 30 * DT) < 1, `carried ${(other.distance - from).toFixed(1)} m`);
  for (let i = 0; i < 60 * PROP_HIT_RESET; i++) stepRace(race, {}, DT);
  assert.ok(!race.props.some(prop => isTrain(prop) && propTouches(prop, other, other.distance)), 'left clear of the train');
});
