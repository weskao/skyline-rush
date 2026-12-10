import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRace, startRace, stepRace, requestRaceReset, RACE_TRACKS, ROAD_LIMIT, STEER_RAMP, CROSSWIND_SPEED } from '../src/game.js';
import { DRIFT_LATERAL } from '../src/drive-rules.ts';
import { COURSE_TRACKS, isModeTrack } from '../src/race-tracks.ts';
import { CIRCUIT_ID } from '../src/circuit-track.ts';
import { laneInput, steerToward } from '../scripts/pickup-economy.mjs';

// Owner, 2026-11-29, seventh report: AUTO (F2) on or off, the car keeps going where its nose points instead of
// turning by itself to hold its lane. On a straight a press moves the car a little and the nose stays straight
// (v0.33.0); released in a bend the nose keeps its direction and the car runs wide; a held lock turns the nose with
// the road up to its grip, so a U-turn at speed needs a drift or the brake. Rail assist is a separate opt-in setting
// (rule: .claude/rules/vehicle-road-stability.md "Steering, bends and rail contact").
const TRACKS = [...Object.keys(RACE_TRACKS), ...Object.keys(COURSE_TRACKS), CIRCUIT_ID];
const modeOf = id => id === CIRCUIT_ID ? 'circuit' : 'time';
/** AUTO as `src/main.js` sent it on 2ddb4091: an automatic throttle plus the idle lane assist the sixth report removed. */
const AUTO = { throttle: true, laneAssist: true };
const HANDS_OFF = { throttle: true };
/** Metres into Neon's 1 km straight from 5996 m: no bend and no section (crosswind, tunnel) acts. */
const NEON_STRAIGHT = 6300;
/** The circuit's right-hand bend: outward is -x. */
const CIRCUIT_BEND = 500;
const sideways = speed => Math.min(9, speed * .22); // m/s at full lock (v0.33.0)

function racing(id, mode = modeOf(id), hz = 60) {
  const race = createRace(id, { mode }); startRace(race);
  while (race.phase !== 'racing') stepRace(race, {}, 1 / hz);
  Object.assign(race, { traffic: [], rivals: [], pickups: [], rings: [] });
  race.hazards = [];
  return race;
}

/** A car at `distance` on `id`, `x` across the road, holding `speed`. */
function placed(id, distance, x, { hz = 60, speed = 88, steering = 0, ...state } = {}) {
  const race = racing(id, modeOf(id), hz), car = race.player;
  Object.assign(car, { distance, speed, x, steering, ...state });
  return { race, car, step: (input, n = 1) => { for (let i = 0; i < n; i++) { car.speed = speed; stepRace(race, input, 1 / hz); } } };
}

/** A full start-to-finish run; lateral deviation is sampled only while no contact or recovery has moved the car. */
function drive(id, input, { lane = 2.5, hz = 60 } = {}) {
  const race = racing(id, modeOf(id), hz), car = race.player, dt = 1 / hz;
  car.x = lane;
  const run = { dev: 0, hard: 0, scrapes: 0 };
  for (let steps = 0; race.phase === 'racing' && steps < hz * 900; steps++) {
    const rail = car.railContactSide, scrape = car.scrape;
    stepRace(race, typeof input === 'function' ? input(car, race) : input, dt);
    if (!rail && car.railContactSide) run.hard++;
    if (car.scrape !== scrape) run.scrapes++;
    if (!car.recovery && car.cooldown === 0) run.dev = Math.max(run.dev, Math.abs(car.x - lane));
  }
  run.finished = race.phase !== 'racing';
  return run;
}

/** A driver holding `lane` as a player would: it steers into each bend and drifts one tighter than 70% of grip. */
const racer = (lane, nitro) => (car, race) => {
  if (nitro) car.nitroTime = 2;
  return { throttle: true, ...laneInput(race, car, lane) };
};

