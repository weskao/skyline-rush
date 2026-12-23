import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { BoxGeometry, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, Object3D } from 'three';
import { parseGlb } from '../scripts/assets/check-glb.mjs';
import { CAR_STYLES, makeCar } from '../src/car-model.js';
import { CARS } from '../src/car-catalog.ts';
import { createIgnitionPractical } from '../src/cinematic-lighting.ts';
import { bindGarageRig } from '../src/garage-model-rig.ts';
import { MODEL_MANIFEST } from '../src/model-manifest.ts';

test('the ignition uses only the existing headlamp material and restores it after rendering', () => {
  const hero = new Object3D(), geometry = new BoxGeometry();
  const headlamp = new MeshStandardMaterial({ emissive: 0xffffff, emissiveIntensity: 1 });
  const paint = new MeshStandardMaterial({ emissiveIntensity: .4 });
  const blade = new Mesh(geometry, headlamp);
  const duplicateLens = new Mesh(geometry, headlamp);
  const panel = new Mesh(geometry, paint);
  blade.name = 'headlamp';
  duplicateLens.name = 'Roadster triangular headlamp';
  hero.add(blade, duplicateLens, panel);
  const ignition = createIgnitionPractical(hero);
  const read = () => [headlamp.emissiveIntensity, paint.emissiveIntensity];
  assert.deepEqual(ignition.draw('01-awakening', 0, read), [.05, .4]);
  assert.deepEqual(ignition.draw('01-awakening', 1, read), [2.4, .4]);
  assert.deepEqual(read(), [1, .4]);
  assert.deepEqual(ignition.draw('03-vehicle-reveal', .5, read), [1, .4]);
  assert.throws(() => ignition.draw('01-awakening', .7, () => { throw new Error('lost'); }), /lost/);
  assert.deepEqual(read(), [1, .4]);
});

test('the procedural Roadster light blade also ignites without changing unrelated trim', () => {
  const hero = new Object3D(), geometry = new BoxGeometry();
  const blade = new Mesh(geometry, new MeshStandardMaterial({ emissive: '#e8e9e8', emissiveIntensity: .62 }));
  const trim = new Mesh(geometry, new MeshStandardMaterial({ emissiveIntensity: .63 }));
  blade.name = 'Roadster front light blade';
  trim.name = 'Roadster front light slit lower lip';
  hero.add(blade, trim);
  const ignition = createIgnitionPractical(hero);
  const during = ignition.draw('01-awakening', 1, () => [
    blade.material.emissiveIntensity, trim.material.emissiveIntensity, blade.position.z, trim.position.z,
  ]);
  assert.ok(during[0] > 1);
  assert.equal(during[1], .63);
  assert.ok(during[2] < -.01, 'the edge remains readable instead of clipping into the fascia at the macro lens');
  assert.equal(during[3], 0);
  assert.equal(blade.material.emissiveIntensity, .62);
  assert.equal(blade.position.z, 0);
});

test('the ignition reads cool cyan against the body and restores the shared lens tint after the draw', () => {
  const car = new Object3D();
  const material = new MeshStandardMaterial({ emissive: '#e8e9e8', emissiveIntensity: .62 });
  const lens = new Mesh(new BoxGeometry(), material);
  lens.name = 'Roadster front light blade';
  car.add(lens);
  const tint = material.emissive.clone();
  const light = createIgnitionPractical(car);
  light.draw('01-awakening', .75, () => {
    assert.ok(material.emissive.b > material.emissive.r * 1.25);
  });
  assert.ok(material.emissive.equals(tint));
  assert.throws(() => light.draw('01-awakening', 1, () => { throw new Error('rendering stopped'); }), /rendering stopped/);
  assert.ok(material.emissive.equals(tint));
});

