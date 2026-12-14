import assert from 'node:assert/strict';
import test from 'node:test';
import { TOKYO_BRANCH_LIMIT, TOKYO_SHORTCUTS, tokyoShortcutFrame, advanceTokyoCar } from '../src/tokyo-shortcuts.ts';
import { createRace, stepRace } from '../src/game.js';
import { ghostAt } from '../src/ghost.ts';
import { trackFrame } from '../src/track-paths.ts';

for (const branch of TOKYO_SHORTCUTS) test('Tokyo traverses and rejoins shortcut ' + branch.id, () => {
  const car = { distance: branch.from - 1, x: -7, altitude: 0 };
  const centre = { ...car, x: 0 };
  advanceTokyoCar(car, 2);
  advanceTokyoCar(centre, 2);
  assert.equal(car.tokyoShortcut, branch.id);
  assert.equal(centre.tokyoShortcut, undefined);
  let traveled = 2;
  while (car.tokyoShortcut && traveled < 900) { advanceTokyoCar(car, 1); traveled++; }
  assert.ok(car.distance >= branch.to);
  assert.ok(traveled < branch.to - branch.from - 60);
  assert.ok(car.x < -6);
  for (const station of [branch.from, branch.to]) {
    const f = tokyoShortcutFrame(branch, station), main = trackFrame('tokyo', station);
    assert.ok(Math.abs(f.forward[0] - main.forward[0]) < .01);
    assert.ok(Math.abs(f.point.x - main.point.x + 7 * main.right[0]) < .01);
  }
});

test('crossing the Tokyo split only changes lane coordinates, without an imaginary rail impact', () => {
  const race = createRace('tokyo', { mode: 'time' });
  race.phase = 'racing';
  Object.assign(race.player, { distance: 1949.7, speed: 50, x: -7 });
  stepRace(race, { throttle: true }, 1 / 60);
  assert.equal(race.player.tokyoShortcut, 'A');
  assert.equal(race.player.collisions, 0);
  assert.equal(race.player.railContactSide, 0);
  assert.ok(Math.abs(race.player.x) < 0.01);
});

test('a held lock stops at Tokyo’s shortcut rail using the branch width', () => {
  const race = createRace('tokyo', { mode: 'time' });
  race.phase = 'racing';
  Object.assign(race.player, { distance: 2000, speed: 45, x: TOKYO_BRANCH_LIMIT - .05,
    altitude: 2, steering: 1, tokyoShortcut: 'A' });
  stepRace(race, { throttle: true, steer: 1 }, 1 / 60);
  assert.equal(race.player.tokyoShortcut, 'A');
  assert.equal(race.player.x, TOKYO_BRANCH_LIMIT);
  assert.equal(race.player.heading, 0);
});

test('ghost replay stays in the chosen lane through both coordinate changes', () => {
  const ghost = { time: 0.3, samples: [[1946, -7, 0], [1954, 0, 0, 1], [2826, 0, 0, 1], [2834, -7, 0]] };
  assert.deepEqual(ghostAt(ghost, .025), { distance: 1948, x: -7, altitude: 0 });
  assert.deepEqual(ghostAt(ghost, .075), { distance: 1952, x: 0, altitude: 0, tokyoShortcut: 'A' });
  assert.deepEqual(ghostAt(ghost, .275), { distance: 2832, x: -7, altitude: 0 });
});

test('both Tokyo shortcuts visibly guide drivers back into the main-road lane', async () => {
  const { tokyoShortcutMeshes } = await import('../src/tokyo-shortcut-road.ts');
  const { profileRoad } = await import('../src/track-profile-road.ts');
  const meshes = tokyoShortcutMeshes();
  const main = profileRoad('tokyo');
  for (const branch of TOKYO_SHORTCUTS) {
    const { vertices } = meshes.find(mesh => mesh.id === branch.id);
    for (const side of [-1, 1]) {
      const [x, z] = main.point(branch.to + 31, -7 + side * 2.55);
      assert.ok(vertices.some((value, i) => i % 3 === 0 && Math.hypot(value - x, vertices[i + 2] - z) < 4),
        'missing rejoin lane markings for shortcut ' + branch.id);
    }
  }
});

test('Shortcut B parapet rails follow its deck frames and its piers stand on the street below', async () => {
  const { tokyoShortcutMeshes, TOKYO_VIADUCT } = await import('../src/tokyo-shortcut-road.ts');
  const { profileRoad } = await import('../src/track-profile-road.ts');
  const branch = TOKYO_SHORTCUTS.find(item => item.id === 'B'), main = profileRoad('tokyo');
  const { vertices, colors } = tokyoShortcutMeshes().find(mesh => mesh.id === 'B');
  const frames = Array.from({ length: 1441 }, (_, i) => tokyoShortcutFrame(branch, branch.from + (branch.to - branch.from) * i / 1440));
  const streets = Array.from({ length: 1200 }, (_, i) => {
    const [x, z] = main.point(branch.from - 100 + i);
    return { x, z, y: main.elevation(branch.from - 100 + i) };
  });
  const nearest = (list, x, z) => list.reduce((best, item) =>
    (item.point ?? item).x !== undefined && Math.hypot((item.point ?? item).x - x, (item.point ?? item).z - z) <
      Math.hypot((best.point ?? best).x - x, (best.point ?? best).z - z) ? item : best);
  const steel = [.28, .30, .31], concrete = [.19, .22, .23];
  const isColor = (i, color) => color.every((channel, k) => Math.abs(colors[i * 3 + k] - channel) < 1e-6);
  let rails = 0, piers = 0;
  for (let i = 0; i < vertices.length / 3; i++) {
    const x = vertices[i * 3], y = vertices[i * 3 + 1], z = vertices[i * 3 + 2];
    const f = nearest(frames, x, z), dx = x - f.point.x, dz = z - f.point.z;
    const lateral = dx * f.right[0] + dz * f.right[2], along = dx * f.forward[0] + dz * f.forward[2];
    const height = y - f.point.y - along * f.forward[1] / Math.hypot(f.forward[0], f.forward[2]);
    const below = nearest(streets, x, z), street = below.y - .12;
    // The outer face ends either as the slab fascia over the piers or as a retaining wall that reaches the street.
    if (Math.abs(Math.abs(lateral) - 5.52) < .02 && height < .9 && Math.hypot(below.x - x, below.z - z) > 20) {
      // The mesh samples the street every 2 m from the deck centre, so the pier threshold blurs by ~.2 m here.
      const fascia = Math.abs(height - TOKYO_VIADUCT.slab) < .03 && f.point.y - street > TOKYO_VIADUCT.piers - .2;
      assert.ok(fascia || y < street + .05, `wall foot ${i} at ${y.toFixed(2)} floats over the street ${street.toFixed(2)}`);
    }
    if (isColor(i, steel) && Math.abs(Math.abs(lateral) - 5.36) < .05) {
      rails++;
      assert.ok([1, 1.12, 1.17, 1.3, 1.42].some(level => Math.abs(height - level) < .03), `rail ${i} at ${height.toFixed(3)} m`);
    }
    if (isColor(i, concrete) && Math.abs(Math.abs(lateral) - 1.1) < .05 && height < TOKYO_VIADUCT.crosshead - .1) {
      piers++;
      assert.ok(Math.abs(y - (street - .2)) < .1, `pier foot ${i} at ${y.toFixed(2)}, street ${street.toFixed(2)}`);
    }
  }
  assert.ok(rails > 400, `${rails} rail vertices`);
  assert.ok(piers >= 16, `${piers} pier foot vertices`);
});
