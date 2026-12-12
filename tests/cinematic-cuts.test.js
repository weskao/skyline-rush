import test from 'node:test';
import assert from 'node:assert/strict';
import { OPENING, createOpeningCutPlayback, openingCutShade, sampleCinematic } from '../src/cinematic-shots.ts';

test('only discontinuous close-ups and real location jumps get an opening light dip', () => {
  const edited = [];
  let cut = 0;
  for (const shot of OPENING) {
    if (openingCutShade(cut) > 0) edited.push(shot.id);
    cut += shot.ms;
  }
  assert.deepEqual(edited, ['02-wheel-detail', '05-launch', '06-tokyo-night', '07-drift', '09-rocket-flight', '12-main-menu']);
  assert.equal(cut, 18_000);
  for (const t of [-1, NaN, Infinity, 1000, 8900, 9900, 14000, 17999, cut]) {
    assert.equal(openingCutShade(t), 0);
  }
});

test('the light eases on both sides of the actual cut without black or altered shot timing', () => {
  for (const at of [1450, 6000, 7200, 8450, 11000, 16400]) {
    const peak = openingCutShade(at);
    assert.ok(peak > .5 && peak < .82);
    assert.ok(openingCutShade(at - 70) > openingCutShade(at - 120));
    assert.ok(openingCutShade(at - 20) > openingCutShade(at - 70));
    assert.ok(openingCutShade(at + 70) < openingCutShade(at + 20));
    assert.ok(openingCutShade(at + 120) < openingCutShade(at + 70));
    assert.ok(Math.abs(peak - openingCutShade(at - .1)) < .0001);
    assert.ok(Math.abs(peak - openingCutShade(at + .1)) < .0001);
    assert.equal(openingCutShade(at - 250), 0);
    assert.equal(openingCutShade(at + 250), 0);
    assert.notEqual(sampleCinematic(OPENING, at - .1).shot, sampleCinematic(OPENING, at).shot);
  }
});

test('a late submitted frame keeps a subtle light dip across the Coast-to-Tokyo cut', () => {
  const playback = createOpeningCutPlayback();
  assert.equal(playback(7050), 0);
  const incoming = playback(7430);
  assert.ok(incoming >= .3 && incoming < .5);
  assert.equal(playback(7430), incoming, 'reading the same frame should not consume its shade');
  assert.ok(playback(7490) > 0 && playback(7490) < incoming, 'ease the light back as frames arrive');
  assert.equal(playback(7570), 0);
  assert.equal(playback(null), 0, 'cancellation resets the edit');
  assert.equal(playback(9000), 0, 'starting past a cut should not trigger it');
  for (const ms of [7050, 7130, 7200, 7260, 7430, 9500, 9900]) {
    assert.equal(playback(ms), openingCutShade(ms), 'ordinary playback after a rewind keeps the authored curve');
  }
});

test('a partial light dip still eases the first displayed shot after dropped frames', async () => {
  const { createGridCutPlayback, preRaceCutShade } = await import('../src/cinematic-shots.ts');
  for (const [createPlayback, authored, cut, priorGap, incomingGap, minimum] of [
    [createOpeningCutPlayback, openingCutShade, 7200, 140, 170, .44],
    [createOpeningCutPlayback, openingCutShade, 16400, 140, 235, .44],
    [createGridCutPlayback, preRaceCutShade, 1050, 100, 180, .28],
  ]) {
    const playback = createPlayback();
    const outgoing = playback(cut - priorGap);
    assert.ok(outgoing > 0 && outgoing < minimum, 'only the edge of the outgoing dip was shown');
    const elapsed = cut + incomingGap;
    assert.ok(authored(elapsed) < minimum);
    assert.equal(playback(elapsed), minimum, 'the first new view keeps a perceptible transition');
    assert.ok(playback(elapsed + 50) > 0 && playback(elapsed + 50) < minimum);
    assert.equal(playback(elapsed + 140), 0);
  }
});

test('normal consecutive frames still follow the authored light without a recovery pulse', async () => {
  const { createGridCutPlayback, preRaceCutShade } = await import('../src/cinematic-shots.ts');
  for (const [createPlayback, authored, cut] of [
    [createOpeningCutPlayback, openingCutShade, 7200],
    [createGridCutPlayback, preRaceCutShade, 1050],
  ]) {
    for (const fps of [15, 30, 60]) {
      const playback = createPlayback();
      for (let t = cut - 247; t < cut + 250; t += 1000 / fps) assert.equal(playback(t), authored(t));
    }
  }
});

test('the pre-race edit softens only the aerial, low grid and chase joins', async () => {
  const { PRE_RACE, preRaceCutShade } = await import('../src/cinematic-shots.ts');
  assert.equal(PRE_RACE.reduce((total, shot) => total + shot.ms, 0), 3000);
  assert.equal(preRaceCutShade(0), 0);
  for (const point of [1050, 1850]) {
    assert.ok(preRaceCutShade(point - 50) > 0);
    assert.ok(preRaceCutShade(point) > preRaceCutShade(point - 50));
    assert.ok(preRaceCutShade(point) < .5);
    assert.ok(preRaceCutShade(point + 55) > preRaceCutShade(point + 90));
  }
  assert.equal(preRaceCutShade(2550), 0);
  assert.equal(preRaceCutShade(2999), 0);
  assert.equal(preRaceCutShade(null), 0);
});

test('the pre-race light is delivered only after the selected grid frame is drawn', async () => {
  const { createPresentation } = await import('../src/presentation.ts');
  const frames = [];
  const camera = createPresentation(undefined, { racePrelude: () => true, showPreludeLight: value => frames.push(value) });
  const race = { phase: 'countdown', countdown: 3, mode: 'classic' };
  camera.beforeCountdown(race, 0, false, false);
  camera.afterDraw();
  for (const dt of [.35, .35, .35]) camera.beforeCountdown(race, dt, false, false);
  assert.deepEqual(frames, [0]);
  camera.afterDraw();
  assert.equal(frames[1], .46);
  camera.skipPrelude();
  camera.beforeCountdown(race, 0, false, false);
  camera.afterDraw();
  assert.deepEqual(frames, [0, .46, 0]);
  assert.equal(race.countdown, 3);
});

test('late grid draws preserve one light cue and never prolong the countdown hold', async () => {
  const { createPresentation } = await import('../src/presentation.ts');
  const shades = [];
  const camera = createPresentation(undefined, { racePrelude: () => true, showPreludeLight: value => shades.push(value) });
  const race = { phase: 'countdown', countdown: 3, mode: 'classic' };
  for (const dt of [0, .38, .38, .18]) {
    camera.beforeCountdown(race, dt, false, false);
    camera.afterDraw();
  }
  assert.equal(shades.at(-1), 0);
  camera.beforeCountdown(race, .38, false, false);
  assert.equal(shades.at(-1), 0, 'wait for the new grid frame to draw');
  camera.afterDraw();
  assert.ok(shades.at(-1) >= .2, 'cover the skipped dip on the first new camera frame');
  const incoming = shades.at(-1);
  camera.beforeCountdown(race, .06, false, false);
  camera.afterDraw();
  assert.ok(shades.at(-1) > 0 && shades.at(-1) < incoming);
  camera.beforeCountdown(race, .09, false, false);
  camera.afterDraw();
  assert.equal(shades.at(-1), 0, 'do not repeat the catch-up shade');
  camera.skipPrelude();
  camera.beforeCountdown(race, 0, false, false);
  camera.afterDraw();
  assert.equal(shades.at(-1), 0);
  assert.equal(race.countdown, 3);
});
