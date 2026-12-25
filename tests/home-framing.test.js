import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { applyHomeCarCrop, createHomeFraming, fitHomeCar } from '../src/home-framing.ts';
import { updateFoldableProjection } from '../src/foldable-viewport.ts';

const rect = (left, top, right, bottom) => ({ left, top, right, bottom });
const transform = (r, crop, w, h) => rect(
  (r.left - w / 2) * crop.scale + (1 + crop.x) * w / 2,
  (r.top - h / 2) * crop.scale + (1 - crop.y) * h / 2,
  (r.right - w / 2) * crop.scale + (1 + crop.x) * w / 2,
  (r.bottom - h / 2) * crop.scale + (1 - crop.y) * h / 2,
);
const layouts = [
  { name: 'wide desktop', w: 1440, h: 900, car: rect(420, 370, 1075, 640), bay: rect(0, 0, 1440, 900),
    ui: [rect(0, 0, 1440, 76), rect(40, 100, 358, 667), rect(1088, 100, 1394, 362), rect(46, 772, 1390, 849)] },
  { name: 'portrait phone', w: 390, h: 844, car: rect(55, 220, 363, 326), bay: rect(0, 0, 390, 844),
    ui: [rect(0, 0, 390, 82), rect(209, 132, 382, 192), rect(12, 373, 378, 794)] },
  { name: 'tablet', w: 820, h: 1180, car: rect(265, 430, 550, 555), bay: rect(0, 0, 820, 1180),
    ui: [rect(0, 0, 820, 82), rect(524, 142, 800, 316), rect(94, 746, 726, 1125)] },
  { name: 'book fold', w: 844, h: 390, car: rect(415, 102, 578, 176), bay: rect(434, 0, 844, 390),
    ui: [rect(0, 0, 844, 64), rect(640, 80, 834, 140), rect(654, 206, 834, 352)] },
  { name: 'tabletop fold', w: 600, h: 900, car: rect(215, 178, 409, 263), bay: rect(0, 0, 600, 430),
    ui: [rect(0, 0, 600, 68), rect(0, 460, 600, 900)] },
];
for (const { name, w, h, car, bay, ui } of layouts) {
  test(name + ' enlarges the car without occupying UI, safe edges or the hinge', () => {
    const crop = fitHomeCar(car, bay, ui, w, h, 1.9);
    const moved = transform(car, crop, w, h);
    assert.ok(crop.scale > 1);
    assert.ok(moved.left >= bay.left + 9 && moved.right <= bay.right - 9);
    assert.ok(moved.top >= bay.top + 9 && moved.bottom <= bay.bottom - 9);
    for (const panel of ui) assert.ok(moved.left >= panel.right || moved.right <= panel.left ||
      moved.top >= panel.bottom || moved.bottom <= panel.top);
  });
}

test('optical crop preserves aspect and works on top of the existing off-axis fold projection', () => {
  const camera = new PerspectiveCamera(42, 1.6, .1, 100);
  camera.setViewOffset(1.6, 1, -.25, .2, 1.6, 1);
  camera.filmOffset = 3;
  camera.updateProjectionMatrix();
  const point = new Vector3(1, .6, -4);
  const before = point.clone().project(camera);
  const crop = { scale: 1.3, x: .17, y: -.24 };
  applyHomeCarCrop(camera, crop);
  const after = point.clone().project(camera);
  assert.equal(camera.aspect, 1.6);
  assert.equal(camera.fov, 42);
  assert.equal(after.z, before.z);
  assert.ok(Math.abs(after.x - (before.x * crop.scale + crop.x)) < .000001);
  assert.ok(Math.abs(after.y - (before.y * crop.scale + crop.y)) < .000001);
});


test('an optical crop never carries forward into the next canonical race or fold lens', () => {
  const camera = new PerspectiveCamera(50, 1.6, .1, 100);
  const fold = { axis: 'horizontal', segments: [{ left: 0, top: 0, width: 600, height: 430 },
    { left: 0, top: 460, width: 600, height: 440 }], hinge: { left: 0, top: 430, width: 600, height: 30 } };
  updateFoldableProjection(camera, fold, true);
  // Deliberately place the crop so both offsets remain unchanged; lens width/height still need restoring.
  applyHomeCarCrop(camera, { scale: 1.4, x: .4, y: -.4 });
  updateFoldableProjection(camera, fold, false);
  assert.equal(camera.view.width, camera.aspect);
  assert.equal(camera.view.height, 1);
  assert.equal(camera.view.offsetY, .2);
  updateFoldableProjection(camera, null, false);
  assert.equal(camera.view.enabled, false);
});

