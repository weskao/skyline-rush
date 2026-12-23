// Player car catalog (Task 7): which cars exist, which one is equipped, and each car's own paint memory.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PAINTS, ownedPaints } from '../src/appearance.ts';
import { CARS, defaultPaint, equipCar, equippedCar, equippedCarModel, isCar, loadCar, loadCarPaint, reloadCar, saveCarPaint, savedCar, startTrial, savedTrial, carAccess, earnedCars, hasTrial, setGaragePreviewCar, validateEquippedCar } from '../src/car-catalog.ts';
import { MODEL_MANIFEST } from '../src/model-manifest.ts';
import { createWorldGarageModel, dressesRaceCar } from '../src/garage-model.ts';

const memoryStorage = (initial = {}) => {
  const data = new Map(Object.entries(initial));
  return { getItem: key => data.get(key) ?? null, setItem: (key, value) => { data.set(key, value); }, data };
};
const careerSave = { 'skyline-rush-stars': '{"coast":3,"neon":3,"canyon":3,"aurora":3,"spiral":3,"taipei":3}' };
const OWNED = ['pearl', 'crimson', 'aurora', 'cobalt'];

test('the five-car roster includes Solar Vortex GT', () => {
  assert.deepEqual(Object.keys(CARS), ['roadster', 'riftfin-t2', 'crimson-gt', 'cyan-widebody-gt', 'solar-vortex-gt']);
  assert.deepEqual(CARS['riftfin-t2'], { model: 'riftfin-t2', defaultPaint: 'matte-gray', stars: 12 });
  assert.equal(CARS['cyan-widebody-gt'].stars, 24);
  assert.equal(CARS.roadster.model, 'roadster2');
  assert.ok(MODEL_MANIFEST[CARS.roadster.model]);
  assert.ok(MODEL_MANIFEST[CARS['crimson-gt'].model], 'the GT model is a manifest entry');
  assert.equal(dressesRaceCar(CARS['crimson-gt'].model), true, 'the GT dresses the Home showcase and the race car');
  assert.ok(isCar('crimson-gt') && !isCar('toString') && !isCar(undefined));
});

test('an old save without a car field loads as the Roadster; unknown ids too', () => {
  assert.equal(loadCar(memoryStorage({ 'skyline-rush-paint': '"aurora"' })), 'roadster');
  assert.equal(loadCar(memoryStorage({ 'skyline-rush-car': '"hovercraft"' })), 'roadster');
  assert.equal(loadCar(memoryStorage({ 'skyline-rush-car': '"toString"' })), 'roadster');
  assert.equal(loadCar(memoryStorage({ 'skyline-rush-car': '{broken' })), 'roadster');
});

test('a saved GT requires 18 Career stars or a live one-day trial', () => {
  const stars = { coast: 3, neon: 3, canyon: 3, aurora: 3, spiral: 3, taipei: 2 };
  const storage = memoryStorage({
    'skyline-rush-car': '"crimson-gt"',
    'skyline-rush-stars': JSON.stringify(stars),
    'skyline-rush-car-paints': '{"crimson-gt":"cobalt"}',
  });
  assert.equal(loadCar(storage), 'roadster', 'a legacy car selection does not grant ownership at 17 stars');
  assert.equal(loadCarPaint('crimson-gt', OWNED, storage), 'cobalt', 'falling back preserves the GT finish');
  const now = Date.now();
  storage.setItem('skyline-rush-gt-trial-started-at', JSON.stringify(now - 60_000));
  assert.equal(loadCar(storage), 'crimson-gt');
  storage.setItem('skyline-rush-gt-trial-started-at', JSON.stringify(now - 86_400_000));
  assert.equal(loadCar(storage), 'roadster');
  storage.setItem('skyline-rush-stars', JSON.stringify({ ...stars, taipei: 3 }));
  assert.equal(loadCar(storage), 'crimson-gt', '18 Career stars keep the GT available after the trial');
});

test('preview and a second trial attempt cannot grant or extend access', () => {
  const storage = memoryStorage();
  assert.equal(equipCar('crimson-gt', storage), false);
  assert.equal(savedCar(storage), undefined);
  const first = 1_700_000_000_000;
  assert.equal(startTrial('crimson-gt', 0, storage, first), true);
  assert.equal(startTrial('crimson-gt', 0, storage, first + 172_800_000), false);
  assert.equal(savedTrial('crimson-gt', storage), first);
  assert.equal(JSON.parse(storage.data.get('skyline-rush-gt-trial-started-at')), first, 'the GT keeps its legacy key');
  assert.equal(savedCar(storage), undefined, 'activating a trial and equipping are independent operations');
});

