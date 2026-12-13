import test from 'node:test';
import assert from 'node:assert/strict';
import { installFilmProbe, replaceFrameHook } from './helpers/film-probe.js';

async function capturedBody(body) {
  let handler;
  await installFilmProbe({ route: async (pattern, handle) => {
    assert.match('/src/world-cinematic-frames.ts', pattern);
    handler = handle;
  } });
  const response = { text: async () => body };
  let result;
  await handler({ fetch: async () => response, fulfill: async value => {
    assert.equal(value.response, response);
    result = value.body;
  } });
  return result;
}

test('film probe captures each frame when draw gains an optional trailing input', async () => {
  const emitted = 'function draw(race, submit, frame, finishMs, preRaceMs, showcaseId) { return submit(); }';
  const patched = await capturedBody(emitted);
  assert.match(patched, /function draw\(race, submit, frame, finishMs, preRaceMs, showcaseId\) \{\s*\{\s*const live = submit/);
  assert.equal(patched.match(/__filmFrames/g).length, 1);
  assert.match(patched, /return live\(\);/);
  assert.match(patched, /return submit\(\); \}$/);
});

test('film probe rejects absent or ambiguous frame hooks instead of skipping the measurement', async () => {
  const hook = 'function draw(race, submit, frame) {}';
  await assert.rejects(capturedBody('function render(race, submit, frame) {}'), /found 0/);
  await assert.rejects(capturedBody(hook + '\n' + hook), /found 2/);
});

test('a specific submit hook preserves its enclosing renderer and rejects ambiguous insertion', () => {
  const anchor = 'practical.draw(shot, progress, submit, hdr)';
  const body = `return paint.draw(shot, progress, () => ${anchor});`;
  const replacement = 'practical.draw(shot, progress, () => observed($&), hdr)';
  assert.equal(replaceFrameHook(body, anchor, replacement), `return paint.draw(shot, progress, () => ${replacement});`);
  assert.throws(() => replaceFrameHook('', anchor, replacement), /found 0/);
  assert.throws(() => replaceFrameHook(body + body, anchor, replacement), /found 2/);
});
