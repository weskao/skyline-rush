import assert from 'node:assert/strict';
import test from 'node:test';
import { createPresentation } from '../src/presentation.ts';
import { createRace } from '../src/game.js';
import { finishRace, finishRaceFrame } from '../src/race-finish.js';
import { ENDLESS_COLLISIONS } from '../src/endless-highway.ts';

function completedRace() {
  return Object.freeze({ phase: 'finished', routeFinish: true, elapsed: 58.62, mode: 'classic',
    player: Object.freeze({ speed: 71, distance: 5000 }),
    result: Object.freeze({ time: 58.62, position: 3, score: 520 }) });
}
test('finish and post-race cameras are allowed 3.5s without altering the saved result', () => {
  const race = completedRace(), before = structuredClone(race);
  const presentation = createPresentation(undefined, { finishCamera: () => true });
  const first = { ...presentation.update(race, 0, false, 0) };
  assert.equal(first.finishCameraMs, 0);
  assert.equal(first.results, false);
  assert.equal(presentation.update(race, .04, false, 1.5).finishCameraMs, 1500);
  assert.equal(presentation.update(race, .04, false, 1.999).results, false);
  const result = { ...presentation.update(race, .02, false, .002) };
  assert.equal(result.finishCameraMs, null);
  assert.equal(result.finishBackdropMs, 3499);
  assert.equal(presentation.update(race, .02, false, 10).finishBackdropMs, 3499);
  assert.equal(result.results, true);
  assert.deepEqual(race, before);
});
test('skip, comfort, and changing race release the post-race camera immediately', () => {
  const presentation = createPresentation(undefined, { finishCamera: () => true });
  const race = completedRace();
  presentation.update(race, .02, false, .4);
  presentation.skipFinish();
  assert.equal(presentation.update(race, 0).results, true);
  assert.equal(presentation.update(race, 0).finishCameraMs, null);
  assert.equal(presentation.update(race, 0).finishBackdropMs, null);
  const next = completedRace();
  assert.equal(presentation.update(next, 0).results, false);
  assert.equal(presentation.update(next, 0, true).results, true);
  assert.equal(presentation.update(next, 0, false).finishCameraMs, null);
  assert.equal(presentation.update(next, 0, false).finishBackdropMs, null);
  assert.equal(presentation.update({ phase: 'racing', player: { speed: 0 } }, 0).results, false);
});


test('the final racing frame cannot consume the new finish camera or its skip control', () => {
  const presentation = createPresentation(undefined, { finishCamera: () => true });
  presentation.update({ phase: 'racing', player: { speed: 0 } }, 0);
  const staleFrame = presentation.update(completedRace(), .05, false, 5.1);
  assert.equal(staleFrame.finishCameraMs, 0);
  assert.equal(staleFrame.results, false);
});

test('the final finish frame keeps its grade, while a manual camera uses ordinary light', async () => {
  const { configureRaceFilmBloom } = await import('../src/upcoming-lighting.ts');
  const pass = { enabled: true, strength: 0, threshold: 0 };
  const frame = { finishCameraMs: null, finishBackdropMs: 3499 };
  assert.equal(configureRaceFilmBloom(pass, 'medium', .5, 1.2, false, frame, false), 3499);
  assert.ok(pass.strength < .2 && pass.threshold > 1.6);
  assert.equal(configureRaceFilmBloom(pass, 'medium', .5, 1.2, false, frame, true), null);
  assert.deepEqual(pass, { enabled: true, strength: .5, threshold: 1.2 });
});

test('only an authoritative course finish offers a finish-line cinematic', () => {
  function end(mode, prepare) {
    const race = createRace('coast', { mode });
    race.phase = 'racing';
    race.elapsed = 29;
    race.player.speed = 60;
    const presentation = createPresentation(undefined, { finishCamera: () => true });
    presentation.update(race, 0);
    prepare(race);
    assert.equal(race.phase, 'finished', mode);
    return { race, presentation };
  }
  const cross = race => {
    race.player.distance = race.length;
    finishRace(race, race.length - 1, 1 / 60);
  };
  for (const mode of ['classic', 'stunt', 'checkpoint']) {
    const { race, presentation } = end(mode, cross);
    assert.equal(presentation.update(race, 0).finishCameraMs, 0, mode);
  }
  const cases = [
    ['stunt', race => { race.elapsed = race.stuntLimit; cross(race); }], // timer wins even at the finish station
    ['checkpoint', race => { race.checkpoint.expired = true; cross(race); }],
    ['endless', race => { race.player.collisions = ENDLESS_COLLISIONS; finishRaceFrame(race, 0, 1 / 60); }],
    ['elimination', race => {
      race.player.distance = 10;
      for (const rival of race.rivals) rival.distance = 100;
      finishRaceFrame(race, 0, 1 / 60);
    }],
  ];
  for (const [mode, prepare] of cases) {
    const { race, presentation } = end(mode, prepare);
    const official = structuredClone(race.result);
    assert.equal(presentation.update(race, 0).finishCameraMs, null, mode);
    const result = presentation.update(race, .61);
    assert.equal(result.results, true, mode);
    assert.equal(result.finishBackdropMs, null, mode);
    assert.deepEqual(race.result, official);
  }
});
