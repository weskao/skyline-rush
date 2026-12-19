import './helpers/enable-solar.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const store = new Map();
globalThis.localStorage = {
  getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, String(value)), removeItem: key => store.delete(key),
};
const { setupGarageCarActions } = await import('../src/garage-car-actions.ts');
const { garageCars } = await import('../src/garage-view-state.ts');
const { CARS, CAR_TRIALS, equipCar, equippedCar } = await import('../src/car-catalog.ts');

/** A click whose target sits inside `closest(selector)` for the given attribute. */
class FakeClick extends Event {
  constructor(attrs) { super('click'); this.fake = { closest: selector => {
    const name = selector.match(/^\[([\w-]+)/)?.[1];
    return name && name in attrs ? { dataset: { car: attrs['data-car'], carTrial: attrs['data-car-trial'] } } : null;
  } }; }
  get target() { return this.fake; }
}
function setup(stars) {
  const panel = Object.assign(new EventTarget(), { open: true, querySelector: () => null });
  const calls = { previews: [], syncs: 0, expired: 0 };
  const actions = setupGarageCarActions(panel, {
    getStars: () => stars, syncProgress: async () => { calls.syncs++; }, preview: id => calls.previews.push(id),
    selected: () => actions.refresh(), onTrialExpired: () => { calls.expired++; },
  });
  return { panel, actions, calls };
}

test('trial expiry scheduling belongs to the open Garage session', () => {
  const source = readFileSync(new URL('../src/garage-car-actions.ts', import.meta.url), 'utf8');
  assert.match(source, /if \(panel\.open && ends < Infinity\)/);
  assert.match(source, /panel\.addEventListener\('close', \(\) => \{ if \(!panel\.open\) clearTimeout\(expiry\); \}\)/);
});

test('the Garage refresh reports every car\'s access and each trial car\'s own start', () => {
  store.clear();
  const owner = setup(24);
  owner.actions.refresh();
  assert.deepEqual(Object.keys(garageCars.access), Object.keys(CARS));
  assert.deepEqual({ ...garageCars.access }, { roadster: 'owned', 'crimson-gt': 'owned', 'riftfin-t2': 'owned', 'cyan-widebody-gt': 'owned', 'solar-vortex-gt': 'locked' });
  owner.panel.open = false;
  owner.actions.refresh();
  const { actions, panel } = setup(0);
  actions.refresh();
  assert.deepEqual({ ...garageCars.access }, { roadster: 'owned', 'crimson-gt': 'locked', 'riftfin-t2': 'locked', 'cyan-widebody-gt': 'locked', 'solar-vortex-gt': 'locked' });
  assert.equal(garageCars.trials['crimson-gt'], undefined);
  store.set(CAR_TRIALS['crimson-gt'].key, String(Date.now() - 1000));
  actions.refresh();
  assert.equal(garageCars.access['crimson-gt'], 'trial');
  assert.notEqual(garageCars.trials['crimson-gt'], undefined);
  panel.open = false;
  actions.refresh();
});

test('a trial button starts its own car\'s trial and selects that car; a star-only car cannot start one', () => {
  store.clear();
  const { panel, actions, calls } = setup(0);
  actions.refresh();
  panel.dispatchEvent(new FakeClick({ 'data-car-trial': 'riftfin-t2' }));
  assert.ok(!store.has(CAR_TRIALS['riftfin-t2'].key), 'the Riftfin T2 is star-only and cannot open a retired trial');
  assert.equal(garageCars.access['riftfin-t2'], 'locked');
  assert.equal(calls.syncs, 0);
  panel.dispatchEvent(new FakeClick({ 'data-car-trial': 'crimson-gt' }));
  assert.ok(store.has(CAR_TRIALS['crimson-gt'].key), 'GT trial saved');
  assert.equal(equippedCar(), 'crimson-gt');
  assert.equal(garageCars.access['crimson-gt'], 'trial');
  assert.equal(garageCars.access['cyan-widebody-gt'], 'locked', 'the GT trial never grants the Cyan Widebody GT');
  assert.equal(garageCars.trialError, false);
  assert.equal(calls.syncs, 1);
  panel.open = false;
  panel.dispatchEvent(new Event('close'));
});

test('starting a trial moves focus to that car\'s own button', () => {
  store.clear();
  const focused = [];
  const { panel } = setup(0);
  panel.querySelector = selector => ({ focus: () => focused.push(selector) });
  panel.dispatchEvent(new FakeClick({ 'data-car-trial': 'crimson-gt' }));
  assert.deepEqual(focused, ['[data-car="crimson-gt"]']);
  panel.open = false;
  panel.dispatchEvent(new Event('close'));
});

test('a trial that cannot be saved reports the error and starts nothing', () => {
  store.clear();
  const { panel, calls } = setup(0);
  const setItem = globalThis.localStorage.setItem;
  globalThis.localStorage.setItem = () => {}; // storage that silently drops writes
  try {
    panel.dispatchEvent(new FakeClick({ 'data-car-trial': 'crimson-gt' }));
    assert.equal(garageCars.trialError, true);
    assert.equal(garageCars.access['crimson-gt'], 'locked');
    assert.equal(calls.syncs, 0);
  } finally { globalThis.localStorage.setItem = setItem; }
  panel.dispatchEvent(new FakeClick({ 'data-car-trial': 'crimson-gt' }));
  assert.equal(garageCars.trialError, false, 'the next trial that saves clears the error');
  panel.open = false;
  panel.dispatchEvent(new Event('close'));
});

test('the open Garage schedules the GT trial\'s own expiry and the expiry locks it', async t => {
  store.clear();
  equipCar('roadster', undefined, 0); // an earlier test left the GT equipped; start from a fresh Garage
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_700_000_000_000 });
  const { panel, actions, calls } = setup(0);
  panel.dispatchEvent(new FakeClick({ 'data-car-trial': 'crimson-gt' }));
  assert.equal(calls.expired, 0);
  t.mock.timers.tick(24 * 60 * 60 * 1000 - 1);
  assert.equal(calls.expired, 0, 'still live one millisecond before the end');
  t.mock.timers.tick(1);
  assert.equal(calls.expired, 1);
  actions.refresh();
  assert.equal(garageCars.access['crimson-gt'], 'locked');
  assert.notEqual(garageCars.trials['crimson-gt'], undefined, 'the car shows "Test drive ended", not a second start button');
  panel.open = false;
  panel.dispatchEvent(new Event('close'));
});

