import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const store = new Map();
globalThis.localStorage = {
  getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, String(value)), removeItem: key => store.delete(key),
};
const { setupGarageCarActions } = await import('../src/garage-car-actions.ts');
const { garageCars } = await import('../src/garage-view-state.ts');
const { CARS, CAR_TRIALS, equippedCar } = await import('../src/car-catalog.ts');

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
  store.set(CAR_TRIALS['crimson-gt'].key, String(Date.now() - 1000));
  const { actions, panel } = setup(20);
  actions.refresh();
  assert.deepEqual(Object.keys(garageCars.access), Object.keys(CARS));
  assert.deepEqual({ ...garageCars.access }, { roadster: 'owned', 'crimson-gt': 'owned', 'riftfin-t2': 'locked' });
  assert.equal(garageCars.trials['riftfin-t2'], undefined);
  store.set(CAR_TRIALS['riftfin-t2'].key, String(Date.now() - 1000));
  actions.refresh();
  assert.equal(garageCars.access['riftfin-t2'], 'trial');
  panel.open = false;
  actions.refresh();
});

test('each trial button starts its own car\'s trial and selects that car', () => {
  store.clear();
  const { panel, calls } = setup(0);
  panel.dispatchEvent(new FakeClick({ 'data-car-trial': 'riftfin-t2' }));
  assert.ok(store.has(CAR_TRIALS['riftfin-t2'].key), 'Riftfin trial saved');
  assert.ok(!store.has(CAR_TRIALS['crimson-gt'].key), 'the GT trial is untouched');
  assert.equal(equippedCar(), 'riftfin-t2');
  assert.equal(garageCars.access['riftfin-t2'], 'trial');
  assert.equal(garageCars.access['crimson-gt'], 'locked');
  assert.equal(calls.syncs, 1);
  panel.dispatchEvent(new FakeClick({ 'data-car-trial': 'crimson-gt' }));
  assert.equal(equippedCar(), 'crimson-gt');
  assert.equal(garageCars.access['crimson-gt'], 'trial');
  panel.open = false;
  panel.dispatchEvent(new Event('close'));
});
