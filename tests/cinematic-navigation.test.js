import assert from 'node:assert/strict';
import test from 'node:test';
import { createNavigationMotion } from '../src/cinematic-navigation.ts';
import { CARS } from '../src/car-catalog.ts';

test('only meaningful live menu cuts start a restrained camera move and the newest destination wins', () => {
  const motion = createNavigationMotion();
  assert.equal(motion.sample({ phase: 'ready', garage: false, trackId: 'coast' }, 0, true), null);
  assert.equal(motion.sample({ phase: 'ready', garage: true, trackId: 'coast' }, 20, true), null);
  assert.equal(motion.sample({ phase: 'ready', garage: true, trackId: 'coast' }, 140, true), null);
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

test('vehicle changes are immediate even while an earlier camera move is active', () => {
  const motion = createNavigationMotion();
  const garage = { phase: 'ready', garage: true, trackId: 'coast', garagePage: 'home', garageSection: 'cars', vehicle: 'roadster' };
  motion.sample({ ...garage, garagePage: 'studio' }, 0, true);
  assert.equal(motion.sample(garage, 16, true)?.name, 'garage-catalog');
  for (const [i, vehicle] of Object.keys(CARS).reverse().entries()) {
    assert.equal(motion.sample({ ...garage, vehicle }, 32 + i * 16, true), null);
    assert.equal(motion.sample({ ...garage, vehicle }, 33 + i * 16, true), null);
  }
});

test('inspection moves once; every catalog tab cuts directly and cancels an unfinished move', () => {
  const motion = createNavigationMotion();
  const garage = { phase: 'ready', garage: true, trackId: 'coast', vehicle: 'roadster', garagePage: 'home', garageSection: 'cars' };
  assert.equal(motion.sample(garage, 0, true), null);
  const studio = { ...garage, garagePage: 'studio' };
  assert.equal(motion.sample(studio, 90, true)?.name, 'inspect');
  const paint = { ...studio, garageSection: 'paints' };
  assert.equal(motion.sample(paint, 170, true), null);
  const effects = { ...studio, garageSection: 'effects' };
  assert.equal(motion.sample(effects, 270, true), null);
  assert.equal(motion.sample({ ...effects, effect: 'drift-trail' }, 300, true), null, 'an effect card keeps the view');
  const missions = { ...studio, garageSection: 'missions' };
  assert.equal(motion.sample(missions, 410, true), null);
  assert.equal(motion.sample(missions, 450, true), null);
  assert.equal(motion.sample(garage, 540, true)?.name, 'garage-catalog');
});

test('the first camera move after Results uses its actual destination, while Replay has no menu move', () => {
  for (const [phase, garage, expected] of [
    ['ready', true, null],
    ['ready', false, 'home'],
    ['countdown', false, null],
  ]) {
    const motion = createNavigationMotion();
    motion.sample({ phase: 'finished', garage: false, trackId: 'coast' }, 0, false);
    assert.equal(motion.sample({ phase, garage, trackId: 'coast' }, 100, true)?.name ?? null, expected);
  }
});
