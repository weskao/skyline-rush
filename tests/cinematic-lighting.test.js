import assert from 'node:assert/strict';
import test from 'node:test';
import { BoxGeometry, Mesh, MeshStandardMaterial, Object3D } from 'three';
import { createIgnitionPractical } from '../src/cinematic-lighting.ts';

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
