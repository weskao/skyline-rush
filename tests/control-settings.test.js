import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONTROLS_KEY, controlSettings } from '../src/control-settings.ts';
import * as hudSettings from '../src/control-settings.ts';

const defaults = { mode: 'slide', hand: 'left', fullLock: 60, brakePull: 'balanced', size: 'M', opacity: 0.9, flyMode: 'hold', sensitivity: 1, ghost: false, layout: {}, version: 1 };

test('non-objects and outdated versions fall back to defaults', () => {
  assert.equal(CONTROLS_KEY, 'skyline-rush-controls');
  for (const bad of [undefined, null, 'x', 7, [], {}, { version: 0, hand: 'right' }, { version: 2, hand: 'right' }]) {
    assert.deepEqual(controlSettings(bad), defaults);
  }
});

test('valid values round-trip and unknown keys are dropped', () => {
  const valid = { mode: 'buttons', hand: 'right', fullLock: 80, brakePull: 'firm', size: 'L', opacity: 0.5, flyMode: 'toggle', sensitivity: 1, ghost: false, layout: {}, version: 1 };
  assert.deepEqual(controlSettings({ ...valid, extra: true }), valid);
  // Rail assist was removed (no effect under the v0.33.0 handling): an old saved value is dropped.
  assert.equal('railAssist' in controlSettings({ ...valid, railAssist: true }), false);
});

test('tilt steering survives validated preference storage without changing older defaults', () => {
  assert.equal(controlSettings({ version: 1, mode: 'tilt' }).mode, 'tilt');
});

test('older settings get balanced slide braking and invalid saved values fall back safely', () => {
  assert.equal(controlSettings({ version: 1, hand: 'right' }).brakePull, 'balanced');
  assert.equal(controlSettings({ version: 1, brakePull: 'invalid' }).brakePull, 'balanced');
  assert.equal(controlSettings({ version: 1, brakePull: 'light' }).brakePull, 'light');
});

test('bad values fall back per field; opacity clamps to 0.4-1', () => {
  const result = controlSettings({ version: 1, mode: 'x', hand: 1, fullLock: 50, size: 'XL', flyMode: null, opacity: NaN });
  assert.deepEqual(result, defaults);
  assert.equal(controlSettings({ version: 1, opacity: 0 }).opacity, 0.4);
  assert.equal(controlSettings({ version: 1, opacity: 5 }).opacity, 1);
  assert.equal(controlSettings({ version: 1, opacity: '0.5' }).opacity, 0.9);
});

test('sensitivity and normalized layout survive storage validation; unsafe coordinates are dropped', () => {
  const prefs = controlSettings({ version: 1, sensitivity: 0.5, layout: { fly: { x: 0.8, y: 0.7 }, nitro: { x: 0.7, y: 0.6 }, left: { x: NaN, y: 0.4 }, unknown: { x: 0, y: 0 } } });
  assert.equal(prefs.sensitivity, 0.5);
  assert.deepEqual(prefs.layout, { fly: { x: 0.8, y: 0.7 }, nitro: { x: 0.7, y: 0.6 } });
  assert.equal(controlSettings({ version: 1, sensitivity: -10 }).sensitivity, 0.4);
  assert.equal(controlSettings({ version: 1, sensitivity: Infinity }).sensitivity, 1);
});


test('scenario 1 — HUD defaults to Hybrid A+B for missing or invalid preferences', () => {
  const { resolveHudMode, readHudMode } = hudSettings;
  assert.equal(resolveHudMode(null), 'hybrid');
  assert.equal(resolveHudMode('random'), 'hybrid');
  assert.equal(readHudMode({ getItem: () => null }), 'hybrid');
});

test('scenario 2 — Competitive C persists independently of rotation and legacy driving controls', () => {
  const { HUD_MODE_KEY, readHudMode, writeHudMode } = hudSettings;
  const values = new Map();
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  writeHudMode('competitive', storage);
  assert.equal(values.get(HUD_MODE_KEY), 'competitive');
  assert.equal(readHudMode(storage), 'competitive');
  assert.equal(readHudMode(storage), 'competitive');
  writeHudMode('hybrid', storage);
  assert.equal(readHudMode(storage), 'hybrid');
});

test('invalid values and unavailable storage safely use Hybrid A+B', () => {
  const { readHudMode, writeHudMode, resolveHudMode } = hudSettings;
  const blocked = { getItem: () => { throw Error('blocked'); }, setItem: () => { throw Error('blocked'); } };
  assert.equal(readHudMode(blocked), 'hybrid');
  assert.doesNotThrow(() => writeHudMode('competitive', blocked));
  assert.equal(resolveHudMode('COMPETITIVE'), 'hybrid');
});

test('HUD mode activation sets only presentation state, not control layout or action input', () => {
  assert.equal(typeof hudSettings.activateHudMode, 'function');
  const root = { dataset: { phase: 'racing' } };
  const storage = { setItem(key, value) { assert.equal(key, hudSettings.HUD_MODE_KEY); assert.equal(value, 'competitive'); } };
  assert.equal(hudSettings.activateHudMode('competitive', root, storage), 'competitive');
  assert.deepEqual(root.dataset, { phase: 'racing', hudMode: 'competitive' });
});

test('HUD preference survives a localStorage getter that throws before access', () => {
  const oldDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  try {
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('SecurityError'); } });
    assert.equal(hudSettings.readHudMode(), 'hybrid');
    assert.doesNotThrow(() => hudSettings.writeHudMode('hybrid'));
  } finally {
    if (oldDescriptor) Object.defineProperty(globalThis, 'localStorage', oldDescriptor);
    else delete globalThis.localStorage;
  }
});

test('minimap scope defaults to full on mouse devices and nearby on touch devices', () => {
  const { readMinimapScope } = hudSettings;
  const empty = { getItem: () => null };
  assert.equal(readMinimapScope(empty, false), 'full');
  assert.equal(readMinimapScope(empty, true), 'nearby');
  assert.equal(readMinimapScope({ getItem: () => 'broken' }, true), 'nearby');
});
test('explicit scope overrides device and reset restores the device default', () => {
  const { readMinimapScope, writeMinimapScope, resetHudPreferences } = hudSettings;
  const values = new Map();
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  writeMinimapScope('full', storage);
  assert.equal(readMinimapScope(storage, true), 'full');
  writeMinimapScope('nearby', storage);
  assert.equal(readMinimapScope(storage, false), 'nearby');
  resetHudPreferences(storage);
  assert.equal(readMinimapScope(storage, false), 'full');
  assert.equal(readMinimapScope(storage, true), 'nearby');
});
test('blocked minimap scope storage falls back without throwing', () => {
  const { readMinimapScope, writeMinimapScope } = hudSettings;
  const blocked = { getItem() { throw Error('blocked'); }, setItem() { throw Error('blocked'); } };
  assert.equal(readMinimapScope(blocked, true), 'nearby');
  assert.doesNotThrow(() => writeMinimapScope('full', blocked));
});
