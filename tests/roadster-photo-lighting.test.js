import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { addRoadsterTrim } from '../src/roadster-fidelity.js';
import { makeCar, CAR_STYLES } from '../src/car-model.js';

function trim() {
  const group = new THREE.Group();
  addRoadsterTrim(group, {
    paint: new THREE.MeshStandardMaterial({ color: '#e6e9e7' }),
    white: new THREE.MeshBasicMaterial({ color: '#ffffff' }),
    light: new THREE.MeshBasicMaterial({ color: '#ff1616' }),
  });
  group.updateMatrixWorld(true);
  return group;
}

test('2026 Roadster parked front: one flat hairline in a dark slit, no exposed corner beams', () => {
  const front = trim();
  const bar = front.getObjectByName('Roadster front light blade');
  const width = new THREE.Box3().setFromObject(bar).getSize(new THREE.Vector3()).x;
  const pos = bar.geometry.getAttribute('position');
  const point = i => new THREE.Vector3().fromBufferAttribute(pos, i);
  assert.ok(width > 1.55 && width <= 1.60, 'strip spans the fascia, not the painted cheeks');
  for (let i = 0; i < pos.count; i += 2) {
    const a = point(i), b = point(i + 1);
    assert.ok(a.x === b.x && Math.abs(a.y - b.y) <= .013, 'flat, narrowly defined ribbon, not a round tube');
  }
  const upper = front.getObjectByName('Roadster front light slit upper lip');
  const lower = front.getObjectByName('Roadster front light slit lower lip');
  assert.ok(upper && lower);
  for (const rail of [upper,lower]) {
    const center = Math.floor(rail.geometry.getAttribute('position').count / 4) * 2;
    assert.ok(rail.geometry.getAttribute('position').getZ(center) < pos.getZ(center), 'black lips stand ahead of the light surface');
  }
  const lamps = front.getObjectByName('Roadster concealed headlamp assembly');
  assert.ok(lamps && !lamps.visible, 'corners are closed in the static parked styling');
  assert.equal(lamps.children.filter(node => node.name === 'Roadster triangular headlamp').length, 2);
  const car = makeCar(CAR_STYLES.roadster);
  car.updateMatrixWorld(true);
  const worldVisible = node => node.visible && (!node.parent || worldVisible(node.parent));
  for (const x of [-.785,-.65,-.42,0,.42,.65,.785]) {
    const ray = new THREE.Raycaster(new THREE.Vector3(x,.615+.002*(x/.790)**2,-4),new THREE.Vector3(0,0,1));
    const first = ray.intersectObject(car,true).find(hit=>worldVisible(hit.object));
    assert.equal(first?.object.name,'Roadster front light blade','hood and trim do not clip the visible line');
  }
});

test('2026 Roadster rear: narrower uninterrupted red lens and controlled glow retain brake feedback', () => {
  const roadster = trim();
  const led = roadster.userData.rearLight;
  const lens = led.group.getObjectByName('Rear LED core');
  const glow = led.group.getObjectByName('Rear LED glow');
  const panel = led.group.getObjectByName('Rear LED black panel');
  const shelf = roadster.getObjectByName('Roadster rear shelf');
  const box = object => new THREE.Box3().setFromObject(object);
  assert.ok(lens.geometry.parameters.width >= 2.00);
  assert.ok(lens.geometry.parameters.height >= .008 && lens.geometry.parameters.height <= .012);
  assert.ok(glow.geometry.parameters.height <= .060);
  assert.ok(lens.material.color.r > lens.material.color.g * 12);
  assert.ok(box(lens).min.y > box(shelf).max.y, 'white shelf stays separated from the light');
  assert.ok(box(lens).min.y > box(panel).min.y && box(lens).max.y < box(panel).max.y);
  const race = { phase: 'racing', player: { braking: false, boosting: false, nitroTime: 0, miniBoost: 0, speed: 40 } };
  led.update(race, 1, true);
  const cruise = lens.material.emissiveIntensity;
  race.player.braking = true;
  led.update(race, 0.1, true);
  assert.ok(lens.material.emissiveIntensity > cruise);
});
