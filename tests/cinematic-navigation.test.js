import assert from 'node:assert/strict';
import test from 'node:test';
import { createNavigationMotion } from '../src/cinematic-navigation.ts';

test('only meaningful live menu cuts start a restrained camera move and the newest destination wins', () => {
  const motion = createNavigationMotion();
  assert.equal(motion.sample({ phase: 'ready', garage: false, trackId: 'coast' }, 0, true), null);
  assert.equal(motion.sample({ phase: 'ready', garage: true, trackId: 'coast' }, 20, true)?.name, 'garage');
  assert.equal(motion.sample({ phase: 'ready', garage: true, trackId: 'coast' }, 140, true)?.name, 'garage');
  assert.equal(motion.sample({ phase: 'ready', garage: false, trackId: 'coast' }, 160, true)?.name, 'home');
  assert.equal(motion.sample({ phase: 'ready', garage: false, trackId: 'tokyo' }, 180, true)?.name, 'track');
  assert.equal(motion.sample({ phase: 'ready', garage: false, trackId: 'tokyo' }, 800, true), null);
});

test('GO, off/reduced motion, and hidden presentation cannot leave an old move active', () => {
  const motion = createNavigationMotion();
  motion.sample({ phase: 'finished', garage: false, trackId: 'coast' }, 0, true);
  assert.equal(motion.sample({ phase: 'ready', garage: false, trackId: 'coast' }, 100, true)?.name, 'home');
  assert.equal(motion.sample({ phase: 'ready', garage: false, trackId: 'coast' }, 130, false), null);
  assert.equal(motion.sample({ phase: 'ready', garage: false, trackId: 'coast' }, 140, true), null);
  assert.equal(motion.sample({ phase: 'racing', garage: false, trackId: 'tokyo' }, 200, true), null);
  assert.equal(motion.sample({ phase: 'ready', garage: false, trackId: 'tokyo' }, 300, true), null);
});

test('a vehicle replacement moves only the current Garage rig and restores it after rendering', async () => {
  const { PerspectiveCamera } = await import('three');
  const { drawNavigationMove } = await import('../src/cinematic-navigation.ts');
  const motion = createNavigationMotion();
  const garage = { phase: 'ready', garage: true, trackId: 'coast', vehicle: 'a' };
  motion.sample(garage, 0, true);
  const next = motion.sample({ ...garage, vehicle: 'b' }, 60, true);
  assert.equal(next.name, 'vehicle');
  const camera = new PerspectiveCamera(47, .6);
  camera.position.set(1, 2, 3);
  const base = camera.position.clone();
  assert.throws(() => drawNavigationMove(camera, next, () => {
    assert.notDeepEqual(camera.position.toArray(), base.toArray());
    throw new Error('draw interrupted');
  }), /draw interrupted/);
  assert.deepEqual(camera.position.toArray(), base.toArray());
});

test('inspection and customization select one temporary move, and ordinary catalog tabs do not pan', () => {
  const motion = createNavigationMotion();
  const garage = { phase: 'ready', garage: true, trackId: 'coast', vehicle: 'roadster', garagePage: 'home', garageSection: 'cars' };
  assert.equal(motion.sample(garage, 0, true), null);
  const studio = { ...garage, garagePage: 'studio' };
  assert.equal(motion.sample(studio, 90, true)?.name, 'inspect');
  const paint = { ...studio, garageSection: 'paints' };
  assert.equal(motion.sample(paint, 170, true)?.name, 'paint');
  const effects = { ...studio, garageSection: 'effects' };
  assert.equal(motion.sample(effects, 270, true)?.name, 'effects');
  const missions = { ...studio, garageSection: 'missions' };
  assert.equal(motion.sample(missions, 410, true), null);
  assert.equal(motion.sample(missions, 450, true), null);
  assert.equal(motion.sample(garage, 540, true)?.name, 'garage-catalog');
});

test('the first camera move after Results uses its actual destination, while Replay has no menu move', () => {
  for (const [phase, garage, expected] of [
    ['ready', true, 'garage'],
    ['ready', false, 'home'],
    ['countdown', false, null],
  ]) {
    const motion = createNavigationMotion();
    motion.sample({ phase: 'finished', garage: false, trackId: 'coast' }, 0, false);
    assert.equal(motion.sample({ phase, garage, trackId: 'coast' }, 100, true)?.name ?? null, expected);
  }
});