test('the ignition follows the drawn lamp when the authored model replaces its fallback', () => {
  const actor = new Object3D();
  const fallback = new Mesh(new BoxGeometry(), new MeshStandardMaterial({ emissiveIntensity: .4 }));
  fallback.name = 'Roadster front light blade';
  actor.add(fallback);
  const light = createIgnitionPractical(actor);
  assert.equal(light.draw('01-awakening', 1, () => fallback.material.emissiveIntensity), .96);

  fallback.layers.set(31);
  const authored = new Object3D();
  authored.userData.garageModel = 'roadster2';
  const lamp = new Mesh(new BoxGeometry(), new MeshStandardMaterial({ emissiveIntensity: 1 }));
  lamp.name = 'headlamp';
  authored.add(lamp);
  actor.add(authored);
  assert.deepEqual(light.draw('01-awakening', 1, () => [lamp.material.emissiveIntensity, fallback.material.emissiveIntensity]), [2.4, .4]);
  assert.equal(lamp.material.emissiveIntensity, 1);
});

test('the finish film protects white road markings from bloom without carrying that grade into play', async () => {
  const { configureBloom } = await import('../src/upcoming-lighting.ts');
  const bloom = { enabled: true, strength: 0, threshold: 0 };
  configureBloom(bloom, 'medium', .42, 1.1, true);
  assert.equal(bloom.enabled, true);
  assert.ok(bloom.strength < .13);
  assert.ok(bloom.threshold > 1.5);
  configureBloom(bloom, 'medium', .42, 1.1);
  assert.deepEqual(bloom, { enabled: true, strength: .42, threshold: 1.1 });
  configureBloom(bloom, 'low', .42, 1.1, true);
  assert.equal(bloom.enabled, false);
});

test('the opening grade brightens only the actual ignition lens, then restores normal studio bloom', async () => {
  const { configureStudioBloom } = await import('../src/upcoming-lighting.ts');
  const pass = { enabled: false, strength: 0, threshold: 0 };
  const car = new Object3D(), lamp = new Mesh(new BoxGeometry(), new MeshStandardMaterial());
  lamp.name = 'headlamp';
  car.add(lamp);
  const ignition = createIgnitionPractical(car);
  const intensity = () => lamp.material.emissiveIntensity;
  assert.ok(configureStudioBloom(pass, 'medium', true));
  assert.deepEqual(pass, { enabled: true, strength: .25, threshold: 1.55 });
  assert.equal(ignition.draw('01-awakening', 1, intensity, true), 4.3);
  assert.equal(intensity(), 1);
  assert.ok(!configureStudioBloom(pass, 'medium', false));
  assert.deepEqual(pass, { enabled: true, strength: .01, threshold: 1.1 });
  assert.ok(!configureStudioBloom(pass, 'low', true));
  assert.equal(pass.enabled, false);
  assert.equal(ignition.draw('01-awakening', 1, intensity), 2.4);
  assert.equal(intensity(), 1);
});

test('the flight softens specular hotspots on coated live materials only, easing them back before the aerial', async () => {
  const { createFlightHighlightControl } = await import('../src/cinematic-lighting.ts');
  const car = new Object3D(), geo = new BoxGeometry();
  const paint = new MeshPhysicalMaterial({ roughness: .245, clearcoat: .9, clearcoatRoughness: .245, metalness: .2, color: '#d9d4c4' });
  const glass = new MeshPhysicalMaterial({ roughness: .2, clearcoat: .6, clearcoatRoughness: .2, metalness: .05 });
  const wheel = new MeshStandardMaterial({ roughness: .29, envMapIntensity: .3 });
  car.add(new Mesh(geo, [paint, glass]), new Mesh(geo, paint), new Mesh(geo, wheel));
  const { draw } = createFlightHighlightControl(car), color = paint.color.clone();
  const read = () => [paint.roughness, paint.clearcoatRoughness, glass.roughness, wheel.roughness];
  assert.deepEqual(draw(0, read), [.245, .245, .2, .29]);
  assert.deepEqual(draw(.52, read), [.54, .60, .54, .29]);
  const towardAerial = draw(.89, read);
  assert.ok(towardAerial[0] > .245 && towardAerial[0] < .54);
  assert.deepEqual(draw(1, read), [.245, .245, .2, .29]);
  assert.throws(() => draw(.5, () => { throw Error('interrupted frame'); }), /interrupted/);
  assert.deepEqual(read(), [.245, .245, .2, .29]);
  assert.ok(paint.color.equals(color));
  assert.equal(paint.metalness, .2);
  assert.equal(paint.clearcoat, .9);
  assert.equal(wheel.envMapIntensity, .3);
});