test('trial expiry leaves the current race car intact until the next access check', () => {
  const storage = memoryStorage({
    'skyline-rush-car': '"crimson-gt"',
    'skyline-rush-gt-trial-started-at': JSON.stringify(Date.now() - 10_000),
  });
  assert.equal(reloadCar(storage), 'crimson-gt');
  storage.setItem('skyline-rush-gt-trial-started-at', JSON.stringify(Date.now() - 86_400_000));
  assert.equal(equippedCar(), 'crimson-gt');
  assert.equal(validateEquippedCar(17, storage), 'roadster');
  assert.equal(savedCar(storage), 'crimson-gt', 'expiry leaves the saved preference intact');
});

test('the equipped car is saved and read back', () => {
  const storage = memoryStorage(careerSave);
  equipCar('crimson-gt', storage);
  assert.equal(equippedCar(), 'crimson-gt');
  assert.equal(equippedCarModel(), 'crimson-gt');
  assert.equal(loadCar(storage), 'crimson-gt');
  equipCar('roadster', storage);
  assert.equal(equippedCarModel(), 'roadster2');
  assert.equal(loadCar(storage), 'roadster');
});

test('every car can equip the shared Deep Crimson paint at zero stars', () => {
  const available = ownedPaints(0);
  assert.deepEqual(available, ['pearl', 'crimson', 'matte-gray', 'eclipse-yellow']);
  assert.equal(PAINTS.crimson.paint, '#9a1424');
  for (const car of Object.keys(CARS)) {
    const storage = memoryStorage();
    saveCarPaint(car, 'crimson', storage);
    assert.equal(loadCarPaint(car, available, storage), 'crimson');
  }
  assert.equal(defaultPaint('roadster'), 'pearl');
  assert.equal(defaultPaint('crimson-gt'), 'crimson');
  assert.equal(defaultPaint('riftfin-t2'), 'matte-gray');
});

test('the Roadster is the starter and the Cyan Widebody GT needs 24 Career stars', () => {
  const now = 1_700_000_000_000;
  assert.deepEqual(earnedCars(0), ['roadster']);
  assert.deepEqual(earnedCars(18), ['roadster', 'riftfin-t2', 'crimson-gt']);
  assert.deepEqual(earnedCars(24), ['roadster', 'riftfin-t2', 'crimson-gt', 'cyan-widebody-gt']);
  assert.equal(carAccess('cyan-widebody-gt', 23, undefined, now), 'locked');
  assert.equal(carAccess('cyan-widebody-gt', 24, undefined, now), 'owned');
  assert.equal(hasTrial('cyan-widebody-gt'), false, 'the Cyan Widebody GT has no test drive');
  const cyan = memoryStorage({ 'skyline-rush-car': '"cyan-widebody-gt"' });
  assert.equal(loadCar(cyan, 23), 'roadster', 'a saved Cyan pick below 24 stars falls back to the Roadster');
  assert.equal(cyan.data.get('skyline-rush-car'), '"cyan-widebody-gt"', 'the saved pick is kept for when the stars arrive');
  assert.equal(loadCar(cyan, 24), 'cyan-widebody-gt');
  assert.equal(startTrial('crimson-gt', 0, memoryStorage()), true, 'the GT keeps its own trial');
});

test('the Riftfin unlocks at 12 Career stars without a test-drive shortcut', () => {
  const now = 1_700_000_000_000;
  const storage = memoryStorage({
    'skyline-rush-car': '"riftfin-t2"',
    'skyline-rush-riftfin-t2-trial-started-at': JSON.stringify(now),
  });
  assert.equal(carAccess('riftfin-t2', 11, undefined, now), 'locked');
  assert.equal(carAccess('riftfin-t2', 11, savedTrial('riftfin-t2', storage), now), 'locked');
  assert.equal(carAccess('riftfin-t2', 12, undefined, now), 'owned');
  assert.equal(hasTrial('riftfin-t2'), false);
  assert.equal(startTrial('riftfin-t2', 11, memoryStorage(), now), false);
  assert.equal(loadCar(storage, 11), 'roadster');
  assert.equal(savedCar(storage), 'riftfin-t2', 'the former starter selection is not deleted');
  assert.equal(equipCar('riftfin-t2', storage, 11), false);
  assert.deepEqual(earnedCars(12), ['roadster', 'riftfin-t2']);
  assert.equal(loadCar(storage, 12), 'riftfin-t2');
  assert.equal(equipCar('riftfin-t2', storage, 12), true);
});