// The seventh report's core: nothing steers a released car. The sixth report's AUTO lane hold (2ddb4091) and v0.33.0's
// corner push turned it to follow the road; now only the road turning under a held nose moves it.
test('released on every track, AUTO on or off: the same path start to finish, and a nose on the road\'s line holds its x', () => {
  for (const id of TRACKS) {
    const [manual, auto] = [HANDS_OFF, AUTO].map(input => {
      const race = racing(id), car = race.player, path = [];
      car.x = 2.5;
      let held = 0;
      for (let steps = 0; race.phase === 'racing' && steps < 60 * 900; steps++) {
        const x = car.x, heading = car.heading, contacts = car.collisions + car.falls, recovering = !!car.recovery, cooled = car.cooldown === 0;
        const shortcut = car.tokyoShortcut;
        stepRace(race, input, 1 / 60);
        path.push(car.x, car.heading, car.steering);
        assert.equal(car.steering, 0, `${id} ${car.distance.toFixed(1)} m: a lock appeared by itself`);
        // Only contact handling, recovery and crosswind may move a released car whose nose is on the road's line.
        if (recovering || car.recovery || !cooled || car.collisions + car.falls !== contacts || car.section === 'crosswind') continue;
        // Tokyo changes its lateral origin at route joins.
        if (heading === 0 && car.heading === 0 && shortcut === car.tokyoShortcut) {
          assert.equal(car.x, x, `${id} ${car.distance.toFixed(1)} m, AUTO ${!!input.laneAssist}: moved ${x} -> ${car.x} by itself`);
          held++;
        }
      }
      assert.ok(race.phase !== 'racing', `${id}: did not finish`);
      assert.ok(held > 1000, `${id}: only ${held} steps checked`);
      return path;
    });
    assert.deepEqual(auto, manual, `${id}: AUTO changed the lateral path`);
  }
});

// Stormline's street corner turns the road 115 degrees within 4 m; Dune's S-bends are a graph course edge.
test('an authored kink turns a released nose no faster than a 60 m radius, and a graph course edge turns it by its own bend', () => {
  const kink = placed('stormline-megacity', 11370, 0);
  while (kink.car.distance < 11400) {
    const heading = kink.car.heading;
    kink.step(HANDS_OFF);
    assert.ok(Math.abs(kink.car.heading - heading) <= 88 / 60 / 60 + 1e-12, `Stormline kink spun the nose ${heading} -> ${kink.car.heading}`);
  }
  assert.ok(kink.car.x < -1, `the kink ran the car wide: ${kink.car.x}`);
  const race = racing('dune-tempest'), car = race.player;
  assert.ok(race.course, 'a graph course');
  car.x = -3;
  let turned = 0;
  for (let i = 0; i < 60 * 60 && race.phase === 'racing'; i++) {
    const heading = car.heading, contacts = car.collisions + car.falls;
    stepRace(race, HANDS_OFF, 1 / 60);
    if (!car.recovery && car.collisions + car.falls === contacts && car.heading !== heading) turned++;
  }
  assert.ok(turned > 60, `Dune's edges turned the nose on only ${turned} steps`);
});

test('held full lock moves the car min(9, .22 v) m/s, both ways, at cruise, NITRO and crawl, AUTO on or off', () => {
  for (const [speed, nitro] of [[88, false], [118, true], [20, false]]) for (const dir of [1, -1]) for (const input of [HANDS_OFF, AUTO]) {
    const { car, step } = placed('neon', NEON_STRAIGHT, -dir * 9, { speed, steering: dir, nitroTime: nitro ? 9 : 0 });
    for (let i = 0; i < 30; i++) {
      const x = car.x;
      step({ ...input, steer: dir });
      assert.ok(Math.abs(car.x - x - dir * sideways(car.speed) / 60) < 1e-9, `${speed} m/s, dir ${dir}: moved ${(car.x - x) * 60} m/s`);
    }
  }
});

