import test from 'node:test';
import assert from 'node:assert/strict';
import { OPENING } from '../src/cinematic-shots.ts';
import { openingLocation } from '../src/cinematic-locations.ts';
import { createCinematicRehearsal } from '../src/cinematic-rehearsal.ts';
import { previewRival } from '../src/track-preview.ts';
import { tokyoLineTrainCentre, tokyoRailBridges } from '../src/tokyo-rail-bridge.ts';
import { tokyoTrainParts } from '../src/tokyo-layout.ts';
import { tokyoTrainShift } from '../src/tokyo-train-motion.ts';
import { roadObstacles } from '../src/world-tour-scene.js';
import { ROAD_LIMIT, RACE_TRACKS, setLayoutSeed } from '../src/game.js';

// World beats of the opening film: a line train over the Tokyo tower approach, a rival the NITRO run overtakes.
const starts = {};
{ let at = 0; for (const shot of OPENING) { starts[shot.id] = at; at += shot.ms; } }
const end = id => starts[id] + OPENING.find(shot => shot.id === id).ms;
const span = (from, to, step = 1) => { const out = []; for (let ms = starts[from]; ms < end(to); ms += step) out.push(ms); return out; };

test('the film road runs on its own scene clock: film seconds plus a fixed preroll, no jump between shots', () => {
  const road = span('05-launch', '11-logo-reveal');
  const first = openingLocation(road[0]).sceneTime;
  assert.equal(typeof first, 'number');
  for (const ms of road) {
    const location = openingLocation(ms);
    assert.ok(Math.abs(location.sceneTime - (first + (ms - road[0]) / 1000)) < 1e-9, `${ms} ms advances one-for-one with the film`);
  }
  // A pure function of film time: the same frame always shows the same scene.
  assert.equal(openingLocation(7000).sceneTime, openingLocation(7000).sceneTime);
});

test('the rehearsal race carries the film scene clock and the Tokyo track seed, whatever seed the app rolls', () => {
  setLayoutSeed(() => 123456789);
  try {
    const rehearsal = createCinematicRehearsal();
    for (const ms of [starts['05-launch'] + 1, starts['06-tokyo-night'] + 600, starts['08-nitro'] + 300, starts['10-skyline-reveal']]) {
      const location = openingLocation(ms), race = rehearsal.road(location);
      assert.equal(race.elapsed, 0, `${ms} ms: the race clock stays still; the scene reads the film's own clock`);
      assert.equal(race.layoutSeed, RACE_TRACKS[location.venue].seed, `${ms} ms: the film's trains never depend on a random roll`);
    }
  } finally { setLayoutSeed(); }
});

test('a Tokyo line train crosses over the road ahead for the whole establishing wide', () => {
  const rows = tokyoRailBridges(), seed = RACE_TRACKS.tokyo.seed, seen = new Map();
  for (const ms of span('06-tokyo-night', '06-tokyo-night', 10)) {
    const { distance, sceneTime } = openingLocation(ms);
    // Ahead of the camera, inside the streamed scenery (9 chunks of 120 m on Medium) and over the road's span of the line.
    const passing = rows.find(row => {
      if (row.at < distance + 150 || row.at > distance + 1000) return false;
      const centre = tokyoLineTrainCentre(row, seed, sceneTime), reach = row.half;
      return centre === centre && centre - reach < Math.min(row.hi, 12) && centre + reach > Math.max(row.lo, -12);
    });
    assert.ok(passing, `${ms} ms: a train is over the road ahead`);
    seen.set(passing.index, [...(seen.get(passing.index) ?? []), tokyoLineTrainCentre(passing, seed, sceneTime)]);
  }
  for (const centres of seen.values()) {
    for (let i = 1; i < centres.length; i++) {
      const step = Math.abs(centres[i] - centres[i - 1]);
      assert.ok(step > .2 && step < .3, `moves 25 m/s, 0.25 m per 10 ms, never a jump (${step})`);
    }
  }
});

