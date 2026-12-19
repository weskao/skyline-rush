import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Object3D, PerspectiveCamera } from 'three';
import { OPENING } from '../src/cinematic-shots.ts';
import { homeArrivalCue } from '../src/cinematic-home-arrival.ts';
import { beginWorldOpening } from '../src/world-cinematic-frames.ts';
import * as frameModule from '../src/world-frame-readiness.ts';

const race = { phase: 'racing', trackId: 'stormline' };
function harness(lost = false, diagnostics = true) {
  const calls = [];
  const renderer = { info: { reset: () => calls.push('reset') }, getContext: () => ({ isContextLost: () => lost }) };
  const composer = { render: dt => calls.push(['render', dt]) };
  const frames = { wait: snapshot => { calls.push(['wait', snapshot]); return false; }, presented: (r, id) => calls.push(['presented', r, id]) };
  const deep = diagnostics ? { draw: dt => calls.push(['deep', dt]) } : null;
  return { calls, draw: frameModule.createWorldFrameDraw(renderer, composer, frames, deep) };
}

test('ordinary frames reset counters, draw and publish the selected track', () => {
  const { calls, draw } = harness(false, false);
  assert.equal(draw(race, .016, false), true);
  assert.deepEqual(calls, ['reset', ['render', .016], ['presented', race, 'stormline']]);
});
test('diagnostics record live frames but never trial snapshots', () => {
  const { calls, draw } = harness();
  assert.equal(draw(race, .016, false, null), true);
  assert.equal(draw(race, .02, true), true);
  assert.deepEqual(calls, ['reset', ['deep', .016], ['presented', race, null], 'reset', ['render', .02]]);
});
test('context loss waits instead of publishing the frame', () => {
  const { calls, draw } = harness(true);
  assert.equal(draw(race, .016, false), false);
  assert.deepEqual(calls, ['reset', ['deep', .016], ['wait', false]]);
});

test('the opening publishes audio only for submitted live frames, from the road car and Home arrival cue', () => {
  const canvas = { dataset: {} }, camera = new PerspectiveCamera(), player = new Object3D(), heard = [];
  const cues = [];
  let lost = true;
  const renderer = { info: { reset() {} }, getContext: () => ({ isContextLost: () => lost }) };
  const composer = { render() {} }, frames = { wait: () => false, presented() {} };
  const draw = frameModule.createWorldFrameDraw(renderer, composer, frames, null, { canvas, camera, player, allowRaceMotion: () => true });
  const ready = { phase: 'ready', trackId: 'coast' }, audio = frame => heard.push([frame.shot, frame.car?.speed, frame.car?.boosting]);
  const opening = beginWorldOpening(canvas, 0, () => {}, audio);
  const starts = id => OPENING.slice(0, OPENING.findIndex(shot => shot.id === id)).reduce((sum, shot) => sum + shot.ms, 0);
  const road = { player: { speed: 71, altitude: 0, boosting: true }, pickups: [] };
  assert.equal(draw(ready, .016, true, null, { now: starts('08-nitro'), venue: 'tokyo', road }), false);
  assert.deepEqual(heard, []);
  lost = false;
  draw(ready, .016, true, null);
  assert.deepEqual(heard, [], 'a trial with no opening frame does not publish stale shots');
  draw(ready, .016, true, null, { now: starts('08-nitro') + 5, venue: 'tokyo', road });
  assert.deepEqual(heard, [['08-nitro', 71, true]]);
  const home = OPENING.at(-1), progress = .25;
  draw(ready, .016, false, null, { now: starts(home.id) + home.ms * progress, venue: 'home', onArrival: cue => { cues.push(cue); } });
  assert.deepEqual(cues, [homeArrivalCue(progress)]);
  assert.deepEqual(heard.at(-1), [home.id, cues[0].speed, cues[0].nitro]);
  opening.stop('skip');
  draw(ready, .016, false, null);
  assert.equal(heard.length, 2);
});

test('opening rim changes use the actual paint orbit beats and only wrap the Garage draw', () => {
  const canvas = { dataset: {} }, player = new Object3D(), camera = new PerspectiveCamera();
  const renderer = { info: { reset() {} }, getContext: () => ({ isContextLost: () => false }) };
  const frames = { wait() {}, presented() {} };
  const seen = [];
  let visible = 0;
  const draw = frameModule.createWorldFrameDraw(renderer, { render: () => seen.push(visible) }, frames, null, {
    canvas, player, camera, allowRaceMotion: () => true,
    withOpeningRims(look, submit) {
      visible = look;
      try { return submit(); } finally { visible = 0; }
    },
  });
  const opening = beginWorldOpening(canvas, 0, () => {});
  const ready = { phase: 'ready', trackId: 'coast' };
  const step = OPENING.findIndex(shot => shot.id === '04-orbital-camera');
  const orbit = OPENING[step], start = OPENING.slice(0, step).reduce((sum, shot) => sum + shot.ms, 0);
  for (const progress of [0, .34, .60, .94])
    draw(ready, .016, true, null, { now: start + orbit.ms * progress, venue: 'garage' });
  assert.deepEqual(seen, [0, 1, 2, 0]);
  assert.equal(visible, 0, 'temporary rim appearance is already gone when composition returns');
  opening.stop('skip');
  draw(ready, .016);
  assert.equal(seen.at(-1), 0);
});

test('Garage presentation runs after a real draw, not a snapshot or a lost context', () => {
  let lost = true;
  const calls = [];
  const draw = frameModule.createWorldFrameDraw(
    { info: { reset() {} }, getContext: () => ({ isContextLost: () => lost }) },
    { render: () => calls.push('render') },
    { wait: () => false, presented: () => calls.push('track') },
    null, undefined, () => calls.push('garage'),
  );
  assert.equal(draw(race, .02), false);
  lost = false;
  draw(race, .02, true);
  draw(race, .02);
  assert.deepEqual(calls, ['render', 'render', 'render', 'garage', 'track']);
});