test('a held part lock moves in proportion: sensitivity 0.4 is 0.4 of full lock', () => {
  const { car, step } = placed('neon', NEON_STRAIGHT, -5, { steering: .4 });
  const x = car.x;
  step({ throttle: true, steer: .4 }, 60);
  assert.ok(Math.abs(car.x - x - .4 * 9) < 1e-9, `moved ${car.x - x} m in a second`);
});

test('released, the car stops moving sideways within STEER_RAMP and then holds its x, at 30, 60 and 120 FPS, AUTO on or off', () => {
  for (const hz of [30, 60, 120]) for (const input of [HANDS_OFF, AUTO]) {
    const { car, step } = placed('neon', NEON_STRAIGHT, -8, { hz });
    step({ ...input, steer: 1 }, hz / 2);
    step(input, Math.ceil(STEER_RAMP * hz));
    assert.equal(car.steering, 0, `${hz} Hz: the lock unwound`);
    const x = car.x;
    step(input, hz);
    assert.equal(car.x, x, `${hz} Hz, AUTO ${!!input.laneAssist}: kept moving ${x} -> ${car.x}`);
  }
});

// Owner, 2026-11-28 (third and fifth reports): a slight press moved the whole car a long way. v0.33.0: a tap moves the
// car about half a metre, the same at any frame rate and at any speed above 41 m/s.
test('a short tap moves the car a little, the same at cruise and NITRO and at 30, 60 and 120 FPS', () => {
  for (const [seconds, metres, rates] of [[.1, .6, [30, 60, 120]], [.15, 1.35, [60, 120]], [.2, 1.8, [30, 60, 120]]]) {
    for (const hz of rates) for (const speed of [88, 118]) {
      const { car, step } = placed('neon', NEON_STRAIGHT, 0, { hz, speed });
      for (let i = 0; i < hz; i++) step({ throttle: true, steer: i < Math.round(seconds * hz) ? 1 : 0 });
      assert.ok(Math.abs(car.x - metres) < 1e-9, `${seconds} s at ${speed} m/s, ${hz} Hz: moved ${car.x} m`);
      assert.ok(!car.railContactSide && !car.scrape, 'never near the rail');
    }
  }
});

test('counter-steer reverses the car at once, and a lane change ends when the driver lets go', () => {
  const { car, step } = placed('neon', NEON_STRAIGHT, -5);
  step({ throttle: true, steer: 1 }, 30);
  let x = car.x;
  step({ throttle: true, steer: -1 }, Math.ceil(STEER_RAMP * 60));
  assert.ok(car.steering < 0, `the lock crossed over: ${car.steering}`);
  x = car.x;
  step({ throttle: true, steer: -1 });
  assert.ok(car.x < x, 'moving back left');
  step(HANDS_OFF, Math.ceil(2 * STEER_RAMP * 60));
  x = car.x;
  step(HANDS_OFF, 60);
  assert.equal(car.x, x, 'stopped in its new lane');
});

test('a held lock spends grip on the bend: toward the inside it keeps the nose on the road\'s line and moves less than on a straight', () => {
  const travel = (id, distance, steer) => {
    const { car, step } = placed(id, distance, 0);
    step({ throttle: true, steer }, 30);
    return car;
  };
  const straight = travel('neon', NEON_STRAIGHT, .5), inside = travel(CIRCUIT_ID, CIRCUIT_BEND, .5), outside = travel(CIRCUIT_ID, CIRCUIT_BEND, -.5);
  assert.equal(straight.heading, 0, 'a straight never angles the nose');
  assert.equal(inside.heading, 0, 'half lock holds the circuit bend at 88 m/s');
  assert.ok(inside.x > 0 && inside.x < straight.x / 2, `inside ${inside.x} vs straight ${straight.x}`);
  assert.ok(outside.heading < 0 && outside.x < -2 * straight.x, `toward the outside the nose runs wide: ${outside.x}`);
});

