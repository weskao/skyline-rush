import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Raycaster, Vector3 } from 'three';
import { fitToRoadsterSize } from '../src/car-display-size.ts';
import { installHeadlights, setNightRunningLights } from '../src/car-running-lights.ts';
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
      fitToRoadsterSize(scene);
      installHeadlights(car);
      const rig = bindGarageRig(car, scene);
      car.userData.fitBeams(scene);
      const beams = car.getObjectsByProperty('isSpotLight', true);
      assert.equal(beams.length, 2);
      for (const { position: p } of beams) {
        assert.ok(Math.abs(p.x) > .5 && Math.abs(p.x) < 1.2 && p.y > .3 && p.y < .9 && p.z < -2 && p.z > -3.2, p.toArray());
      }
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
      setNightRunningLights(car, true);
      assert.ok(beams.every(b => b.intensity > 0 && b.layers.isEnabled(0)));
      rig.update();
      const night = output();
      assert.ok(night[0] > day[0] && night[0] >= 1.5, `front: ${day[0]} → ${night[0]}`);
      assert.ok(night[1] > day[1] && night[1] >= .5, `rear: ${day[1]} → ${night[1]}`);
      setNightRunningLights(car, false);
      assert.ok(beams.every(b => b.intensity === 0));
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

// Photo 05 (docs/designs/roadster2-reference/05-front-nose-light-blade.jpeg): a triangular lamp in each upper nose
// corner, above the full-width blade. The two close-ups define its shut line and the recessed optics.
for (const path of [MODEL_MANIFEST.roadster2.url, ...MODEL_MANIFEST.roadster2.lods.map(lod => lod.url)]) {
  test(`${path}: the left and right corner headlamps light up at night on the shell`, async () => {
    const { scene } = await parseGlb(readFileSync(new URL(`../public/${path}`, import.meta.url)));
    scene.userData.garageModel = 'roadster2';
    const car = makeCar(CAR_STYLES.roadster);
    const seam = scene.getObjectByName('r2_seam'), optics = scene.getObjectByName('r2_optics');
    const lens = scene.getObjectByName('r2_led'), cover = scene.getObjectByName('r2_cover');
    assert.ok(seam && optics && lens && cover, 'both LODs must ship the Blender-built corner lamps');
    const v = seam.geometry.getAttribute('position');
    for (const side of [-1, 1]) {
      // Fitted corners (404,286), (1204,193), (763,803), aligned to the running blade.
      for (const [x, y] of [[.710, .743], [.888, .763], [.790, .629]]) {
        assert.ok(Array.from({ length: v.count }, (_, i) => i).some(i =>
          Math.hypot(v.getX(i) - side * x, v.getY(i) - y) < .002), 'triangle follows the close-up');
      }
    }
    const rig = bindGarageRig(car, scene);
    assert.ok(seam.visible && cover.visible && !optics.visible, 'painted cover by day');
    assert.ok(optics.material.clearcoat > .5 && optics.material.roughness < .25);
    car.userData.body.material.color.set('#982456');
    assert.equal(scene.getObjectByName('front running lens'), undefined, 'no projected duplicate');
    rig.update();
    assert.equal(lens.visible, false, 'daytime look unchanged');
    assert.ok(cover.material.color.equals(car.userData.body.material.color));
    scene.updateMatrixWorld(true);
    function checkBrow(expected) {
      const visible = [];
      scene.traverseVisible(o => { if (o.isMesh) visible.push(o); });
      for (const side of [-1, 1]) {
        const depths = [.739, .79, .845].map(x => {
          const origin = new Vector3(side * x, .731 + (x - .735) * .027, -4);
          const [hit] = new Raycaster(origin, new Vector3(0, 0, 1)).intersectObjects(visible, false);
          assert.equal(hit.object.name, expected.name);
          return hit.distance;
        });
        assert.ok(Math.max(...depths) - Math.min(...depths) < .015, 'no V-shaped crease over the brow');
      }
    }
    checkBrow(cover);
    car.userData.nightRunningLights = true;
    rig.update();
    assert.ok(!cover.visible && lens.visible && lens.material.emissiveIntensity >= 1.5);
    checkBrow(lens);
    assert.ok(optics.visible && optics.geometry.getAttribute('color'), 'faceted reflector under LED');
    const visible = [];
    scene.traverseVisible(o => { if (o.isMesh) visible.push(o); });
    for (const side of [-1, 1]) {
      for (const [x, y] of [[.751, .743], [.848, .743], [.765, .71], [.834, .71], [.791, .69], [.78, .65]]) {
        const ray = new Raycaster(new Vector3(side * x, y, -4), new Vector3(0, 0, 1));
        const [hit] = ray.intersectObjects(visible, false);
        const m = hit?.object.material;
        assert.equal(hit?.object, optics, `clear lamp face at ${side * x}, ${y}`);
        assert.ok(m.emissive.g * m.emissiveIntensity >= .55, `visible emission at ${side * x}, ${y}`);
      }
    }
    assert.ok(scene.getObjectByName('headlamp').material.emissiveIntensity >= 1.5, 'the blade stays lit too');
    const p = lens.geometry.getAttribute('position'), sides = { left: 0, right: 0 };
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i);
      assert.ok(Math.abs(x) > .7 && Math.abs(x) < 1.1 && y > .64 && y < .86, `corner lamp vertex ${x}, ${y}`);
      sides[x < 0 ? 'left' : 'right']++;
    }
    assert.ok(sides.left > 0 && sides.left === sides.right, JSON.stringify(sides));
    const n = lens.geometry.getAttribute('normal');
    for (let i = 0; i < n.count; i++) assert.ok(Math.abs(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) - 1) < 1e-3, 'unit normals');
    car.userData.nightRunningLights = false;
    rig.update();
    assert.equal(lens.visible, false);
    assert.ok(seam.visible && cover.visible && !optics.visible);
    rig.dispose();
  });
}

