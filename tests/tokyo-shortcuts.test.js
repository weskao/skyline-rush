import assert from 'node:assert/strict';
import test from 'node:test';
import { TOKYO_SHORTCUTS, tokyoShortcutFrame, advanceTokyoCar } from '../src/tokyo-shortcuts.ts';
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