// Seventh report: released in a bend, the car keeps going where its nose points.
test('released in a bend the car runs wide to the outer rail, AUTO on or off: one contact, the rail lines the nose up', () => {
  // Both bends turn right at these distances: outward is -x.
  for (const [id, from] of [[CIRCUIT_ID, CIRCUIT_BEND], ['coast', 2700]]) for (const input of [HANDS_OFF, AUTO]) for (const lane of [-6, 0, 6]) {
    const { car, step } = placed(id, from, lane), label = `${id} lane ${lane}, AUTO ${!!input.laneAssist}`;
    let previous = lane, met = false;
    for (let i = 0; i < 3 * 60; i++) {
      step(input);
      if (!met && (car.railContactSide || car.scrape)) {
        met = true;
        assert.equal(car.heading, 0, `${label}: the rail lines the nose up`);
      }
      if (met) continue;
      assert.ok(car.x < previous, `${label} step ${i}: did not keep running wide (${previous} -> ${car.x})`);
      previous = car.x;
    }
    assert.ok(met, `${label}: never reached the rail`);
    assert.ok(car.collisions <= 1, `${label}: ${car.collisions} hits, a clamp -> shove loop`);
  }
});

// Owner, 2026-11-29: "a U-turn needs a drift or slowing down to get through quickly".
test('a bend tighter than grip: a steering driver runs wide to the rail at speed, and slowing down or drifting gets through', () => {
  // Neon's underpass corner tightens to a 119 m radius: GRIP holds it up to about sqrt(65 x 119) = 88 m/s.
  const through = (speed, input) => {
    const { race, car, step } = placed('neon', 700, 0, { speed });
    let met = false;
    while (car.distance < 900) { step({ throttle: true, ...input(race, car) }); met ||= !!(car.railContactSide || car.scrape); }
    return met;
  };
  const steering = (race, car) => ({ steer: steerToward(race, car, 0) });
  for (const speed of [100, 118]) {
    assert.ok(through(speed, steering), `${speed} m/s: a held lock took a bend tighter than grip`);
    assert.ok(through(speed, () => ({ steer: 1 })), `${speed} m/s: full lock took a bend tighter than grip`);
    assert.ok(!through(speed, (race, car) => laneInput(race, car, 0)), `${speed} m/s: the drift met the rail`);
  }
  for (const speed of [62, 80, 88]) assert.ok(!through(speed, steering), `${speed} m/s: steering met the rail within grip`);
});

// Owner, 2026-11-29: like a kart racer's smart steering, off by default, it never takes the bend for the player.
test('rail assist keeps a released car off the rail in a bend within grip, only straightening the nose: never inward, no ping-pong', () => {
  for (const hz of [30, 60, 120]) for (const [id, from, speed] of [[CIRCUIT_ID, CIRCUIT_BEND, 88], [CIRCUIT_ID, CIRCUIT_BEND, 118], ['coast', 2700, 88]]) {
    for (const lane of [-6, 0, 6]) for (const input of [HANDS_OFF, AUTO]) {
      const { car, step } = placed(id, from, lane, { hz, speed }), label = `${id} ${speed} m/s lane ${lane} ${hz} Hz`;
      let previous = lane;
      for (let i = 0; i < 5 * hz; i++) {
        step({ ...input, railAssist: true });
        assert.ok(!car.railContactSide && !car.scrape, `${label}: met the rail`);
        assert.ok(car.x <= previous && car.heading <= 0, `${label} step ${i}: turned inward (${previous} -> ${car.x}, ${car.heading})`);
        previous = car.x;
      }
      assert.equal(car.steering, 0, `${label}: the assist never shows as a lock`);
    }
  }
});

