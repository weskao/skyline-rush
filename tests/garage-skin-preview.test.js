import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { equipGarageSkin, selectGarageSkin } from '#garage-skin-runtime';
import { wave3DemoExperience } from '#wave3-demo-race';
import { DEFAULT_SKINS, SKIN_CATEGORIES } from '../src/garage-skin-catalog.ts';
import { setupGarageSkinPreview } from '../src/garage-skin-preview.ts';
import { garageStudioView, updateGarageStudioView } from '../src/garage-view-state.ts';

test('skin preview reflects equipped vs staged, account, and visibility without changing race effects', () => {
  const garageScreen = { open: true };
  const attributes = new Map();
  const calls = [];
  let accountChanged;
  const syncSkins = setupGarageSkinPreview({
    garageScreen,
    preview: { setAttribute: (name, value) => attributes.set(name, value) },
    getWorld: () => ({
      setCosmeticSkins: ids => calls.push(['equipped', ids.thruster]),
      setGarageSkinPreview: (ids, home, visible) => calls.push(['preview', ids.thruster, home, visible]),
    }),
    inspect: () => calls.push(['inspect', attributes.get('data-skin-preview-thruster')]),
    subscribeAccount: callback => { accountChanged = callback; },
  });

  // Start with a fresh account so no remembered preference can affect the results.
  accountChanged('garage-skin-preview-test-A');
  assert.equal(wave3DemoExperience.getOperationScope().accountId, 'garage-skin-preview-test-A');
  for (const category of SKIN_CATEGORIES) {
    assert.equal(attributes.get('data-skin-preview-' + category), DEFAULT_SKINS[category]);
    assert.equal(attributes.get('data-skin-equipped-' + category), DEFAULT_SKINS[category]);
  }
  assert.equal(selectGarageSkin('thruster-ion'), true);
  assert.deepEqual(calls.splice(-3), [
    ['equipped', DEFAULT_SKINS.thruster],
    ['preview', 'thruster-ion', true, true],
    ['inspect', 'thruster-ion'],
  ]);
  assert.equal(garageStudioView.effectsReminder, 0);
  assert.equal(attributes.get('data-skin-equipped-thruster'), DEFAULT_SKINS.thruster);

  updateGarageStudioView({ page: 'studio', effectsVisible: false });
  assert.equal(equipGarageSkin('thruster-ion'), true);
  assert.deepEqual(calls.splice(-3), [
    ['equipped', 'thruster-ion'], ['preview', 'thruster-ion', false, false], ['inspect', 'thruster-ion'],
  ]);
  assert.equal(attributes.get('data-skin-equipped-thruster'), 'thruster-ion');
  assert.equal(garageStudioView.effectsReminder, 1);

  garageScreen.open = false;
  assert.equal(selectGarageSkin('thruster-plasma'), true);
  syncSkins();
  assert.deepEqual(calls.splice(-3), [
    ['equipped', 'thruster-ion'], ['preview', 'thruster-ion', false, true], ['inspect', 'thruster-ion'],
  ]);
  assert.equal(garageStudioView.effectsReminder, 1);

  accountChanged('garage-skin-preview-test-B');
  assert.equal(wave3DemoExperience.getOperationScope().accountId, 'garage-skin-preview-test-B');
  assert.equal(attributes.get('data-skin-preview-thruster'), DEFAULT_SKINS.thruster);
  assert.equal(attributes.get('data-skin-equipped-thruster'), DEFAULT_SKINS.thruster);
});

test('garage controller calls the skin bridge instead of implementing it', () => {
  const source = readFileSync(new URL('../src/garage-ui.ts', import.meta.url), 'utf8');
  assert.match(source, /setupGarageSkinPreview\(/);
  assert.doesNotMatch(source, /data-skin-preview-|subscribeGarageSkins\(/);
});
