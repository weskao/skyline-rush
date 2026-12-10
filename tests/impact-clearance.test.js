import test from 'node:test';
import assert from 'node:assert/strict';
import { stepRace, setLayoutSeed, requestRaceReset } from '../src/game.js';
import { createRace } from '../src/race-factory.ts';
import { roadFallPose, roadFallInProgress } from '../src/road-falls.ts';
import { vehicleContactSize } from '../src/vehicle-contact-size.js';
import { TOKYO_TRAIN } from '../src/tokyo-layout.ts';
import { tokyoTrainState } from '../src/tokyo-train-motion.ts';

// A car struck by an outside force (owner, 2026-12-09: Tokyo's trains) is never drawn inside a train, another car or
// scenery while it is thrown. Rule: .claude/rules/impact-clearance.md. RED before the crash slide was constrained:
// 956 of 992 deck-train and 5845 of 6189 crossing-train hits drew the car up to 1.7 m inside the train.
const TOLERANCE = .02, DECK = TOKYO_TRAIN.height;

function fresh(seed = 7) {
  setLayoutSeed(() => seed);
  const race = createRace('tokyo', { mode: 'custom', rivals: 0, traffic: 'off', items: false });
  race.phase = 'racing';
  return race;
}

/** Deepest overlap (m) of the drawn, thrown car with any solid prop or other car. */
function drawnOverlap(race) {
  const car = race.player, pose = roadFallPose(car.recovery);
  const d = car.distance + pose.forward, x = car.x + pose.lateral, alt = car.altitude;
  // the car's own box: ±2.2 × ±.85 against scenery (propTouches), its contact size against other cars
  const depth = (from, to, left, right, bottom, top, { front, rear, halfWidth }) => Math.max(0, Math.min(
    Math.min(to, d + front) - Math.max(from, d - rear), Math.min(right, x + halfWidth) - Math.max(left, x - halfWidth),
    Math.min(top, alt + 1.8) - Math.max(bottom, alt)));
  let worst = 0;
  for (const p of race.props) worst = Math.max(worst, depth(p.from, p.to, p.left, p.right, p.bottom, p.top, { front: 2.2, rear: 2.2, halfWidth: .85 }));
  const me = vehicleContactSize(race, car);
  for (const o of [...race.rivals, ...race.traffic]) {
    const b = vehicleContactSize(race, o), oa = o.altitude || 0;
    worst = Math.max(worst, depth(o.distance - b.rear, o.distance + b.front, o.x - b.halfWidth, o.x + b.halfWidth, oa, oa + 1.8, me));
  }
  return worst;
}

/** Step through the whole thrown phase at `hz`, returning the deepest drawn overlap. */
function throughCrash(race, hz) {
  let worst = 0;
  while (race.player.recovery && roadFallInProgress(race.player.recovery)) {
    worst = Math.max(worst, drawnOverlap(race));
    stepRace(race, {}, 1 / hz);
  }
  return worst;
}

/** First 60 Hz race time at which the deck train is running in direction `dir` with its head at `station`. */
function arrival(seed, dir, station) {
  for (let step = 0; step < 60 * 1200; step++) {
    const s = tokyoTrainState(seed, step / 60);
    if (s && Math.sign(s.speed) === dir && (dir > 0 ? s.head >= station : s.head <= station)) return step / 60;
  }
  throw new Error('no pass');
}

test('a car hit by the deck train is never drawn inside the train, head-on, from behind or side-swiped (30/60/120 Hz)', () => {
  let crashes = 0;
  for (const hz of [30, 60, 120]) for (const dir of [1, -1]) for (const speed of [0, 30, 70]) for (const dx of [-2.4, 0, 2.4]) {
    const race = fresh(), car = race.player, station = 5090;
    race.elapsed = arrival(7, dir, dir > 0 ? station - 2.2 : station + 2.2) - .2;
    Object.assign(car, { distance: station, x: TOKYO_TRAIN.lateral + dx, altitude: DECK, verticalSpeed: 0, speed, cooldown: 0 });
    for (let i = 0; i < 60 && !car.recovery; i++) stepRace(race, {}, 1 / hz);
    if (!car.recovery?.impact) continue;
    crashes++;
    const worst = throughCrash(race, hz);
    assert.ok(worst <= TOLERANCE, `${hz} Hz dir ${dir} speed ${speed} dx ${dx}: drawn ${worst.toFixed(2)} m inside`);
  }
  assert.ok(crashes >= 30, `${crashes} crashes exercised`);
});