test('the opening ramps up the Cyan Widebody front lamps without affecting its rear brake lights', () => {
  const car = new Object3D();
  const shape = new BoxGeometry();
  const lampMaterial = new MeshStandardMaterial({ emissive: '#99ddff', emissiveIntensity: 2 });
  const brakeMaterial = new MeshStandardMaterial({ emissive: '#ff1520', emissiveIntensity: 2.55 });
  const front = new Mesh(shape, lampMaterial);
  const brake = new Mesh(shape, brakeMaterial);
  // The High and Low shipping GLBs batch both front lamps under this node.
  front.name = 'static_cyan_gt_lamp';
  brake.name = 'brake_bar';
  car.add(front, brake);
  const tint = lampMaterial.emissive.clone();
  const practical = createIgnitionPractical(car);
  const sample = () => [lampMaterial.emissiveIntensity, brakeMaterial.emissiveIntensity];
  assert.deepEqual(practical.draw('01-awakening', 0, sample, true), [.1, 2.55]);
  assert.deepEqual(practical.draw('01-awakening', .6, sample, true), [8.6, 2.55]);
  assert.deepEqual(practical.draw('02-wheel-detail', 0, sample, true), [2, 2.55]);
  assert.ok(lampMaterial.emissive.equals(tint), 'the original lamp tint returns between film frames');
});

test('the Riftfin shot temporarily sweeps the existing key light without assigning emissive trim', async () => {
  const { createIgnitionContour } = await import('../src/cinematic-lighting.ts');
  const { DirectionalLight } = await import('three');
  const car = new Object3D(), model = new Object3D();
  model.userData.garageModel = 'riftfin-t2';
  car.add(model);
  const light = new DirectionalLight('#b9eaff', 2.4);
  light.position.set(-6, 12, -5);
  const before = light.position.clone();
  const accent = createIgnitionContour(car, light);
  for (const end of [0, 1]) assert.equal(accent(end), undefined);
  const restore = accent(.55);
  assert.ok(restore);
  assert.ok(!light.position.equals(before));
  assert.ok(light.intensity > 2.4);
  restore();
  assert.ok(light.position.equals(before));
  assert.equal(light.intensity, 2.4);
  const settle = accent(.5);
  assert.ok(Math.abs(light.intensity - 3.95) < 1e-9, 'the sweep peaks at mid-shot');
  settle();
  assert.equal(light.intensity, 2.4);
  model.userData.garageModel = 'cyan-widebody-gt';
  assert.equal(accent(.55), undefined);
  assert.ok(light.position.equals(before));
});

for (const { model } of Object.values(CARS)) {
  test(`the opening ignition lights ${model} by its own lens or by the contour sweep`, async () => {
    const { createIgnitionContour } = await import('../src/cinematic-lighting.ts');
    const { DirectionalLight } = await import('three');
    const { scene: instance } = await parseGlb(readFileSync(new URL(`../public/${MODEL_MANIFEST[model].url}`, import.meta.url)));
    const car = makeCar(CAR_STYLES.roadster);
    instance.userData.garageModel = model;
    car.add(instance);
    bindGarageRig(car, instance);
    const glow = () => {
      let power = 0;
      instance.traverseVisible(node => {
        for (const { emissive, emissiveIntensity } of node.isMesh ? [node.material].flat() : [])
          power += emissive ? emissiveIntensity * (emissive.r + emissive.g + emissive.b) : 0;
      });
      return power;
    };
    const lens = createIgnitionPractical(car).draw('01-awakening', 1, glow) > glow();
    const contour = !!createIgnitionContour(car, new DirectionalLight('#b9eaff', 2.4))(.55);
    assert.ok(lens !== contour, `${model}: lens ${lens}, contour ${contour}; the shot needs exactly one`);
  });
}
