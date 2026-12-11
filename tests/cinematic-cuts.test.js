import test from 'node:test';
import assert from 'node:assert/strict';
import { OPENING, openingCutShade, sampleCinematic } from '../src/cinematic-shots.ts';

test('only real location or actor discontinuities get an opening light dip', () => {
  const edited = [];
  let cut = 0;
  for (const shot of OPENING) {
    if (openingCutShade(cut) > 0) edited.push(shot.id);
    cut += shot.ms;
  }
  assert.deepEqual(edited, ['05-launch', '06-tokyo-night', '07-drift', '09-rocket-flight', '11-logo-reveal', '12-main-menu']);
  assert.equal(cut, 18_000);
  for (const t of [-1, NaN, Infinity, 1000, 8900, 9900, 14000, 17999, cut]) {
    assert.equal(openingCutShade(t), 0);
  }
});

test('the light eases on both sides of the actual cut without black or altered shot timing', () => {
  for (const at of [6000, 7200, 8450, 11000, 15000, 16400]) {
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