// The drawn car is the contact box of game.js: 4.4 m long, 1.7 m wide side to side between two cars.
const BOX = { halfLength: 2.2, halfWidth: .85, height: 1.4 };
const tokyoSolids = roadObstacles('tokyo').filter(part => part.bottom < BOX.height);
/** A staged car is on the road, a lane apart from the film car and clear of every Tokyo solid and the deck train. */
function assertClearStagedCar(car, location, label) {
  assert.ok(Math.abs(car.x) <= ROAD_LIMIT - 1, `${label}: on the road`);
  assert.ok(Math.abs(car.x - location.x) >= 2 * BOX.halfWidth + 1, `${label}: a lane apart from the player, never inside it`);
  const deck = tokyoTrainParts(tokyoTrainShift(RACE_TRACKS.tokyo.seed, location.sceneTime)).filter(part => part.bottom < BOX.height);
  for (const part of [...tokyoSolids, ...deck]) {
    const hit = car.distance + BOX.halfLength > part.from && car.distance - BOX.halfLength < part.to
      && car.x + BOX.halfWidth > part.left && car.x - BOX.halfWidth < part.right;
    assert.ok(!hit, `${label}: inside ${part.kind} at ${part.from}`);
  }
}
test('the NITRO run overtakes a staged rival in its own lane, clear of the player and every Tokyo solid', () => {
  const window = span('07-drift', '08b-boost');
  for (const ms of [...span('05-launch', '06-tokyo-night', 25), ...span('09-rocket-flight', '11-logo-reveal', 25)]) {
    assert.equal(openingLocation(ms).rivals?.[0], undefined, `${ms} ms: no overtaken rival outside the Tokyo station run`);
  }
  let passedAt = null, before = null;
  for (const ms of window) {
    const location = openingLocation(ms), rival = location.rivals?.[0];
    assert.ok(rival, `${ms} ms: staged`);
    assertClearStagedCar(rival, location, `${ms} ms: overtaken rival`);
    const ahead = rival.distance > location.distance;
    if (before === true && !ahead) passedAt = { ms, nitro: location.nitro };
    before = ahead;
  }
  assert.ok(passedAt, 'the player passes the rival');
  assert.ok(passedAt.ms >= starts['08-nitro'] && passedAt.ms < end('08-nitro'), `in the NITRO beat (${passedAt.ms} ms)`);
  assert.ok(passedAt.nitro, 'under NITRO');
  assert.ok(openingLocation(starts['07-drift'] + 1).rivals[0].distance > openingLocation(starts['07-drift'] + 1).distance + 6, 'seen ahead during the drift');
});

test('the tower approach stages rivals 1 and 2 cruising ahead in the right-hand lanes; the flyer keeps its Home slot', () => {
  for (const ms of span('05-launch', '06-tokyo-night', 10)) {
    const location = openingLocation(ms), [flyer, ...field] = location.rivals;
    assert.equal(flyer, undefined, `${ms} ms: rival 0 keeps its Home slot`);
    assert.equal(field.length, 2);
    for (const [i, car] of field.entries()) {
      assertClearStagedCar(car, location, `${ms} ms: field car ${i + 1}`);
      assert.ok(car.x > 0, 'right of the film car');
      assert.ok(car.distance > location.distance + 2 * BOX.halfLength + 6, `${ms} ms: field car ${i + 1} stays ahead, in view`);
    }
  }
});