test('a car hit by a crossing line train, or driving into its side, is never drawn inside it (30/60/120 Hz)', () => {
  let crashes = 0;
  const lines = fresh().props.map((p, i) => p.kind === 'line-train' ? i : -1).filter(i => i >= 0).slice(0, 8);
  for (const hz of [30, 60, 120]) for (const index of lines) for (let t = 0; t < 120; t += 7) for (const into of [false, true]) {
    const race = fresh(), car = race.player;
    race.elapsed = t; stepRace(race, {}, 1 / hz);
    const p = race.props[index];
    if (p.right < -1000 || !p.drift) continue;
    const ahead = p.drift > 0 ? p.right + 1.2 : p.left - 1.2, mid = (p.from + p.to) / 2;
    // broadside: standing ahead of the leading face; into: driving at 40 m/s into the side of the passing train
    Object.assign(car, into ? { distance: p.from - 3, x: (p.left + p.right) / 2, speed: 40 } : { distance: mid, x: ahead, speed: 0 },
      { altitude: p.bottom, verticalSpeed: 0, cooldown: 0 });
    for (let i = 0; i < 30 && !car.recovery; i++) stepRace(race, {}, 1 / hz);
    if (!car.recovery?.impact) continue;
    crashes++;
    const worst = throughCrash(race, hz);
    assert.ok(worst <= TOLERANCE, `${hz} Hz line ${index} t ${t} ${into ? 'into side' : 'broadside'}: drawn ${worst.toFixed(2)} m inside`);
  }
  assert.ok(crashes >= 40, `${crashes} crashes exercised`);
});

test('a traffic car carried by the deck or a crossing train rides on its face, never inside it, and is left clear', () => {
  const inside = (p, c) => {
    const b = c.body ?? { front: 2.2, rear: 2.2, halfWidth: .85 }, alt = c.altitude || 0;
    return Math.max(0, Math.min(Math.min(p.to, c.distance + b.front) - Math.max(p.from, c.distance - b.rear),
      Math.min(p.right, c.x + b.halfWidth) - Math.max(p.left, c.x - b.halfWidth), Math.min(p.top, alt + 1.8) - Math.max(p.bottom, alt)));
  };
  const counts = { deck: 0, line: 0 };
  const movers = fresh().props.map((p, i) => p.kind === 'line-train' || p.kind === 'train' && p.bottom === DECK ? i : -1).filter(i => i >= 0);
  for (let t = 0; t < 240; t += 6.1) for (const index of movers) for (const dx of [-1.5, 0, 1.5]) {
    const race = fresh(); race.elapsed = t; stepRace(race, {}, 1 / 60);
    const p = race.props[index];
    if (p.right < -1000 || !(p.speed || p.drift)) continue;
    const x = p.drift ? (p.drift > 0 ? p.right + 1.2 : p.left - 1.2) : (p.left + p.right) / 2 + dx;
    const distance = p.drift ? (p.from + p.to) / 2 + dx : p.speed > 0 ? p.to + 2.5 : p.from - 2.5;
    const other = { x, homeX: x, distance, speed: 0, cruise: 0, altitude: p.bottom, cooldown: 0, color: 0 };
    if (race.props.some(q => inside(q, other) > 0)) continue; // ahead of a middle half is inside the next one
    race.player.distance = 100;
    race.traffic.push(other);
    let carried = false;
    for (let s = 0; s < 100; s++) {
      stepRace(race, {}, 1 / 60);
      if (!other.carry && !carried) continue;
      carried = true;
      for (const q of race.props) if (q.speed || q.drift) {
        const depth = inside(q, other);
        assert.ok(depth <= TOLERANCE, `t ${t} ${p.kind} dx ${dx} step ${s}: traffic drawn ${depth.toFixed(2)} m inside`);
      }
    }
    if (carried) counts[p.drift ? 'line' : 'deck']++;
  }
  assert.ok(counts.deck >= 5 && counts.line >= 20, `carries exercised: ${JSON.stringify(counts)}`);
});

test('a thrown car stops against a car or a standing prop in its path instead of passing through', () => {
  for (const hz of [30, 60, 120]) {
    // another car right where the slide goes
    const race = fresh(), car = race.player;
    Object.assign(car, { distance: 3000, x: 0, altitude: 0, speed: 0 });
    race.traffic.push({ x: 3.5, homeX: 3.5, distance: 3000, speed: 0, cruise: 0, altitude: 0, cooldown: 0, color: 0 });
    assert.ok(requestRaceReset(race, { forward: 0, lateral: 18, lift: 3 }));
    assert.ok(throughCrash(race, hz) <= TOLERANCE, `${hz} Hz: drawn inside the traffic car`);
    // a standing solid prop beside the car
    const solid = fresh(), prop = solid.props.find(p => !p.speed && !p.drift && p.bottom <= 0 && p.top > 1 && p.right > 0 && p.left < 12);
    Object.assign(solid.player, { distance: (prop.from + prop.to) / 2, x: prop.left - 1, altitude: 0, speed: 0 });
    assert.ok(requestRaceReset(solid, { forward: 0, lateral: 18, lift: 3 }));
    assert.ok(throughCrash(solid, hz) <= TOLERANCE, `${hz} Hz: drawn inside a standing prop`);
  }
});
