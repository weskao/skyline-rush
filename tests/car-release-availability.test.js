import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PAINTS, ownedPaints } from '../src/appearance.ts';
import { CARS, carAccess, garagePreviewModel, loadCar, loadCarPaint, setGaragePreviewCar, syncCarInventory } from '../src/car-catalog.ts';
import { createAcquisitionQueue } from '../src/acquisition-reveal.ts';
import { revealLoadout } from '../src/acquisition-stage-loadout.ts';
import { createWave3LocalDemo } from '../src/wave3-local-demo.ts';

const solar = 'solar-vortex-gt', sprint = 'eclipse-yellow';
test('a default build offers Solar Vortex GT: preview, purchase, then drive', () => {
  assert.ok(CARS[solar]);
  setGaragePreviewCar(solar);
  assert.equal(garagePreviewModel(), solar);
  setGaragePreviewCar(null);
  assert.equal(carAccess(solar, 999), 'locked', 'stars never unlock a points car');

  const demo = createWave3LocalDemo(), start = demo.getCheckpoint();
  assert.ok(demo.restoreCheckpoint({ ...start, snapshot: { ...start.snapshot, demoPoints: 2000 } }));
  assert.equal(demo.redeemPreview(solar, { scope: demo.getOperationScope(), expiresAt: Date.now() + 10_000,
    catalogVersion: demo.getSnapshot().catalogVersion, currency: 'points', cost: CARS[solar].points }).status, 'completed');
  syncCarInventory(demo.getSnapshot());
  assert.equal(carAccess(solar, 0), 'owned');
  syncCarInventory({ demoInventory: [] });
});
test('a save made before the release gets its Solar car and paint back', () => {
  const data = new Map([['skyline-rush-car', JSON.stringify(solar)], ['skyline-rush-car-paints', `{"${solar}":"cobalt"}`],
    ['skyline-rush-paint', JSON.stringify(sprint)]]);
  const storage = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
  syncCarInventory({ demoInventory: [solar] });
  assert.equal(loadCar(storage, 0), solar);
  assert.equal(loadCarPaint(solar, Object.keys(PAINTS), storage), 'cobalt');
  assert.equal(loadCarPaint('roadster', ownedPaints(0), storage), sprint);
  syncCarInventory({ demoInventory: [] });
});
test('Solar Sprint is a starter paint for every car', () => {
  assert.ok(ownedPaints(0).includes(sprint));
});
test('the reveal presents Solar and Solar Sprint beside other rewards', () => {
  const queue = createAcquisitionQueue();
  const item = (id, kind) => ({ id, kind, status: 'unlocked', name: { en: id, 'zh-TW': id } });
  assert.equal(queue.present({ id: 'mixed', items: [item(solar, 'car'), item(sprint, 'paint'), item('crimson-gt', 'car')] }), true);
  assert.deepEqual(queue.current().items.map(({ id }) => id), [solar, sprint, 'crimson-gt']);
  assert.deepEqual(revealLoadout(item(solar, 'car'), () => 'roadster'), { car: solar });
  assert.deepEqual(revealLoadout(item(sprint, 'paint'), () => 'roadster'), { car: 'roadster', paint: sprint });
});
test('no build switch can hide a released car again', () => {
  for (const file of ['vite.config.js', '.env.example', 'src/car-catalog.ts', 'src/appearance.ts', 'src/acquisition-reveal.ts']) {
    let text = '';
    try { text = readFileSync(new URL('../' + file, import.meta.url), 'utf8'); } catch (error) { if (error.code !== 'ENOENT') throw error; }
    assert.doesNotMatch(text, /SOLAR_VORTEX_GT/, file);
  }
});
