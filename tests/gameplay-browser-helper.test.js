import assert from 'node:assert/strict';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { Group } from 'three';
import { dressedAs } from './helpers/gameplay-browser.js';

test('model polling distinguishes a scene still loading after navigation from a procedural car', async () => {
  const window = {};
  // Run the real page.evaluate callback against successive scene states without launching Chrome.
  const page = { evaluate: async callback => runInNewContext(`(${callback})()`, { window }) };
  assert.equal(await dressedAs(page), undefined);
  const player = new Group();
  window.gameScene = { player };
  assert.equal(await dressedAs(page), null);
  const model = new Group();
  model.userData.garageModel = 'cyan-widebody-gt';
  player.add(model);
  assert.equal(await dressedAs(page), 'cyan-widebody-gt');
});