function stubBrowser(t) {
  const browser = {
    document: { querySelector: () => null, body: {} },
    ResizeObserver: class {
      observe() {}
      disconnect() {}
    },
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    innerWidth: 1440,
    innerHeight: 900,
  };
  for (const [name, value] of Object.entries(browser)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { value, writable: true, configurable: true });
    t.after(() => {
      if (previous) Object.defineProperty(globalThis, name, previous);
      else delete globalThis[name];
    });
  }
}

// Spiral portrait (2026-12-10): the crop was measured with the wheels down; folded for the hover,
// the wider silhouette grazed the mode preview until something else resized the page.
test('the Home crop is measured again when the hovering wheels change the car silhouette', t => {
  stubBrowser(t);
  const camera = new PerspectiveCamera(50, 1.6, .1, 100);
  const framing = createHomeFraming({}, camera);
  let measured = 0;
  const paint = silhouette => framing.project(50, 1, undefined, new Vector3(), new Vector3(), 'spiral', undefined, silhouette,
    undefined, () => { measured++; return { minX: -.5, maxX: .5, minY: -.4, maxY: .4 }; });
  framing.prepare(true, false);
  paint(0);
  paint(0);
  assert.equal(measured, 1, 'an unchanged pose reuses the fitted crop');
  paint(-5);
  assert.equal(measured, 2, 'folded wheels refit the crop');
});

test('the opening hands off its actual lens, then eases into a fresh Home fit', t => {
  stubBrowser(t);
  const camera = new PerspectiveCamera(50, 1.6, .1, 100);
  let now = 1000;
  const framing = createHomeFraming({}, camera, undefined, () => now);
  const paint = (opening, silhouette, model = 'same') => {
    camera.clearViewOffset();
    framing.prepare(true, false, opening);
    const shift = silhouette === 0 ? 0 : .15;
    framing.project(50, 1, undefined, new Vector3(), new Vector3(), 'coast', model, silhouette,
      undefined, () => ({ minX: -.75 + shift, maxX: .65, minY: -.4, maxY: .4 }));
    return [...camera.projectionMatrix.elements];
  };
  const film = paint(true, 0);
  now += 40;
  assert.deepEqual(paint(false, -5), film, 'wheel fold must not replace the last film lens on the first live frame');
  now += 110;
  const blended = paint(false, -5);
  now += 110;
  const settled = paint(false, -5);
  assert.notDeepEqual(settled, film);
  assert.ok(Math.abs(blended[0] - film[0]) > 0 && Math.abs(blended[0] - film[0]) < Math.abs(settled[0] - film[0]));

  paint(true, 0);
  assert.deepEqual(paint(false, -5, 'new model'), settled, 'intentional model changes do not retain the old lens');
  const filmBeforeResize = paint(true, 0);
  globalThis.innerWidth = 820;
  assert.notDeepEqual(paint(false, -5), filmBeforeResize, 'a resize does not reuse the old lens');
});

test('automatic Home takes one viewport cut, snapshots preserve it, and other cameras still ease', t => {
  stubBrowser(t);
  const camera = new PerspectiveCamera(58, 1.6, .1, 100);
  const framing = createHomeFraming({}, camera);
  const paint = (target, photoFov, snapshotFit) => framing.project(target, .25, photoFov, new Vector3(), new Vector3(),
    'coast', undefined, 0, undefined, () => ({ minX: -.5, maxX: .5, minY: -.4, maxY: .4 }), snapshotFit);

  assert.equal(framing.prepare(true, false), false);
  paint(50);
  assert.equal(camera.fov, 56);
  globalThis.innerWidth = 1280;
  assert.equal(framing.prepare(true, true), false);
  camera.clearViewOffset();
  paint(49, undefined, true);
  assert.equal(camera.fov, 49);
  assert.ok(camera.view.width < camera.view.fullWidth, 'snapshot fits the target car against the same live controls');
  assert.equal(framing.prepare(true, false), true);
  paint(42);
  assert.equal(camera.fov, 42);
  assert.equal(framing.prepare(true, false), false);
  assert.equal(framing.prepare(false, false), false);
  globalThis.innerHeight = 720;
  assert.equal(framing.prepare(false, false), false);
  paint(58);
  assert.equal(camera.fov, 46);
  paint(58, 37);
  assert.equal(camera.fov, 37);
  assert.equal(framing.prepare(true, false), false);
});

