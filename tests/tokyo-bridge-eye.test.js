import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { CAR_HEIGHT } from '../src/game.js';
import { createRace } from '../src/race-factory.ts';
import { orientTokyoChase, RACE_CAMERA, rigBack, rigFov, rigHeight } from '../src/race-camera.ts';

// At about 5.2 m the chase eye was level with the slab: the whole picture was grey concrete for seven frames.
const race = createRace('tokyo', { mode: 'classic' });
const roofs = race.roofs.filter(r => r.under !== undefined && !r.branch);

/** Drive straight under every bridge at one height, with the eased follow of world.js, and report the eye. */
function drive(altitude, speed, aspect, visit) {
  const view = aspect < .8 ? RACE_CAMERA.chasePortrait : RACE_CAMERA.chase, back = rigBack(view, rigFov(view, speed));
  const car = new Vector3(0, altitude, 0), follow = 1 - Math.exp(-7 / 60), frame = { right: [1, 0, 0], forward: [0, 0, -1] };
  for (const roof of roofs) {
    const eye = new Vector3();
    for (let d = roof.from - 160; d < roof.to + 120; d += speed / 60) {
      const desired = new Vector3(0, altitude + rigHeight(view, altitude), back), look = new Vector3(0, altitude + 1.5, -34);
      const strength = orientTokyoChase(desired, look, car, frame, race, d, altitude, aspect, 0, {}, false);
      if (d < roof.from - 159) eye.copy(desired); else eye.lerp(desired, strength || follow);
      visit(eye, d - back, d, roof);
    }
  }
}
test('the chase eye goes under every rail bridge with a car that flies under it', () => {
  assert.ok(roofs.length > 20);
  for (const aspect of [16 / 9, 390 / 844]) for (const speed of [60, 88, 110]) for (const altitude of [3.5, 4.5, 5.2, 5.8]) {
    drive(altitude, speed, aspect, (eye, eyeAt, d, roof) => {
      if (altitude > roof.under || eyeAt < roof.from - 1 || eyeAt > roof.to + 1) return;
      const clear = roof.under + CAR_HEIGHT - eye.y;
      assert.ok(clear >= .1, `${altitude} m, ${speed} m/s, aspect ${aspect.toFixed(2)}: eye ${(-clear).toFixed(2)} m into the slab at ${eyeAt.toFixed(1)} m (bridge ${roof.from.toFixed(1)})`);
      assert.ok(eye.y > altitude + .4, 'the eye stays above the wheels');
    });
  }
});
test('a car on the road, over the deck or on a branch keeps its usual eye', () => {
  const frame = { right: [1, 0, 0], forward: [0, 0, -1] }, first = roofs[0], view = RACE_CAMERA.chase;
  for (const [altitude, car] of [[0, {}], [first.deck, {}], [5.2, { tokyoShortcut: 'a' }]]) {
    const y = altitude + rigHeight(view, altitude), eye = new Vector3(0, y, 9);
    assert.equal(orientTokyoChase(eye, new Vector3(0, 1, -34), new Vector3(0, altitude, 0), frame, race, first.from + 3, altitude, 16 / 9, 0, car, false), 0);
    assert.deepEqual(eye.toArray(), [0, y, 9]);
  }
});