test('rail assist never takes a bend tighter than grip, never fights a lock toward the rail and is inert on a straight', () => {
  const meets = (id, distance, speed, input) => {
    const { car, step } = placed(id, distance, 0, { speed });
    for (let i = 0; i < 3 * 60; i++) { step({ throttle: true, railAssist: true, ...input }); if (car.railContactSide || car.scrape) return true; }
    return false;
  };
  assert.ok(meets('neon', 700, 118, {}), 'NITRO through Neon\'s underpass still needs a drift or the brake');
  assert.ok(meets(CIRCUIT_ID, CIRCUIT_BEND, 88, { steer: -1 }), 'a lock toward the rail reaches it');
  const tap = railAssist => {
    const { car, step } = placed('neon', NEON_STRAIGHT, 0), path = [];
    for (let i = 0; i < 120; i++) { step({ throttle: true, steer: i < 30 ? -1 : 0, railAssist }); path.push(car.x); }
    return path;
  };
  assert.deepEqual(tap(true), tap(false));
});

// Owner, 2026-11-28: AUTO is an automatic throttle only. 2ddb4091 still kept the lane after 1.5 s idle.
test('AUTO changes only the throttle: the same lateral path as AUTO off released, steering, drifting and flying', () => {
  const cases = [['released', {}, {}, 4], ['long idle', {}, { idle: 99 }, 2], ['steering', { steer: .5 }, {}, 4], ['drifting', { brake: true, steer: -1 }, {}, 4], ['flying', {}, { altitude: 3 }, 2]];
  for (const hz of [30, 60, 120]) for (const [name, extra, state, seconds] of cases) {
    const [auto, manual] = [AUTO, HANDS_OFF].map(input => {
      const { car, step } = placed(CIRCUIT_ID, CIRCUIT_BEND, 0, { hz, ...state }), path = [];
      for (let i = 0; i < seconds * hz; i++) { step({ ...input, ...extra }); path.push([car.x, car.steering, car.distance]); }
      return path;
    });
    assert.deepEqual(auto, manual, `${name} at ${hz} Hz`);
  }
});

test('AUTO never centres a released car', () => {
  const { car, step } = placed('neon', NEON_STRAIGHT, 3.6, { speed: 40 });
  step(AUTO, 60);
  assert.equal(car.x, 3.6);
});

test('brake, FLY, BOOST and NITRO alone never move the car sideways on a straight, nor steer it in a bend', () => {
  for (const [name, press] of [['brake', { brake: true }], ['fly', { fly: true }], ['boost', { boost: true }], ['nitro', { nitro: true }]]) {
    const { car, step } = placed('neon', NEON_STRAIGHT, 1.5, { fuel: 100, nitro: 3 });
    step({ throttle: true, ...press }, 90);
    assert.equal(car.x, 1.5, name);
    assert.equal(car.heading, 0, `${name}: the nose stays straight`);
    const bend = placed(CIRCUIT_ID, CIRCUIT_BEND, 1.5, { fuel: 100, nitro: 3 });
    bend.step({ throttle: true, ...press }, 30);
    assert.equal(bend.car.steering, 0, `${name}: no lock in the bend`);
    assert.ok(bend.car.x < 1.5 && bend.car.heading < 0, `${name}: runs wide in the bend as released`);
  }
});

test('a flying car runs wide through a bend exactly as a grounded one', () => {
  const path = state => {
    const { car, step } = placed(CIRCUIT_ID, CIRCUIT_BEND, 0, state), out = [];
    for (let i = 0; i < 30; i++) { step(HANDS_OFF); out.push(car.x); }
    return { out, car };
  };
  const air = path({ altitude: 8 }), ground = path({});
  assert.ok(air.car.altitude > 0, 'still airborne');
  assert.ok(ground.out.at(-1) < -.5, `ran wide: ${ground.out.at(-1)}`);
  assert.deepEqual(air.out, ground.out);
});

test('a drift slides steering x min(9, .22 v) x DRIFT_LATERAL m/s', () => {
  const { car, step } = placed('neon', NEON_STRAIGHT, 8);
  let drifted = 0;
  for (let i = 0; i < 90; i++) {
    const x = car.x;
    step({ brake: true, steer: -1 });
    if (!car.drift) continue;
    drifted++;
    assert.ok(Math.abs(car.x - x - car.steering * sideways(car.speed) * DRIFT_LATERAL / 60) < 1e-9, `step ${i}: ${(car.x - x) * 60} m/s`);
  }
  assert.ok(drifted > 30, `drifted ${drifted} steps`);
});

