import test from 'node:test';
import assert from 'node:assert/strict';
import { OPENING } from '../src/cinematic-shots.ts';
import { openingLocation } from '../src/cinematic-locations.ts';
import { createCinematicRehearsal } from '../src/cinematic-rehearsal.ts';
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
test('the NITRO run overtakes a staged rival in its own lane, clear of the player and every Tokyo solid', () => {
  const window = span('07-drift', '08b-boost');
  for (const ms of [...span('05-launch', '06-tokyo-night', 25), ...span('09-rocket-flight', '11-logo-reveal', 25)]) {
    assert.equal(openingLocation(ms).rival, undefined, `${ms} ms: no staged rival outside the Tokyo station run`);
  }
  const seed = RACE_TRACKS.tokyo.seed, solids = roadObstacles('tokyo').filter(part => part.bottom < BOX.height);
  let passedAt = null, before = null;
  for (const ms of window) {
    const location = openingLocation(ms), { rival } = location;
    assert.ok(rival, `${ms} ms: staged`);
    assert.ok(Math.abs(rival.x) <= ROAD_LIMIT - 1, 'on the road');
    assert.ok(Math.abs(rival.x - location.x) >= 2 * BOX.halfWidth + 1, `${ms} ms: a lane apart from the player, never inside it`);
    const deck = tokyoTrainParts(tokyoTrainShift(seed, location.sceneTime)).filter(part => part.bottom < BOX.height);
    for (const part of [...solids, ...deck]) {
      const hit = rival.distance + BOX.halfLength > part.from && rival.distance - BOX.halfLength < part.to
        && rival.x + BOX.halfWidth > part.left && rival.x - BOX.halfWidth < part.right;
      assert.ok(!hit, `${ms} ms: rival inside ${part.kind} at ${part.from}`);
    }
    const ahead = rival.distance > location.distance;
    if (before === true && !ahead) passedAt = { ms, nitro: location.nitro };
    before = ahead;
  }
  assert.ok(passedAt, 'the player passes the rival');
  assert.ok(passedAt.ms >= starts['08-nitro'] && passedAt.ms < end('08-nitro'), `in the NITRO beat (${passedAt.ms} ms)`);
  assert.ok(passedAt.nitro, 'under NITRO');
  assert.ok(openingLocation(starts['07-drift'] + 1).rival.distance > openingLocation(starts['07-drift'] + 1).distance + 6, 'seen ahead during the drift');
});

test('the rehearsal stages the overtaken rival on a real grid rival only while the beat runs', () => {
  const rehearsal = createCinematicRehearsal();
  const station = openingLocation(starts['08-nitro'] + 200), race = rehearsal.road(station);
  const [rival] = race.rivals;
  assert.equal(rival.distance, station.rival.distance);
  assert.equal(rival.x, station.rival.x);
  assert.equal(rival.speed, station.rival.speed);
  assert.equal(rival.altitude, 0);
  assert.ok(rival.id && rival.id !== 'YOU', 'a real rival, with its own model and paint');
  assert.equal(rehearsal.stagedRival(station), rival);
  assert.equal(rehearsal.stagedRival(openingLocation(starts['06-tokyo-night'] + 200)), null, 'the wide keeps the Home showcase rivals');
  assert.equal(rehearsal.stagedRival(openingLocation(starts['10-skyline-reveal'])), null);
  assert.equal(rehearsal.stagedRival(null), null);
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
