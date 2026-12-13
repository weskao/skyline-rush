import test from 'node:test';
import assert from 'node:assert/strict';
import { Object3D, PerspectiveCamera, Vector3 } from 'three';
import { installWorldBeatProbe } from './helpers/world-beat-probe.js';

async function patched(body) {
  let handle, result;
  await installWorldBeatProbe({ route: async (_pattern, handler) => { handle = handler; } });
  await handle({ fetch: async () => ({ text: async () => body }), fulfill: async value => { result = value.body; } });
  return result;
}

test('world beat probe captures the actual submit even when draw gains a trailing input', async () => {
  const source = await patched('function draw(race, submit, frame, finishMs, preRaceMs, showcaseId) { return submit(); }');
  const opening = { active: true, shot: '05-tokyo-wide', presentedElapsed: 1234 };
  const player = new Object3D(), camera = new PerspectiveCamera();
  const scope = { };
  const draw = new Function('opening', 'player', 'camera', 'Vector3', 'globalThis', source + '; return draw;')(opening, player, camera, Vector3, scope);
  let count = 0;
  assert.equal(draw({}, () => ++count, {}), 1);
  await Promise.resolve();
  assert.equal(count, 1);
  assert.equal(scope.__worldBeats.length, 1);
  assert.equal(scope.__worldBeats[0].shot, '05-tokyo-wide');
  assert.equal(scope.__worldBeats[0].elapsed, 1234);
  assert.equal(scope.__worldBeats[0].vp.length, 16);
});

test('world beat probe rejects missing or ambiguous draw hooks', async () => {
  const hook = 'function draw(race, submit, frame) {}';
  await assert.rejects(patched('function render(race, submit, frame) {}'), /found 0/);
  await assert.rejects(patched(hook + '\n' + hook), /found 2/);
});
