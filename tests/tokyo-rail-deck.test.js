import test from 'node:test';
import assert from 'node:assert/strict';
import { createRace, stepRace, TUNNEL_CEILING, CAR_HEIGHT } from '../src/game.js';
import { roadObstacles } from '../src/world-tour-scene.js';
import { steerToward } from '../scripts/pickup-economy.mjs';
import { TOKYO_RAIL, TOKYO_TRAIN, tokyoTrainParts } from '../src/tokyo-layout.ts';

// Tokyo's rail viaduct (4880–5300 m) is a structure, not a ceiling with nothing above it: a car that flies over
// the portal lands on the deck, drives it, crashes into the train and leaves by the open far end.
// Rule: .claude/rules/drivable-structures.md.
const DECK = TOKYO_TRAIN.height, INSIDE_TOP = TUNNEL_CEILING - CAR_HEIGHT, MAX_FLIGHT = 12;
const RATES = [30, 60, 120];

function fresh(options = {}) {
  const race = createRace('tokyo', { mode: 'custom', rivals: 0, traffic: 'off', items: false, ...options });
  race.phase = 'racing';
  Object.assign(race, { rings: [], pickups: [], traffic: [], rivals: [], hazards: [], props: roadObstacles('tokyo') });
  return race;
}

test('the Tokyo rail underpass keeps its solid ceiling from inside at 30/60/120 Hz', () => {
  for (const hz of RATES) {
    const race = fresh();
    Object.assign(race.player, { distance: 5000, x: 3, altitude: 1, speed: 20, fuel: 100 });
    for (let i = 0; i < 2 * hz; i++) {
      stepRace(race, { fly: true, throttle: true }, 1 / hz);
      assert.ok(race.player.altitude <= INSIDE_TOP, `under the soffit at ${hz} Hz`);
    }
    assert.equal(race.player.impact?.kind, 'barrier');
  }
});

test('flying into the Tokyo viaduct fascia below the deck is one wall hit at 30/60/120 Hz', () => {
  // x 9: right of the run-on viaduct, which carries the deck on through the fascia (tests/tokyo-run-on.test.js).
  for (const hz of RATES) for (const altitude of [3.4, 4.4, 5.2]) {
    const race = fresh();
    Object.assign(race.player, { distance: TOKYO_RAIL.from - 4, x: 9, altitude, verticalSpeed: 0, speed: 50 });
    for (let i = 0; i < hz && race.player.distance < TOKYO_RAIL.from + 8; i++) {
      stepRace(race, {}, 1 / hz);
      assert.ok(race.player.distance < TOKYO_RAIL.from || race.player.altitude <= INSIDE_TOP, `never inside the slab at ${hz} Hz`);
    }
    assert.equal(race.player.collisions, 1, `one hit at ${altitude} m, ${hz} Hz`);
    assert.equal(race.player.impact?.kind, 'barrier');
    assert.ok(race.player.speed < 50, 'the hit costs speed');
  }
});

test('clearing the fascia lands on the Tokyo rail deck, which is driven like road and left by FLY up to 12 m', () => {
  for (const hz of RATES) {
    const dt = 1 / hz, race = fresh();
    Object.assign(race.player, { distance: TOKYO_RAIL.from - 4, x: 3, altitude: MAX_FLIGHT, verticalSpeed: 0, speed: 40, fuel: 30 });
    for (let i = 0; i < 2 * hz; i++) stepRace(race, {}, dt);
    const car = race.player;
    assert.equal(car.altitude, DECK, `on the deck at ${hz} Hz`);
    assert.equal(car.verticalSpeed, 0);
    assert.ok(car.landing, 'a normal touchdown');
    assert.equal(car.collisions, 0);
    const landing = car.landing, from = car.distance;
    for (let i = 0; i < hz; i++) stepRace(race, { throttle: true }, dt);
    assert.equal(car.altitude, DECK, 'stays on the deck while driving');
    assert.equal(car.landing, landing, 'no repeated touchdown');
    assert.ok(car.distance > from + 20, 'drives forward on the deck');
    assert.ok(car.fuel > 30, 'grounded fuel recovery');
    car.fuel = 100;
    for (let i = 0; i < 2 * hz; i++) stepRace(race, { fly: true, throttle: true }, dt);
    assert.equal(car.altitude, MAX_FLIGHT, `no height cap but the ordinary flight maximum at ${hz} Hz`);
    assert.equal(car.collisions, 0);
  }
});