test('crosswind moves a released car CROSSWIND_SPEED toward its section dir, on top of where its nose takes it', () => {
  for (const [id, distance, dir] of [['canyon', 1700, 1], ['canyon', 7800, -1]]) {
    const run = wind => {
      const { race, car, step } = placed(id, distance, 0);
      if (!wind) race.sections = race.sections.filter(s => s.type !== 'crosswind');
      step(HANDS_OFF, 30);
      return car;
    };
    const blown = run(true), calm = run(false);
    assert.equal(blown.section, 'crosswind');
    assert.ok(Math.abs(blown.x - calm.x - dir * CROSSWIND_SPEED / 2) < 1e-9, `${id} ${distance} m: ${blown.x} vs ${calm.x}`);
  }
});

/** Steered into the rail with `lock` held, then released for `seconds`. */
function railContact(trackId, distance, x, lock, seconds, hz = 60) {
  const { race, car } = placed(trackId, distance, x, { hz, steering: lock }), path = [];
  for (let i = 0; i < 3 * hz && !car.railContactSide && !car.scrape; i++) { car.speed = 88; stepRace(race, { throttle: true, steer: lock }, 1 / hz); }
  const hit = { hard: car.railContactSide !== 0 && !car.scrape, scrape: car.scrape, x: car.x, speed: car.speed, distance: car.distance, collisions: car.collisions };
  for (let i = 0; i < seconds * hz; i++) {
    stepRace(race, HANDS_OFF, 1 / hz);
    path.push({ x: car.x, steering: car.steering, speed: car.speed, distance: car.distance });
  }
  return { car, hit, path, unwound: Math.ceil(STEER_RAMP * hz) };
}

// Owner, 2026-11-28: after a rail hit the car ends about 1 m inside the rail and holds that lane once released.
test('a rail hit on a straight leaves the car about 1 m inside the rail, holding its lane once released', () => {
  const hitX = {};
  for (const hz of [30, 60, 120]) for (const [kind, lock, kept] of [['hard', 1, .75], ['scrape', .3, .92]]) {
    const { car, hit, path, unwound } = railContact('neon', NEON_STRAIGHT, ROAD_LIMIT - .01, lock, 3, hz), label = `${kind} at ${hz} Hz`;
    assert.equal(hit.hard, kind === 'hard', `${label}: judged by impact angle`);
    assert.ok(kind === 'hard' || hit.scrape, `${label}: scraped`);
    assert.ok(Math.abs(hit.speed / 88 - kept) < .02, `${label}: speed kept ${(hit.speed / 88).toFixed(3)}`);
    assert.ok(hit.x > ROAD_LIMIT - 1.3 && hit.x < ROAD_LIMIT - .7, `${label}: ${(ROAD_LIMIT - hit.x).toFixed(2)} m inside the rail`);
    const held = path.slice(unwound);
    assert.ok(held.every(p => p.x === held[0].x && p.steering === 0) && held[0].x < ROAD_LIMIT, `${label}: held its lane once the lock unwound`);
    assert.equal(car.collisions, hit.collisions, `${label}: no repeated hit`);
    assert.equal(car.scrape, hit.scrape, `${label}: no repeated scrape`);
    assert.ok(path.at(-1).distance - hit.distance > 3 * 50 && path.at(-1).speed >= hit.speed, `${label}: kept going forward`);
    hitX[kind] ??= hit.x;
    assert.ok(Math.abs(hit.x - hitX[kind]) < .05, `${label}: same lane at every frame rate`);
  }
});