test('the fit keeps the landmark it was framed with on screen', () => {
  // Short landscape: the chase is pitched up to a tall landmark near the top edge (Harbor beacon).
  const w = 844, h = 390, car = rect(330, 230, 560, 340), keep = { x: 560, y: 40 };
  const ui = [rect(0, 0, 844, 60), rect(20, 80, 330, 325), rect(620, 60, 834, 380)];
  const free = fitHomeCar(car, rect(0, 0, w, h), ui, w, h, 1.95);
  const kept = fitHomeCar(car, rect(0, 0, w, h), ui, w, h, 1.95, keep);
  const at = crop => ({ x: (keep.x - w / 2) * crop.scale + (1 + crop.x) * w / 2, y: (keep.y - h / 2) * crop.scale + (1 - crop.y) * h / 2 });
  assert.ok(at(free).y < 0, 'without the landmark the crop zooms it off the top');
  const p = at(kept), margin = .035 * Math.min(w, h);
  assert.ok(p.x >= margin - 1e-6 && p.x <= w - margin + 1e-6 && p.y >= margin - 1e-6 && p.y <= h - margin + 1e-6, JSON.stringify(p));
  assert.ok(kept.scale > 1, 'the car is still enlarged');
  for (const panel of ui) {
    const moved = transform(car, kept, w, h);
    assert.ok(moved.right <= panel.left || moved.left >= panel.right || moved.bottom <= panel.top || moved.top >= panel.bottom, 'clear of ' + JSON.stringify(panel));
  }
});
test('a landmark crown stays below the header when there is room, and stays held when there is not', () => {
  const w = 1440, h = 900, car = rect(520, 500, 840, 640), keep = { x: 1100, y: 40 };
  const ui = [rect(0, 0, 1440, 76), rect(40, 100, 375, 645), rect(40, 700, 1400, 800)];
  const y = crop => (keep.y - h / 2) * crop.scale + (1 - crop.y) * h / 2;
  const fit = anchor => fitHomeCar(car, rect(0, 0, w, h), ui, w, h, 1.7, anchor);
  assert.ok(y(fit(keep)) < 76, 'the plain hold leaves it under the header');
  assert.ok(y(fit({ ...keep, below: 82 })) >= 82 - 1e-6);
  assert.deepEqual(fit({ ...keep, below: 880 }), fit(keep), 'an unreachable line falls back to the plain hold');
});
test('a landmark already off screen does not hold the fit back', () => {
  const w = 844, h = 390, car = rect(330, 230, 560, 340), ui = [rect(20, 80, 330, 325)];
  assert.deepEqual(fitHomeCar(car, rect(0, 0, w, h), ui, w, h, 1.95, { x: 560, y: -80 }), fitHomeCar(car, rect(0, 0, w, h), ui, w, h, 1.95));
});
test('the landmark hold reaches its smallest scale from any bay size (Harbor portrait)', () => {
  // Portrait chase under a 90 m beacon: only the 0.62 floor fits the beacon and the car together.
  // The bay width sets where the .01 steps start, so the floor itself must be tried.
  const w = 390, h = 844, keep = { x: 328, y: 36.4 };
  const ui = [rect(0, 0, 390, 82), rect(12, 76, 378, 125), rect(12, 430, 378, 605), rect(209.4, 132, 381, 257.4),
    rect(14, 677, 376, 729), rect(14, 772, 376, 824), rect(12, 605, 378, 796)];
  const margin = .035 * Math.min(w, h);
  for (const car of [rect(56.35, 572.07, 315.73, 689.93), rect(56.17, 572.8, 315.72, 690.39)]) {
    const kept = fitHomeCar(car, rect(0, 0, w, h), ui, w, h, 1.95, keep);
    const p = { x: (keep.x - w / 2) * kept.scale + (1 + kept.x) * w / 2, y: (keep.y - h / 2) * kept.scale + (1 - kept.y) * h / 2 };
    assert.ok(p.x >= margin - 1e-6 && p.x <= w - margin + 1e-6 && p.y >= margin - 1e-6 && p.y <= h - margin + 1e-6, JSON.stringify({ car, kept, p }));
  }
});