test('the deck train is solid on the deck only: a crash on its track, clear beside, above and beneath it', () => {
  const parts = tokyoTrainParts();
  assert.equal(parts.length, TOKYO_TRAIN.cars * 2);
  for (const part of parts) {
    assert.equal(part.kind, 'train');
    assert.equal(part.bottom, DECK);
    assert.ok(part.to - part.from < 20, 'short enough for the prop look-back');
    assert.ok(roadObstacles('tokyo').includes(part) || roadObstacles('tokyo').some(p => p.from === part.from && p.bottom === DECK), 'part of the race obstacles');
  }
  const first = parts[0], top = first.top;
  const run = (x, altitude, hz) => {
    const race = fresh();
    Object.assign(race.player, { distance: first.from - 30, x, altitude, verticalSpeed: 0, speed: 60 });
    for (let i = 0; i < hz && race.player.distance < first.from + 8; i++) stepRace(race, { throttle: true }, 1 / hz);
    return race.player;
  };
  for (const hz of RATES) {
    const hit = run(TOKYO_TRAIN.lateral, DECK, hz);
    assert.equal(hit.collisions, 1, `train crash at ${hz} Hz`);
    assert.equal(hit.impact?.kind, 'barrier');
    assert.ok(hit.speed < 60, 'the crash costs speed');
    assert.equal(hit.altitude, DECK, 'still on the deck after the crash');
    assert.ok(hit.x >= first.right + 1.1 || hit.x <= first.left - 1.1, 'pushed clear of the train');
    assert.equal(run(6, DECK, hz).collisions, 0, 'the other track is clear');
    assert.equal(run(TOKYO_TRAIN.lateral, 0, hz).collisions, 0, 'the road beneath is clear');
  }
  const over = fresh();
  Object.assign(over.player, { distance: first.from - 6, x: TOKYO_TRAIN.lateral, altitude: MAX_FLIGHT, speed: 60, fuel: 100 });
  for (let i = 0; i < 20; i++) stepRace(over, { fly: true }, 1 / 60);
  assert.ok(over.player.distance > first.from && over.player.altitude > top);
  assert.equal(over.player.collisions, 0, 'flying over the train roof is clear');
});

test('driving off the open end of the Tokyo rail deck falls to the road and lands', () => {
  for (const hz of RATES) {
    const dt = 1 / hz, race = fresh();
    Object.assign(race.player, { distance: TOKYO_RAIL.to - 30, x: 6, altitude: DECK, verticalSpeed: 0, speed: 50 });
    stepRace(race, { throttle: true }, dt);
    assert.equal(race.player.altitude, DECK);
    race.player.landing = null;
    for (let i = 0; i < 3 * hz; i++) stepRace(race, { throttle: true, steer: steerToward(race, race.player, 6) }, dt);
    assert.ok(race.player.distance > TOKYO_RAIL.to);
    assert.equal(race.player.altitude, 0, `back on the road at ${hz} Hz`);
    assert.ok(race.player.landing, 'a normal touchdown on the road');
    assert.equal(race.player.collisions, 0);
  }
});

test('every Tokyo obstacle part stays under the 20 m look-back and sorted by distance', () => {
  const props = roadObstacles('tokyo');
  assert.ok(props.every(p => p.to - p.from < 20));
  assert.ok(props.every((p, i) => !i || props[i - 1].from <= p.from));
});

test('the rail deck belongs to the authored course only: Endless Tokyo has no deck at those metres', () => {
  const race = fresh({ mode: 'endless' });
  assert.ok(race.endless, 'an Endless race');
  race.props = [];
  Object.assign(race.player, { distance: 5000, x: 3, altitude: 10, verticalSpeed: 0, speed: 40 });
  for (let i = 0; i < 180; i++) stepRace(race, {}, 1 / 60);
  assert.equal(race.player.altitude, 0);
});

