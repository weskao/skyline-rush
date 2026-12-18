import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CARS } from '../src/car-catalog.ts';
import { CAR_STYLES, makeCar } from '../src/car-model.js';
import { bindGarageRig } from '../src/garage-model-rig.ts';
import { MODEL_MANIFEST } from '../src/model-manifest.ts';
import { parseGlb } from '../scripts/assets/check-glb.mjs';

for (const { model } of Object.values(CARS)) {
  const entry = MODEL_MANIFEST[model];
  for (const path of [entry.url, ...entry.lods.map(lod => lod.url)]) {
    test(`${path}: the dressed car has lit front and rear lenses at night`, async () => {
      const { scene } = await parseGlb(readFileSync(new URL(`../public/${path}`, import.meta.url)));
      scene.userData.garageModel = model;
      const car = makeCar(CAR_STYLES.roadster);
      const rig = bindGarageRig(car, scene);
      const output = () => {
        let front = 0, rear = 0;
        scene.traverseVisible(o => {
          if (!o.isMesh) return;
          for (const m of [o.material].flat()) {
            if (m.name.endsWith('_lamp') || m.name === 'front running lens') front = Math.max(front, m.emissiveIntensity);
            if (m.name.endsWith('_light') || m.name === 'rear running lens' || m.name === 'solar_paint') rear = Math.max(rear, m.emissiveIntensity);
          }
        });
        return [front, rear];
      };
      rig.update();
      const day = output();
      car.userData.nightRunningLights = true;
      rig.update();
      const night = output();
      assert.ok(night[0] > day[0] && night[0] >= 1.5, `front: ${day[0]} → ${night[0]}`);
      assert.ok(night[1] > day[1] && night[1] >= .5, `rear: ${day[1]} → ${night[1]}`);
      car.userData.nightRunningLights = false;
      rig.update();
      assert.deepEqual(output(), day);
      rig.dispose();
    });
  }
}

test('night, low visibility and marked Alpine bores switch lights without changing the daylight scene', async () => {
  const { nightRunningLights } = await import('../src/car-running-lights.ts');
  assert.equal(nightRunningLights('tokyo', 'track', [], 0), true);
  assert.equal(nightRunningLights('tokyo', 'day', [], 0), false);
  assert.equal(nightRunningLights('canyon', 'night', [], 0), true);
  assert.equal(nightRunningLights('canyon', 'track', [], 0), false);
  const sections = [{ type: 'boost-tunnel', from: 10, to: 60 }];
  assert.deepEqual([9, 10, 59, 60].map(d => nightRunningLights('alpine', 'track', sections, d)), [false, true, true, false]);
});

test('a procedural Roadster lights both ends independently of the shared source materials', () => {
  const left = makeCar(CAR_STYLES.roadster), right = makeCar(CAR_STYLES.roadster);
  const front = car => car.getObjectByName('Roadster front light blade').material.emissiveIntensity;
  const initial = front(right);
  left.userData.headlamps(true);
  assert.ok(front(left) > initial);
  assert.equal(front(right), initial);
  const rear = left.userData.rearLight;
  const race = { phase: 'countdown', countdown: 3, player: {} };
  rear.reset();
  rear.update(race, 0, false, true);
  const core = rear.group.getObjectByName('Rear LED core');
  assert.equal(core.parent.scale.x, 1);
  assert.ok(rear.group.getObjectByName('Rear LED glow').material.uniforms.power.value > 1);
  left.userData.headlamps(false);
  assert.equal(front(left), initial);
});