test('Harbor portrait keeps the beacon when the open rules leave a narrower car bay', () => {
  const w = 390, h = 844, beacon = { x: 328, y: 36.4 };
  const car = rect(56.93, 572.59, 315.42, 687.63);
  const ui = [rect(0, 0, 390, 82), rect(12, 76, 378, 125), rect(12, 430, 378, 605), rect(14, 216, 376, 284),
    rect(14, 292, 376, 342), rect(209.4, 132, 381, 257.4), rect(14, 604, 376, 656), rect(12, 605, 378, 796)];
  const crop = fitHomeCar(car, rect(0, 0, w, h), ui, w, h, 1.95, beacon);
  const anchor = transform(rect(beacon.x, beacon.y, beacon.x, beacon.y), crop, w, h);
  assert.ok(anchor.top >= w * .035, `beacon top at ${anchor.top} CSS px`);
  assert.ok(crop.scale >= .62);
  const moved = transform(car, crop, w, h);
  assert.ok(moved.top >= 348 - 1e-6 && moved.bottom <= 424 + 1e-6, JSON.stringify(moved));
});

test('Harbor keeps its landmark and static silhouette clear when preferred headroom misses by one pixel', () => {
  // 390 × 840 Home, Reduced Motion, Circuit rules open to three laps.
  const w = 390, h = 840, beacon = { x: 327.34, y: 36.68 };
  const car = rect(56.83, 566.43, 314.67, 694.29);
  const rules = rect(12, 426, 378, 601);
  const ui = [rect(0, 0, 390, 82), rect(12, 76, 378, 125), rules,
    rect(14, 430, 376, 498), rect(14, 506, 376, 556), rect(209.4, 132, 381, 257.44),
    rect(14, 673, 376, 725), rect(14, 768, 376, 820), rect(12, 601, 378, 792), rect(14, 729, 376, 792)];
  // At the .62 floor, normal landmark headroom would push the car too close to Rules.
  assert.ok(w * .035 + .62 * (car.bottom - beacon.y) > rules.top - 6);
  const crop = fitHomeCar(car, rect(0, 0, w, h), ui, w, h, 1.95, beacon);
  const anchor = transform(rect(beacon.x, beacon.y, beacon.x, beacon.y), crop, w, h);
  const moved = transform(car, crop, w, h);
  assert.ok(anchor.top >= 8 - 1e-6 && anchor.top < w * .035, JSON.stringify(anchor));
  assert.ok(crop.scale >= .62);
  assert.ok(moved.top >= 257.44 + 6 - 1e-6 && moved.bottom <= rules.top - 6 + 1e-6, JSON.stringify(moved));
});

test('the tabletop Garage crop stays fixed during door travel and refits on vehicle change', t => {
  stubBrowser(t);
  const camera = new PerspectiveCamera(50, 4.8, .1, 100);
  const framing = createHomeFraming({}, camera);
  const fold = { axis: 'horizontal' };
  let measurements = 0, opened = false;
  const paint = (model, roadMode) => {
    updateFoldableProjection(camera, fold, true);
    framing.prepare(false, false);
    framing.project(50, 1, undefined, new Vector3(), new Vector3(), 'coast', model, 0,
      undefined, () => {
        measurements++;
        return { minX: -.21, maxX: .06, minY: -.53, maxY: opened ? .05 : -.15 };
      }, undefined, undefined, roadMode);
    return camera.projectionMatrix.toArray();
  };
  const closed = paint('car-a', 'ground:false');
  assert.ok(camera.view.height < .5, 'the narrow bay receives a closer projection');
  opened = true;
  assert.deepEqual(paint('car-a', 'ground:false'), closed);
  assert.equal(measurements, 1, 'door travel does not invalidate the lens');
  assert.notDeepEqual(paint('car-b', 'ground:false'), closed);
  assert.equal(measurements, 2);
  paint('car-b', undefined);
  assert.equal(camera.view.height, 1, 'leaving the Garage road view restores the ordinary fold lens');
});