test('in a bend a rail contact is one hit: the car is never shoved back in or steered to the centre', () => {
  for (const [kind, x, lock] of [['steered from the centre', 0, -1], ['a scrape', -(ROAD_LIMIT - .01), -.3]]) {
    const { car, hit, path, unwound } = railContact(CIRCUIT_ID, CIRCUIT_BEND, x, lock, 10);
    assert.ok(hit.hard || hit.scrape, `${kind}: met the rail`);
    let previous = hit.x;
    for (const [i, p] of path.entries()) {
      assert.ok(p.x <= previous + 1e-9, `${kind}: moved inward at ${i}: ${previous} -> ${p.x}`);
      if (i >= unwound) assert.equal(p.steering, 0, `${kind}: nothing steered`);
      previous = p.x;
    }
    assert.equal(car.collisions, hit.collisions, `${kind}: one contact, not a clamp -> shove loop`);
    assert.ok(car.speed > 50, `${kind}: never stopped: ${car.speed}`);
  }
});

test('a held lock meets the circuit rail at the same moment at 30, 60 and 120 FPS', () => {
  const contactAt = hz => {
    const { car, step } = placed(CIRCUIT_ID, CIRCUIT_BEND, 0, { hz });
    let i = 0;
    for (; i < 6 * hz && !car.railContactSide && !car.scrape; i++) step({ throttle: true, steer: -1 });
    return i / hz;
  };
  const reference = contactAt(60);
  assert.ok(reference < 2, `a held lock hit the rail after ${reference} s`);
  for (const hz of [30, 120]) assert.ok(Math.abs(contactAt(hz) - reference) <= 1 / 30, `${hz} FPS: ${contactAt(hz)} s vs ${reference} s`);
});

test('a held lock moves the same per second at 30, 60 and 120 FPS', () => {
  const travel = hz => {
    const { car, step } = placed(CIRCUIT_ID, CIRCUIT_BEND, -8, { hz });
    step({ throttle: true, steer: 1 }, hz / 2);
    return car.x;
  };
  const reference = travel(60);
  assert.ok(reference > -7, `the lock moved the car inward against the bend: ${reference}`);
  for (const hz of [30, 120]) assert.ok(Math.abs(travel(hz) - reference) < .1, `${hz} FPS: ${travel(hz)} vs ${reference}`);
});

test('every track, no steering: finishes, and a driver who steers into each bend (drifting the tight ones) holds its lane at 88 m/s and NITRO', () => {
  for (const id of TRACKS) {
    assert.ok(drive(id, HANDS_OFF).finished, `${id}: did not finish hands-off`);
    for (const lane of [-2.5, 2.5]) for (const nitro of [false, true]) {
      const run = drive(id, racer(lane, nitro), { lane });
      assert.ok(run.finished, `${id}: did not finish`);
      assert.ok(run.dev < 3, `${id} lane ${lane} nitro ${nitro}: deviation ${run.dev.toFixed(2)} m`);
      assert.equal(run.hard, 0, `${id} lane ${lane} nitro ${nitro}: hard rail hits`);
    }
  }
});

test('a reset clears the steering lock', () => {
  const { race, car, step } = placed(CIRCUIT_ID, CIRCUIT_BEND, 0);
  step({ throttle: true, steer: 1 }, 30);
  assert.ok(car.steering > .9);
  assert.ok(requestRaceReset(race));
  assert.equal(car.steering, 0, 'a reset car faces down the road with no lock');
});

test('a knocked car is moved only by the knock, and steering works through the grace', () => {
  const still = placed(CIRCUIT_ID, CIRCUIT_BEND, 0);
  Object.assign(still.car, { cooldown: 1.5, impact: { kind: 'barrier', time: still.race.elapsed } });
  still.step(HANDS_OFF, 30);
  assert.equal(still.car.x, 0, 'no road force during the grace');
  const race = racing('coast'), car = race.player; // Coast's opening straight
  Object.assign(car, { distance: 120, speed: 60, x: 0, cooldown: 0 });
  race.traffic = [{ x: .5, homeX: .5, distance: 122, speed: 20, cruise: 20, altitude: 0, cooldown: 0, laneShift: 0 }];
  stepRace(race, { throttle: true }, 1 / 60);
  assert.equal(car.collisions, 1);
  race.traffic = [];
  const x = car.x;
  for (let i = 0; i < 30; i++) stepRace(race, { throttle: true, steer: 1 }, 1 / 60);
  assert.ok(car.cooldown > 0 && car.x - x > 2, `still in the grace (${car.cooldown}), steered ${x} -> ${car.x}`);
});

