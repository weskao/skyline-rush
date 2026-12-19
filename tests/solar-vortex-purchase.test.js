import './helpers/enable-solar.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { carAccess, earnedCars, equipCar, equippedCar, hasTrial, loadCar, reloadCar, syncCarInventory, validateEquippedCar } from '../src/car-catalog.ts';
import { createWave3BrowserExperience, wave3DemoExperience as port } from '../src/wave3-browser-experience.ts';
import { createWave3LocalDemo } from '../src/wave3-local-demo.ts';
import { encodeWave3DemoCheckpoint, readWave3DemoCheckpoint } from '../src/wave3-demo-storage.ts';

const car = 'solar-vortex-gt';
const quote = demo => ({ scope: demo.getOperationScope(), expiresAt: Date.now() + 30_000,
  catalogVersion: demo.getSnapshot().catalogVersion, currency: 'points', cost: 1400 });

test('Solar requires a current points quote, debits once and survives checkpoint restore independently of VFX', () => {
  const demo = createWave3LocalDemo();
  const offer = quote(demo);
  assert.equal(demo.redeemPreview(car, offer).status, 'insufficient-demo-points');
  const start = demo.getCheckpoint();
  assert.ok(demo.restoreCheckpoint({ ...start, snapshot: { ...start.snapshot, demoPoints: 1425 } }));
  assert.equal(demo.redeemPreview('thruster-ion').status, 'completed');
  assert.equal(demo.equipPreview('thruster-ion').status, 'completed');
  assert.equal(demo.redeemPreview(car).status, 'invalid');
  assert.equal(demo.redeemPreview(car, { ...offer, cost: 1399 }).status, 'expired');
  assert.equal(demo.redeemPreview(car, { ...offer, currency: 'coins' }).status, 'expired');
  const receipt = demo.redeemPreview(car, offer);
  assert.equal(receipt.status, 'completed');
  assert.equal(receipt.deltaDemoPoints, -1400);
  assert.equal(receipt.snapshot.demoPoints, 0);
  assert.deepEqual(receipt.snapshot.demoEconomy, start.snapshot.demoEconomy);
  assert.equal(demo.equipPreview(car).status, 'invalid');
  const raw = encodeWave3DemoCheckpoint(demo.getCheckpoint(), Date.now());
  const next = createWave3LocalDemo();
  assert.ok(next.restoreCheckpoint(readWave3DemoCheckpoint(raw, 'guest', Date.now()).checkpoint));
  assert.equal(next.redeemPreview(car, quote(next)).status, 'duplicate');
  assert.equal(next.getSnapshot().equippedPreview, 'thruster-ion');
  assert.deepEqual(next.getSnapshot().demoInventory, ['thruster-ion', car]);
});

test('stars, trial and saved selection cannot grant Solar, and only the purchasing profile can drive it', async () => {
  const data = new Map([['skyline-rush-car', JSON.stringify(car)]]);
  const storage = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
  assert.equal(hasTrial(car), false);
  assert.equal(earnedCars(999).includes(car), false);
  assert.equal(carAccess(car, 999, Date.now()), 'locked');
  assert.equal(reloadCar(storage, 999), 'roadster');
  assert.equal(equipCar(car, storage, 999), false);
  for (let i = 0; i < 69; i++) await port.settleCompletion({
    schemaVersion: 1, completionId: 'solar-' + i, trackId: 'coast', mode: 'classic', occurredAt: Date.now(), eligible: true,
  });
  assert.equal((await port.redeemPreview(car, quote(port))).status, 'completed');
  assert.equal(equippedCar(), 'roadster', 'purchase alone never switches the race car');
  assert.equal(equipCar(car, storage, 0), true);
  assert.equal(loadCar(storage, 0), car);
  port.setAccount('second');
  assert.equal(validateEquippedCar(999, storage), 'roadster');
  assert.equal(loadCar(storage, 999), 'roadster');
  port.setAccount(null);
  assert.equal(reloadCar(storage, 0), car);
  await port.resetDemo();
  assert.equal(validateEquippedCar(999, storage), 'roadster');
});

test('signed-in Solar access waits for the transaction and follows the account on another device', async () => {
  const funded = createWave3LocalDemo();
  funded.setAccount('owner');
  const checkpoint = funded.getCheckpoint();
  const documents = new Map([['owner', encodeWave3DemoCheckpoint(
    { ...checkpoint, snapshot: { ...checkpoint.snapshot, demoPoints: 1400 } }, Date.now())]]);
  let offline = true;
  const device = () => createWave3BrowserExperience({ firestore: async (uid, update) => {
    const { write, result } = update(documents.get(uid) ?? null);
    if (write && offline) throw new Error('write denied');
    if (write) documents.set(uid, write);
    return result;
  } });
  const first = device();
  const unsubscribe = first.subscribe(syncCarInventory);
  first.setAccount('owner');
  await first.ready();
  assert.equal((await first.redeemPreview(car, quote(first))).status, 'unavailable');
  assert.equal(first.getSnapshot().demoPoints, 1400);
  assert.equal(carAccess(car, 99), 'locked');
  offline = false;
  assert.equal((await first.redeemPreview(car, quote(first))).status, 'completed');
  assert.equal(carAccess(car, 0), 'owned');
  unsubscribe();
  const second = device();
  second.subscribe(syncCarInventory);
  second.setAccount('owner');
  assert.equal(carAccess(car, 99), 'locked');
  await second.ready();
  assert.equal(second.getSnapshot().demoPoints, 0);
  assert.equal(carAccess(car, 0), 'owned');
  second.setAccount('other');
  assert.equal(carAccess(car, 99), 'locked');
  await second.ready();
  assert.equal(carAccess(car, 99), 'locked');
});

test('explicit Solar development opt-in restores catalog, branded paint and preview together', async () => {
  const { AVAILABLE_CARS, isCarAvailable, setGaragePreviewCar, garagePreviewModel, loadCarPaint } = await import('../src/car-catalog.ts');
  const { AVAILABLE_PAINTS, ownedPaints } = await import('../src/appearance.ts');
  assert.equal(isCarAvailable(car), true);
  assert.ok(AVAILABLE_CARS[car]);
  assert.ok(AVAILABLE_PAINTS['eclipse-yellow']);
  assert.ok(ownedPaints(0).includes('eclipse-yellow'));
  setGaragePreviewCar(car);
  assert.equal(garagePreviewModel(), car);
  setGaragePreviewCar(null);
  const storage = { getItem: key => key === 'skyline-rush-paint' ? '"eclipse-yellow"' : null };
  assert.equal(loadCarPaint('roadster', ownedPaints(0), storage), 'eclipse-yellow');
});