// Trap (2026-12-13): the tower approach drew the Home showcase rivals at their parked stations, and the film
// drove the player through the one standing on the centre line at 3557 m (two car bodies in one place).
test('no rival drawn in a film road shot ever stands inside the film car', () => {
  const rehearsal = createCinematicRehearsal();
  for (const ms of span('05-launch', '11-logo-reveal', 10)) {
    const location = openingLocation(ms), race = rehearsal.road(location);
    for (let i = 0; i < 3; i++) for (const hero of [false, true]) {
      // world.js draws each of the three showcase rivals: the film's staged car, else the Home showcase slot.
      const car = rehearsal.stagedRivals(location)?.[i] ?? previewRival(location.venue, i, race.rivals[i], 0, true, hero);
      const inside = Math.abs(car.distance - location.distance) < 2 * BOX.halfLength
        && Math.abs(car.x - location.x) < 2 * BOX.halfWidth && Math.abs((car.altitude ?? 0) - location.altitude) < BOX.height + .4;
      assert.ok(!inside, `${ms} ms (${location.venue}): rival ${i}${hero ? ' (hero slot)' : ''} at ${car.distance.toFixed(1)} m, x ${car.x} inside the film car at ${location.distance.toFixed(1)} m, x ${location.x}`);
    }
  }
});

test('the rehearsal stages the film cars on real grid rivals only while their beat runs', () => {
  const rehearsal = createCinematicRehearsal();
  const station = openingLocation(starts['08-nitro'] + 200), race = rehearsal.road(station);
  const [rival] = race.rivals;
  assert.equal(rival.distance, station.rivals[0].distance);
  assert.equal(rival.x, station.rivals[0].x);
  assert.equal(rival.speed, station.rivals[0].speed);
  assert.equal(rival.altitude, 0);
  assert.ok(rival.id && rival.id !== 'YOU', 'a real rival, with its own model and paint');
  assert.deepEqual(rehearsal.stagedRivals(station), [rival]);
  const wide = openingLocation(starts['06-tokyo-night'] + 200), field = rehearsal.road(wide).rivals;
  assert.deepEqual(rehearsal.stagedRivals(wide), [null, field[1], field[2]], 'the wide keeps the flying Home rival and stages the other two');
  assert.equal(field[2].x, wide.rivals[2].x);
  assert.equal(field[2].altitude, 0);
  assert.equal(rehearsal.stagedRivals(openingLocation(starts['10-skyline-reveal'])), null);
  assert.equal(rehearsal.stagedRivals(null), null);
});

test('the Tokyo wide keeps the Tower and the passing train in the active view on desktop, phone and a fold', async () => {
  const { PerspectiveCamera, Vector3 } = await import('three');
  const { createCinematicDirector } = await import('../src/cinematic-director.ts');
  const shot = OPENING.find(item => item.id === '06-tokyo-night');
  // Car frame [right, height, forward] at the shot's first and last frame, measured on the drawn film (seed 7007):
  // the Tower's base, and the line train's nearest car on the 4277 m viaduct.
  const tower = [[-167.7, 1.2, 579.9], [-77.6, 1.1, 541.7]], train = [[160.7, -2.5, 580.7], [246.8, -3, 486.4]];
  const at = ([a, b], u) => new Vector3(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, -(a[2] + (b[2] - a[2]) * u));
  const full = { x: 0, y: 0, width: 1, height: 1 };
  for (const [name, aspect, pane] of [['desktop', 1440 / 900, full], ['phone portrait', 390 / 844, full], ['book fold', 900 / 700, { x: 462 / 900, y: 0, width: 438 / 900, height: 1 }]]) {
    const camera = new PerspectiveCamera(50, aspect), director = createCinematicDirector();
    director.start([shot], 0, () => {});
    for (const u of [0, .5, .999]) director.draw(shot.ms * u, camera, new Vector3(), new Vector3(0, 0, -1), () => {
      camera.updateMatrixWorld(true);
      for (const [what, path] of [['Tower', tower], ['train', train]]) {
        const p = at(path, u).project(camera), sx = (p.x + 1) / 2;
        assert.ok(p.z < 1 && sx > pane.x + .02 && sx < pane.x + pane.width - .02 && Math.abs(p.y) < .98, `${name} ${u}: the ${what} is in view (${sx.toFixed(2)})`);
      }
    }, pane === full ? undefined : pane);
  }
});