test('the Riftfin defaults to Matte Gray and remembers its own paint', () => {
  const storage = memoryStorage({ 'skyline-rush-paint': '"aurora"', 'skyline-rush-car-paints': '{"crimson-gt":"cobalt"}' });
  assert.equal(loadCarPaint('riftfin-t2', OWNED, storage), 'matte-gray');
  saveCarPaint('riftfin-t2', 'aurora', storage);
  assert.equal(loadCarPaint('riftfin-t2', OWNED, storage), 'aurora');
  assert.equal(loadCarPaint('crimson-gt', OWNED, storage), 'cobalt');
  assert.equal(loadCarPaint('roadster', OWNED, storage), 'aurora');
});

test('a previously saved factory finish loads as the shared Deep Crimson paint', () => {
  const storage = memoryStorage({ 'skyline-rush-car-paints': '{"crimson-gt":"factory"}' });
  assert.equal(loadCarPaint('crimson-gt', ownedPaints(0), storage), 'crimson');
  assert.equal(loadCarPaint('roadster', ownedPaints(0), storage), 'pearl');
});

test('paint is remembered per car; the Roadster keeps the existing save key', () => {
  const storage = memoryStorage({ 'skyline-rush-paint': '"aurora"' });
  assert.equal(loadCarPaint('roadster', OWNED, storage), 'aurora', 'existing Roadster paint still loads');
  assert.equal(loadCarPaint('crimson-gt', OWNED, storage), 'crimson', 'a car with no choice shows its default colour');
  saveCarPaint('crimson-gt', 'cobalt', storage);
  assert.equal(loadCarPaint('crimson-gt', OWNED, storage), 'cobalt');
  assert.equal(loadCarPaint('roadster', OWNED, storage), 'aurora', 'the GT choice never touches the Roadster');
  saveCarPaint('roadster', 'pearl', storage);
  assert.equal(JSON.parse(storage.data.get('skyline-rush-paint')), 'pearl');
  assert.equal(loadCarPaint('crimson-gt', OWNED, storage), 'cobalt');
  saveCarPaint('crimson-gt', 'crimson', storage);
  assert.equal(loadCarPaint('crimson-gt', OWNED, storage), 'crimson', 'back to its default colour');
});

test('a saved paint the player does not own, or a damaged save, falls back to the car default', () => {
  assert.equal(loadCarPaint('crimson-gt', ['pearl'], memoryStorage({ 'skyline-rush-car-paints': '{"crimson-gt":"obsidian"}' })), 'crimson');
  assert.equal(loadCarPaint('crimson-gt', OWNED, memoryStorage({ 'skyline-rush-car-paints': '"cobalt"' })), 'crimson');
  assert.equal(loadCarPaint('crimson-gt', OWNED, memoryStorage({ 'skyline-rush-car-paints': '{"crimson-gt":"toString"}' })), 'crimson');
  assert.equal(loadCarPaint('roadster', OWNED, memoryStorage({ 'skyline-rush-paint': '"factory"' })), 'pearl', 'the legacy GT-only ID was never a valid Roadster selection');
});

test('world adapter: no model for the Roadster, the equipped GT without any URL flag, the Roadster again after switching back', () => {
  const canvas = { dataset: {}, addEventListener() {}, removeEventListener() {} };
  let car = null;
  const home = { name: 'home', car: { children: [], userData: {}, traverse() {}, add() {} }, keep: {}, scene: {} };
  const world = createWorldGarageModel(canvas, { compileAsync: async () => {} }, {}, '', '/', () => car);
  world.frame('high', 'ready', false, null, null, home);
  assert.equal(canvas.dataset.garageModel, undefined, 'Roadster: the adapter stays idle');
  car = 'crimson-gt';
  world.frame('high', 'ready', false, null, null, home);
  assert.equal(canvas.dataset.garageModel, 'loading', 'GT: requested on Home, outside the Garage');
  car = null;
  world.frame('high', 'racing', false, null, null, home);
  assert.equal(canvas.dataset.garageModel, 'loading', 'never swapped mid-race');
  world.frame('high', 'ready', false, null, null, home);
  assert.equal(canvas.dataset.garageModel, 'off', 'back to the procedural Roadster');
  world.dispose();
});