test('the car-actions module names no single trial car: every trial car flows through CAR_TRIALS', () => {
  const source = readFileSync(new URL('../src/garage-car-actions.ts', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /'crimson-gt'|'riftfin-t2'/);
});

test('points car updates refresh purchases and restore only a previously selected car on profile changes', async () => {
  const { watchCarInventory } = await import('../src/garage-car-actions.ts');
  const { syncCarInventory, reloadCar, CAR_KEY, SOLAR_VORTEX_PRICE } = await import('../src/car-catalog.ts');
  const { createWave3BrowserExperience } = await import('../src/wave3-browser-experience.ts');
  const { createWave3LocalDemo } = await import('../src/wave3-local-demo.ts');
  const { createWave3DemoStorage } = await import('../src/wave3-demo-storage.ts');
  const { actions } = setup(99);
  const id = 'solar-vortex-gt';
  store.clear();
  store.set(CAR_KEY, JSON.stringify(id));
  const cache = createWave3DemoStorage({ storage: localStorage });
  const original = createWave3LocalDemo().getCheckpoint();
  cache.saveCheckpoint({ ...original, snapshot: { ...original.snapshot, demoPoints: SOLAR_VORTEX_PRICE } }, 'guest');
  const port = createWave3BrowserExperience({ cache, locks: { request: (_, run) => run() } });
  port.subscribe(syncCarInventory);
  actions.refresh();
  let restores = 0;
  assert.equal(typeof watchCarInventory, 'function');
  const dispose = watchCarInventory(port, actions.refresh, () => { restores++; reloadCar(); actions.refresh(); });
  const receipt = await port.redeemPreview(id, { scope: port.getOperationScope(), cost: SOLAR_VORTEX_PRICE,
    catalogVersion: original.snapshot.catalogVersion, currency: 'points', expiresAt: Date.now() + 30000 });
  assert.equal(receipt.status, 'completed');
  assert.equal(garageCars.access[id], 'owned');
  assert.equal(restores, 0, 'receiving a purchase must never select a car');
  actions.equip(id);
  port.setAccount('second-profile');
  assert.equal(garageCars.access[id], 'locked');
  assert.equal(restores, 1);
  port.setAccount(null);
  assert.equal(garageCars.access[id], 'owned');
  assert.equal(restores, 2);
  assert.equal(equippedCar(), id);
  await port.resetDemo();
  assert.equal(equippedCar(), 'roadster');
  dispose();
});