test('the fallback tier draws the deck the physics uses', async () => {
  const { RACE_TRACKS } = await import('../src/game.js');
  const { SCENERY_CHUNK_METRES, createSceneryKit } = await import('../src/world-tour-scenery.js');
  const { createTunnelKit } = await import('../src/world-tour-tunnels.js');
  const kit = createSceneryKit(), tunnels = createTunnelKit(kit), sections = RACE_TRACKS.tokyo.sections;
  try {
    const decks = [], trains = [];
    for (let chunk = Math.floor(TOKYO_RAIL.from / SCENERY_CHUNK_METRES); chunk * SCENERY_CHUNK_METRES < TOKYO_RAIL.to; chunk++) {
      tunnels.buildChunk('tokyo', chunk, sections).traverse(mesh => {
        if (mesh.name === 'rail deck') decks.push(mesh);
        if (mesh.name === 'parked train') trains.push(mesh);
      });
      // The streamed kit draws its own deck and train; the fallback must not double them.
      tunnels.buildChunk('tokyo', chunk, sections, true).traverse(mesh => assert.ok(!['rail deck', 'parked train'].includes(mesh.name)));
    }
    const top = mesh => mesh.position.y + mesh.scale.y / 2;
    assert.ok(decks.length > 0, 'no deck drawn');
    for (const deck of decks) {
      assert.ok(Math.abs(top(deck) - DECK) < 1e-9, 'the drawn deck is not at the physics height');
      assert.ok(Math.abs(deck.position.y - deck.scale.y / 2 - TUNNEL_CEILING) < 1e-9, 'the slab is the ceiling the car hits from inside');
      assert.ok(deck.scale.x >= 25, 'the slab is narrower than the drivable deck');
    }
    // Slabs are 24 m pieces on the tunnel rhythm; together they cover every metre the deck carries a car.
    assert.equal(decks.reduce((sum, deck) => sum + deck.scale.z, 0), TOKYO_RAIL.to - TOKYO_RAIL.from);
    assert.equal(trains.length, 0, 'the train runs on race time, so no chunk bakes it in place');
  } finally { tunnels.dispose(); kit.dispose(); }
});

test('the fallback tier draws the passing train on its solid parts, on and off the deck, reduced motion included, and nothing between passes', async () => {
  const THREE = await import('three');
  const { RACE_TRACKS } = await import('../src/game.js');
  const { createSceneryKit } = await import('../src/world-tour-scenery.js');
  const { createWorldTourScene } = await import('../src/world-tour-scene.js');
  const { tokyoTrainShift, tokyoTrainState } = await import('../src/tokyo-train-motion.ts');
  const { TOKYO_RAIL_LINE, TOKYO_TRAIN_HALF_WIDTH, tokyoRailLateral, tokyoRailSlope } = await import('../src/tokyo-layout.ts');
  const scene = new THREE.Scene(), tour = createWorldTourScene(scene), kit = createSceneryKit(), probe = new THREE.Group();
  const drawn = () => { const out = []; scene.traverse(o => { let shown = o.name === 'deck train' && o.visible; o.traverseAncestors(a => { shown &&= a.visible; }); if (shown) out.push(o); }); return out; };
  const sections = RACE_TRACKS.tokyo.sections, SEED = 7;
  const times = { deck: null, curve: null, empty: null };
  for (let t = 0; t < 2000 && Object.values(times).includes(null); t += .25) {
    const state = tokyoTrainState(SEED, t), low = state && Math.min(state.head, state.tail);
    if (!state) times.empty ??= t;
    else if (low >= 4960 && low < 5000) times.deck ??= t;
    else if (low >= TOKYO_RAIL.to + 40 && low < TOKYO_RAIL.to + 80) times.curve ??= t;
  }
  try {
    for (const quality of ['low', 'medium', 'high']) for (const [time, reduced] of [[times.deck, false], [times.deck, true], [times.curve, false]]) {
      tour.update('tokyo', 5000, quality, sections, time, reduced, false, SEED);
      const cars = drawn(), parts = tokyoTrainParts(tokyoTrainShift(SEED, time)).filter(p => (p.from + p.to) / 2 <= TOKYO_RAIL_LINE.to);
      assert.equal(cars.length, parts.length, `${quality} t=${time}: one box per solid part on the line`);
      for (const [i, part] of parts.entries()) {
        const box = cars[i], group = box.parent, layer = group.parent, mid = (part.from + part.to) / 2;
        kit.place(probe, 'tokyo', mid, tokyoRailLateral(mid), 0).rotateY(-Math.atan(tokyoRailSlope(mid)));
        assert.ok(group.position.clone().sub(layer.position).distanceTo(probe.position) < 1e-6, `${quality} t=${time}: part ${i} drawn where it is solid`);
        assert.ok(group.quaternion.angleTo(probe.quaternion) < 1e-6, 'turned along the line');
        assert.equal(box.position.x, 0);
        assert.equal(box.scale.x, 2 * TOKYO_TRAIN_HALF_WIDTH);
        assert.ok(Math.abs(box.position.y + box.scale.y / 2 - part.top) < 1e-9 && Math.abs(box.scale.z - (part.to - part.from)) < 1e-9);
      }
    }
    tour.update('tokyo', 5000, 'low', sections, times.empty, false, false, SEED);
    assert.equal(drawn().length, 0, 'the line is empty between passes');
    tour.update('tokyo', 5000, 'low', sections, times.deck, false, true, SEED);
    assert.equal(drawn().length, 0, 'Endless Tokyo has no deck and no train');
  } finally { tour.dispose(); kit.dispose(); }
});