test('the renderer requests the locked GT preview only while the Garage is open', () => {
  const canvas = { dataset: {}, addEventListener() {}, removeEventListener() {} };
  const home = { name: 'home', car: { children: [], userData: {}, traverse() {}, add() {} }, keep: {}, scene: {} };
  const world = createWorldGarageModel(canvas, { compileAsync: async () => {} }, {}, '', '/', () => 'roadster2', true);
  setGaragePreviewCar('crimson-gt');
  try {
    world.frame('low', 'ready', false, null, null, home);
    assert.equal(canvas.dataset.garageModel, undefined);
    world.frame('low', 'ready', true, null, null, home);
    assert.equal(canvas.dataset.garageModel, 'loading');
    world.frame('low', 'ready', false, null, null, home);
    assert.equal(canvas.dataset.garageModel, 'off');
  } finally {
    setGaragePreviewCar(null);
    world.dispose();
  }
});

test('procedural preview keeps Roadster undressed while other equipped cars still load', () => {
  const canvas = { dataset: {}, addEventListener() {}, removeEventListener() {} };
  let car = 'roadster2';
  const home = { name: 'home', car: { children: [], userData: {}, traverse() {}, add() {} }, keep: {}, scene: {} };
  const world = createWorldGarageModel(canvas, { compileAsync: async () => {} }, {}, '', '/', () => car, true);
  world.frame('high', 'ready', false, null, null, home);
  assert.equal(canvas.dataset.garageModel, undefined);
  car = 'crimson-gt';
  world.frame('high', 'ready', false, null, null, home);
  assert.equal(canvas.dataset.garageModel, 'loading');
  car = 'roadster2';
  world.frame('high', 'ready', false, null, null, home);
  assert.equal(canvas.dataset.garageModel, 'off');
  world.dispose();
});

test('a car restored into storage by Cloud Save replaces the one held in memory', () => {
  const storage = memoryStorage(careerSave);
  equipCar('roadster', storage);
  storage.setItem('skyline-rush-car', '"crimson-gt"');
  assert.equal(equippedCar(), 'roadster', 'held in memory until asked to reload');
  assert.equal(reloadCar(storage), 'crimson-gt');
  assert.equal(equippedCar(), 'crimson-gt');
  assert.equal(savedCar(memoryStorage()), undefined, 'no explicit choice');
  assert.equal(savedCar(storage), 'crimson-gt');
});

test('the simulation does not know the car: the same drive collides and ends identically in either car', async () => {
  const { createRace, startRace, stepRace } = await import('../src/game.js');
  const drive = car => {
    equipCar(car, memoryStorage(careerSave));
    const race = createRace('coast');
    startRace(race);
    // Full throttle, weaving across the road: 11 collisions in 45 s on Coast.
    for (let i = 0; i < 60 * 45; i++) stepRace(race, { throttle: true, steer: Math.sin(i / 90), laneAssist: false }, 1 / 60);
    return race;
  };
  const roadster = drive('roadster'), gt = drive('crimson-gt');
  assert.ok(roadster.player.distance > 500, `the drive covers ground: ${roadster.player.distance}`);
  assert.ok(roadster.player.collisions > 0, 'the drive includes collisions, so the collision box is exercised');
  assert.deepEqual(JSON.parse(JSON.stringify(gt.player)), JSON.parse(JSON.stringify(roadster.player)));
  assert.deepEqual(JSON.parse(JSON.stringify(gt.rivals)), JSON.parse(JSON.stringify(roadster.rivals)));
});

test('Cyan Widebody GT is selectable at 24 stars, matte-gray and uses its own race model', () => {
  const storage = memoryStorage();
  assert.equal(defaultPaint('cyan-widebody-gt'), 'matte-gray');
  assert.equal(equipCar('cyan-widebody-gt', storage, 23), false, 'locked below its 24 stars');
  assert.equal(equipCar('cyan-widebody-gt', storage, 24), true);
  assert.equal(equippedCarModel(), 'cyan-widebody-gt');
  assert.equal(loadCar(storage, 24), 'cyan-widebody-gt');
  assert.ok(MODEL_MANIFEST['cyan-widebody-gt']);
  assert.ok(dressesRaceCar('cyan-widebody-gt'));
  assert.equal(equipCar('roadster', storage, 0), true);
});
