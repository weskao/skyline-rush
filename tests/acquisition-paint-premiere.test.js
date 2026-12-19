// Paint premiere: a newly acquired paint is shown on the car the player drives, by one continuous camera
// (flake detail -> clearcoat silhouette -> the car premiere's title framing) under a key light that sweeps the flank.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { CAR_REVEAL_MS, PAINT_REVEAL_MS, carRevealShot, paintRevealShot } from '../src/acquisition-car-camera.ts';
import { revealLoadout } from '../src/acquisition-stage-loadout.ts';
import { AVAILABLE_CARS } from '../src/car-catalog.ts';
import { AVAILABLE_PAINTS as PAINTS } from '../src/appearance.ts';

const AXES = ['yaw', 'pitch', 'fill', 'focus', 'fov', 'key'];
const read = path => readFileSync(new URL('../src/' + path, import.meta.url), 'utf8');

test('the paint premiere reads flake detail, then the clearcoat silhouette, then the title framing', () => {
  const shots = [];
  for (let ms = 0; ms <= PAINT_REVEAL_MS; ms += 10) {
    const { name, beat } = paintRevealShot(ms);
    if (shots.at(-1)?.name !== name) shots.push({ name, beat, at: ms });
  }
  assert.deepEqual(shots.map(shot => [shot.name, shot.beat]),
    [['flake', 'detail'], ['clearcoat', 'silhouette'], ['hero', 'destination']]);
  assert.deepEqual(shots.map(shot => shot.at), [0, 1700, 3300], 'beat boundaries');
  assert.equal(PAINT_REVEAL_MS, 5200);
  const flake = paintRevealShot(900), clearcoat = paintRevealShot(3000);
  assert.ok(flake.fill > 1.3 && flake.fov <= 26, 'flake crops tight into a panel on a long lens');
  assert.ok(Math.abs(flake.yaw + Math.PI / 2) < .5, 'flake tracks along the visible flank');
  assert.ok(Math.abs(clearcoat.yaw + Math.PI / 2) < .2 && clearcoat.fill < 1, 'clearcoat is a full side silhouette');
  assert.ok(clearcoat.pitch < .1, 'a low camera lines the reflections up along the body side');
});

test('the paint premiere lands on the car premiere\'s title framing and lighting, and holds it', () => {
  const end = paintRevealShot(PAINT_REVEAL_MS), car = carRevealShot(CAR_REVEAL_MS);
  for (const axis of AXES) assert.ok(Math.abs(end[axis] - car[axis]) < 1e-9, `${axis}: ${end[axis]} vs ${car[axis]}`);
  assert.deepEqual(paintRevealShot(PAINT_REVEAL_MS - 600), end, 'the title settles at least 600 ms before the end');
  assert.deepEqual(paintRevealShot(PAINT_REVEAL_MS + 2000), end);
  assert.deepEqual(paintRevealShot(-50), paintRevealShot(0));
});

test('one continuous camera and light: no jump anywhere in the paint premiere', () => {
  let last = paintRevealShot(0);
  for (let ms = 1; ms <= PAINT_REVEAL_MS; ms++) {
    const next = paintRevealShot(ms);
    for (const axis of AXES) {
      const limit = axis === 'fov' ? .05 : .012;
      assert.ok(Math.abs(next[axis] - last[axis]) < limit, `${axis} jumps at ${ms} ms: ${last[axis]} -> ${next[axis]}`);
    }
    last = next;
  }
});

test('the key light sweeps from behind the car to its nose across the flank while the camera reads the paint', () => {
  let last = paintRevealShot(0).key;
  for (let ms = 10; ms <= 3300; ms += 10) {
    const { key } = paintRevealShot(ms);
    assert.ok(key <= last + 1e-12, `the sweep turns back at ${ms} ms`);
    last = key;
  }
  const sweep = paintRevealShot(0).key - paintRevealShot(3300).key;
  assert.ok(paintRevealShot(0).key > Math.PI / 2 && paintRevealShot(3300).key < Math.PI / 2, 'it crosses the flank');
  assert.ok(sweep > 1.5, `sweep ${sweep} rad`);
});

test('the car premiere keeps its fixed studio key', () => {
  const key = carRevealShot(0).key;
  assert.ok(Math.abs(key - Math.atan2(3, 5)) < 1e-12);
  for (let ms = 0; ms <= CAR_REVEAL_MS; ms += 50) assert.equal(carRevealShot(ms).key, key);
});

test('stage loadout: a paint is shown on the equipped car, a car on its own factory paint, nothing else is staged', () => {
  let asked = 0;
  const equipped = () => { asked++; return 'cyan-widebody-gt'; };
  for (const paint of Object.keys(PAINTS))
    assert.deepEqual(revealLoadout({ id: paint, kind: 'paint' }, equipped), { car: 'cyan-widebody-gt', paint });
  for (const car of Object.keys(AVAILABLE_CARS)) assert.deepEqual(revealLoadout({ id: car, kind: 'car' }, equipped), { car });
  assert.equal(asked, Object.keys(PAINTS).length, 'only a paint asks for the equipped car');
  assert.equal(revealLoadout({ id: 'unknown-paint', kind: 'paint' }, equipped), undefined);
  assert.equal(revealLoadout({ id: 'toString', kind: 'paint' }, equipped), undefined);
  assert.equal(revealLoadout({ id: 'unknown-car', kind: 'car' }, equipped), undefined);
  assert.equal(revealLoadout({ id: 'thruster-ion', kind: 'equipment' }, equipped), undefined);
});

test('the premiere\'s loadout is temporary by construction: the stage paints its own model copy and never equips', () => {
  const stage = read('acquisition-car-stage.ts');
  assert.match(stage, /createModelCache\(/, 'its own model cache, so no material is shared with the game car');
  assert.match(stage, /if \(paint\) paintCarModel\(car, PAINTS\[paint\]!\)/, 'the new paint goes through the shared path');
  for (const source of [stage, read('acquisition-stage-loadout.ts'), read('AcquisitionCarStage.vue')])
    assert.doesNotMatch(source, /saveCarPaint|savePaint|equipPaint|equipCar|setGaragePreviewCar|localStorage|writeStored/);
});