test('the procedural Roadster shows both triangular corner headlamps at night only', () => {
  const car = makeCar(CAR_STYLES.roadster);
  const lamps = [];
  car.traverse(o => { if (o.name === 'Roadster triangular headlamp') lamps.push(o); });
  assert.equal(lamps.length, 2);
  const shown = () => lamps.map(lamp => { let o = lamp; while (o && o.visible) o = o.parent; return !o; });
  assert.deepEqual(shown(), [false, false]);
  car.userData.headlamps(true);
  assert.deepEqual(shown(), [true, true]);
  car.userData.headlamps(false);
  assert.deepEqual(shown(), [false, false]);
});

test('white low beams illuminate the road and a bumper, follow the car and stay compiled by day', () => {
  const car = makeCar(CAR_STYLES.roadster);
  installHeadlights(car);
  const beams = car.getObjectsByProperty('isSpotLight', true);
  assert.equal(beams.length, 2);
  assert.ok(beams.every(b => b.intensity === 0));
  setNightRunningLights(car, true);
  car.position.set(12, 2, 9);
  car.rotation.set(.12, 1.2, -.18);
  car.updateMatrixWorld(true);
  for (const beam of beams) {
    assert.equal(beam.color.getHex(), 0xffffff);
    assert.ok(beam.intensity > 0 && beam.distance > 15 && beam.decay === 2);
    const at = beam.getWorldPosition(new Vector3());
    const axis = beam.target.getWorldPosition(new Vector3()).sub(at);
    const angle = (x, y, z) => axis.angleTo(car.localToWorld(new Vector3(x, y, z)).sub(at));
    assert.ok(angle(0, 0, -9) < beam.angle && angle(0, .8, -9) < beam.angle);
    assert.ok(angle(6, .8, -9) > beam.angle && angle(0, 0, 3) > beam.angle);
  }
  setNightRunningLights(car, false);
  assert.ok(beams.every(b => b.visible && b.intensity === 0));
});
