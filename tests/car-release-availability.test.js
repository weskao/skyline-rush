import test from 'node:test';
import assert from 'node:assert/strict';
import { carAccess, equipCar, loadCar, savedCar, setGaragePreviewCar, garagePreviewModel, syncCarInventory } from '../src/car-catalog.ts';
import { createWave3LocalDemo } from '../src/wave3-local-demo.ts';
import { createAcquisitionQueue } from '../src/acquisition-reveal.ts';
import { revealLoadout } from '../src/acquisition-stage-loadout.ts';

const solar = 'solar-vortex-gt';
test('release-off car cannot be driven or previewed even with old ownership; saved data is retained', () => {
  const data = new Map([['skyline-rush-car', JSON.stringify(solar)], ['skyline-rush-car-paints', '{"solar-vortex-gt":"cobalt"}']]);
  const before = [...data];
  const storage = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
  syncCarInventory({ demoInventory: [solar] });
  assert.equal(carAccess(solar, 999), 'locked');
  assert.equal(loadCar(storage, 999), 'roadster');
  assert.equal(savedCar(storage), solar);
  assert.equal(equipCar(solar, storage, 999), false);
  setGaragePreviewCar(solar);
  assert.equal(garagePreviewModel(), undefined);
  assert.deepEqual([...data], before);
  syncCarInventory({ demoInventory: [] });
});
test('old Solar inventory restores without data loss, but cannot produce a new purchase', () => {
  const demo = createWave3LocalDemo();
  const start = demo.getCheckpoint();
  assert.ok(demo.restoreCheckpoint({ ...start, snapshot: { ...start.snapshot, demoPoints: 2000, demoInventory: [solar] } }));
  assert.deepEqual(demo.getCheckpoint().snapshot.demoInventory, [solar]);
  assert.equal(demo.redeemPreview(solar, { scope: demo.getOperationScope(), expiresAt: Date.now() + 10000,
    catalogVersion: demo.getSnapshot().catalogVersion, currency: 'points', cost: 1400 }).status, 'invalid');
  assert.deepEqual(demo.getSnapshot().demoInventory, [solar]);
  assert.equal(demo.getSnapshot().demoPoints, 2000);
});
test('hidden car cannot reappear through an acquisition or its 3D stage', () => {
  const queue = createAcquisitionQueue();
  const item = { id: solar, kind: 'car', status: 'unlocked', name: { en: 'Solar', 'zh-TW': '日渦' } };
  assert.equal(queue.present({ id: 'old-solar', items: [item] }), false);
  assert.equal(queue.current(), null);
  assert.equal(revealLoadout(item, () => 'roadster'), undefined);
});
test('Solar Sprint paint is unavailable even with an old saved paint choice', async () => {
  const { ownedPaints } = await import('../src/appearance.ts');
  const { loadCarPaint } = await import('../src/car-catalog.ts');
  const storage = { getItem: key => key === 'skyline-rush-paint' ? '"eclipse-yellow"' : null };
  assert.equal(ownedPaints(999).includes('eclipse-yellow'), false);
  assert.equal(loadCarPaint('roadster', ['pearl', 'eclipse-yellow'], storage), 'pearl');
  const queue = createAcquisitionQueue();
  assert.equal(queue.present({ id: 'old-paint', items: [{ id: 'eclipse-yellow', kind: 'paint', status: 'unlocked', name: { en: 'Solar Sprint', 'zh-TW': '曜黑競速黃' } }] }), false);
});
test('default release catalogs omit Solar identity and its branded paint, preserving full metadata', async () => {
  const { AVAILABLE_CARS, CARS, isCarAvailable, isCar } = await import('../src/car-catalog.ts');
  const { AVAILABLE_PAINTS, PAINTS } = await import('../src/appearance.ts');
  assert.equal(isCarAvailable(solar), false);
  assert.equal(isCar(solar), true);
  assert.ok(CARS[solar]);
  assert.equal(Object.hasOwn(AVAILABLE_CARS, solar), false);
  assert.ok(PAINTS['eclipse-yellow']);
  assert.equal(Object.hasOwn(AVAILABLE_PAINTS, 'eclipse-yellow'), false);
});
test('Vite enables Solar only with an explicit true build environment value', async () => {
  const { createViteConfig } = await import('../vite.config.js');
  const previous = process.env.VITE_SOLAR_VORTEX_GT;
  try {
    for (const value of ['false', '1', '', 'true']) {
      process.env.VITE_SOLAR_VORTEX_GT = value;
      assert.equal(createViteConfig('production').define.__SOLAR_VORTEX_GT_ENABLED__, String(value === 'true'));
    }
  } finally {
    if (previous === undefined) delete process.env.VITE_SOLAR_VORTEX_GT;
    else process.env.VITE_SOLAR_VORTEX_GT = previous;
  }
});

test('filtering a hidden acquisition preserves the other rewards in its batch', () => {
  const queue = createAcquisitionQueue();
  const item = id => ({ id, kind: 'car', status: 'unlocked', name: { en: id, 'zh-TW': id } });
  assert.equal(queue.present({ id: 'mixed', items: [item(solar), item('crimson-gt')] }), true);
  assert.deepEqual(queue.current().items.map(item => item.id), ['crimson-gt']);
});