test('shortcut corridors and spans keep their authored line', () => {
  let checked = 0;
  for (const id of TRACKS) {
    for (const section of racing(id).sections.filter(s => s.type === 'shortcut')) {
      const race = racing(id);
      if (race.course) continue; // graph shortcuts are their own edges
      const x = section.x ?? 0, altitude = Math.max(0, (section.altitude ?? 0) - 2);
      Object.assign(race.player, { distance: (section.from + section.to) / 2, speed: 88, x, altitude, verticalSpeed: 0, span: !!section.span });
      stepRace(race, HANDS_OFF, 1 / 60);
      if (race.player.inShortcut) { checked++; assert.equal(race.player.x, x, `${id} @${section.from}`); }
    }
  }
  assert.ok(checked > 0, 'no corridor was exercised');
});

test('distance advances speed x dt whatever the steering', () => {
  const { car, step } = placed('neon', NEON_STRAIGHT, -ROAD_LIMIT);
  for (let i = 0; i < 40; i++) {
    const from = car.distance;
    step({ throttle: true, steer: 1 });
    assert.equal(car.distance, from + car.speed * (1 / 60), `step ${i}: ${(car.distance - from) * 60} m/s along the road`);
  }
});

test('Endless on every track stays finite on the road, across mirrored runs', () => {
  for (const id of Object.keys(RACE_TRACKS).filter(track => isModeTrack(track, 'endless'))) {
    const race = racing(id, 'endless'), car = race.player;
    car.distance = RACE_TRACKS[id].length * 3 - 400;
    for (let i = 0; i < 900 && race.phase === 'racing'; i++) {
      stepRace(race, AUTO, 1 / 60);
      assert.ok(Number.isFinite(car.x) && Math.abs(car.x) <= ROAD_LIMIT, `${id}: x ${car.x}`);
    }
  }
});

// CI (Node 22, x64) and a Mac (arm64) can disagree in the last bit of Math.sin/cos/atan2; the replay hashes must not.
test('the lateral step reads no engine trig: a last-bit trig difference leaves the path identical', () => {
  const path = () => {
    const { car, step } = placed(CIRCUIT_ID, CIRCUIT_BEND, 0), out = [];
    for (let i = 0; i < 120; i++) { step({ throttle: true, steer: i < 30 ? -1 : 0 }); out.push([car.x, car.distance]); }
    return out;
  };
  const reference = path();
  const real = { sin: Math.sin, cos: Math.cos, atan: Math.atan, atan2: Math.atan2 };
  const nudge = value => value + Math.abs(value) * Number.EPSILON; // about one unit in the last place
  Object.assign(Math, { sin: x => nudge(real.sin(x)), cos: x => nudge(real.cos(x)), atan: x => nudge(real.atan(x)),
    atan2: (y, x) => nudge(real.atan2(y, x)) });
  let other;
  try { other = path(); } finally { Object.assign(Math, real); }
  assert.deepEqual(other, reference);
});

test('STEER_RAMP shapes the first frames of a press', () => {
  const { car, step } = placed('neon', NEON_STRAIGHT, 0);
  step({ throttle: true, steer: 1 });
  assert.ok(Math.abs(car.steering - 1 / 60 / STEER_RAMP) < 1e-12);
  assert.ok(Math.abs(car.x - car.steering * 9 / 60) < 1e-12, `moved ${car.x}`);
});
