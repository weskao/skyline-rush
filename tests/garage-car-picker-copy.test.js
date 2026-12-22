// Every player car in the Garage picker gets the same lock, star-requirement and trial copy in en and zh-TW.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Color } from 'three';
import { CARS, CAR_TRIALS, CYAN_UNLOCK_STARS } from '../src/car-catalog.ts';
import { garageLoadingColors } from '../src/garage-car-shimmer.ts';
import { t } from '../src/i18n.ts';

test('each car has a name in en and zh-TW, and the Riftfin T2 reads 裂鰭 T2', () => {
  for (const id of Object.keys(CARS)) for (const locale of ['en', 'zh-TW'])
    assert.notEqual(t('car.' + id, undefined, locale), 'car.' + id, `${id} ${locale}`);
  assert.equal(t('car.riftfin-t2', undefined, 'zh-TW'), '裂鰭 T2');
  assert.equal(t('car.riftfin-t2', undefined, 'en'), 'Riftfin T2');
});

test('the star requirement text carries the Cyan Widebody GT\'s own 24 stars, not the GT\'s 18', () => {
  assert.equal(CYAN_UNLOCK_STARS, 24);
  assert.equal(t('car.trial.progress', { stars: 7, need: CARS['cyan-widebody-gt'].stars }, 'en'), '7 / 24 Career stars');
  assert.equal(t('car.trial.progress', { stars: 7, need: CARS['cyan-widebody-gt'].stars }, 'zh-TW'), '生涯星數 7 / 24');
  assert.equal(t('car.trial.progress', { stars: 7, need: CARS['crimson-gt'].stars }, 'en'), '7 / 18 Career stars');
});

test('every trial string exists in both locales', () => {
  for (const key of ['progress', 'startTrial', 'trialUntil', 'trialEnded', 'trialError'])
    for (const locale of ['en', 'zh-TW'])
      assert.notEqual(t('car.trial.' + key, { stars: 1, need: 2, time: 'x' }, locale), 'car.trial.' + key, `${key} ${locale}`);
});

test('the picker shows the star requirement for every car that needs stars, and a trial button only for trial cars', () => {
  const vue = readFileSync(new URL('../src/GarageCarPicker.vue', import.meta.url), 'utf8');
  assert.deepEqual(Object.keys(CAR_TRIALS), ['crimson-gt', 'riftfin-t2']);
  assert.match(vue, /Object\.keys\(CARS\)[^\n]*\.stars( \?\? 0\))? > 0/, 'every car that needs stars gets a row, trial or not');
  assert.match(vue, /<template v-if="hasTrial\(id\)">/, 'the trial button and its states stay on trial cars');
  assert.match(vue, /:aria-describedby="access\(id\) !== 'owned' \? `car-trial-\$\{id\}` : undefined"/);
  assert.match(vue, /:id="`car-trial-\$\{id\}`"/);
  assert.match(vue, /:aria-label="`\$\{text\('car\.' \+ id\)\} · \$\{text\('car\.trial\.startTrial'\)\}`"/);
  assert.doesNotMatch(vue.replace(/<style>[\s\S]*<\/style>/, ''), /crimson-gt|riftfin-t2|cyan-widebody-gt/, 'markup and script name no single car');
});

test('every car has its own light on the compact picker card, and Solar uses its signature yellow on every layout', () => {
  const read = file => readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8');
  const light = (css, id) => css.match(new RegExp(`button\\[data-car="${id}"\\] \\{ --car-light: (#[0-9a-f]{6})[0-9a-f]{2}; \\}`))?.[1];
  const compact = read('garage-studio-redesign.css'), wide = read('GarageCarPicker.vue');
  const lights = Object.keys(CARS).map(id => light(compact, id));
  assert.ok(lights.every(Boolean), `missing: ${Object.keys(CARS).filter((_, i) => !lights[i])}`);
  assert.equal(new Set(lights).size, lights.length, 'no two cars share a card light');
  const signature = '#' + new Color(garageLoadingColors('solar-vortex-gt').lineColor).getHexString();
  assert.deepEqual([light(compact, 'solar-vortex-gt'), light(wide, 'solar-vortex-gt')], [signature, signature]);
});
