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
