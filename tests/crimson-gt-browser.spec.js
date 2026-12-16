import { GT_EARNED_STARS } from './helpers/gt-progress.js';
import { clickLobbyOption } from './helpers/home-lobby.js';
import { openGarageSection, useGarageRoadView } from './helpers/garage-browser.js';
import { test, captureHooks, glbRoots, programs, modelInstances as instances, dressedAs as dressed, watchRequests, widenModelDeadline } from './helpers/gameplay-browser.js';
import { ciTimeout } from './helpers/ci.js';
import { expect } from '@playwright/test';
import { openGarage } from './helpers/test.js';
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PAINTS } from '../src/appearance.ts';
import { GARAGE_SKINS, SKIN_CATEGORIES } from '../src/garage-skin-catalog.ts';
import { parseGlb } from '../scripts/assets/check-glb.mjs';
import { fitToRoadsterSize } from '../src/car-display-size.ts';
import { chooseGarageAngle } from './helpers/garage-angle.js';

// Task 7: Crimson GT is the second player car. The Garage car picker equips it with no URL flag; its GLB then dresses
// the Garage, the Home showcase and the race car, wears every paint and skin, and the choice is saved locally.
const GLB = /\/models\/cars\/(crimson-gt|roadster2)\/[\w-]+\.glb$/;
const FACTORY_RED = '9a1424';
const REAR_PORT_X = [-0.62, -0.22, 0.22, 0.62]; // src/aero-vfx.js REAR_PORTS (y .64, z 2.39)
const NOZZLE = [0.31, 1.975]; // the GT's nozzles: one rigid offset (0, -.33, -.415) from the contract ports
/** The GT instance's display scale, measured from the shipped GLB the way src/car-display-size.ts does in the game. */
let gtScale = null;
const scaleOf = async () => {
  if (!gtScale) {
    const { scene } = await parseGlb(readFileSync(new URL('../public/models/cars/crimson-gt/crimson-gt.glb', import.meta.url)));
    fitToRoadsterSize(scene);
    gtScale = scene.scale.toArray();
  }
  return gtScale;
};
/** A GLB point in car space: the GT instance is shown scaled to the Roadster's size. */
const shown = async point => { const scale = await scaleOf(); return point.map((v, axis) => Math.round(v * scale[axis] * 1e3) / 1e3 + 0); };

async function prepare(page, url, { quality = 'high', storage = {} } = {}) {
  await page.addInitScript(([q, extra]) => {
    for (const [key, value] of [['guide-seen', '1'], ['whats-new-seen-v1', '999.0.0'], ['tutorial-completed', '1'], ['music', 'off'], ['sound', 'off']]) localStorage.setItem(`skyline-rush-${key}`, value);
    localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: q, enabled: true, comfortable: false }));
    for (const [key, value] of Object.entries(extra)) if (localStorage.getItem(key) === null) localStorage.setItem(key, JSON.stringify(value)); // seed once: a reload keeps what the game saved
  }, [quality, storage]);
  const requests = await watchRequests(page, GLB), errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(url);
  if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
  await expect.poll(() => page.evaluate(() => !!window.gameScene)).toBe(true);
  return { requests, errors };
}

const OWNED_GT = { 'skyline-rush-stars': GT_EARNED_STARS };
const GT = { ...OWNED_GT, 'skyline-rush-car': 'crimson-gt' };
const world = page => page.locator('#world');
const modelReady = page => expect(world(page)).toHaveAttribute('data-garage-model', 'model', { timeout: ciTimeout(20000) });
const carButton = (page, id) => page.locator(`#garage-screen [data-car="${id}"]`);
const saved = (page, key) => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
const airflowBounds = page => page.evaluate(() => {
  const flow = window.gameScene.player.getObjectByName('Airflow showcase').children[0];
  flow.geometry.computeBoundingBox();
  const { min, max } = flow.geometry.boundingBox;
  return [...min.toArray(), ...max.toArray()];
});
/** Body colour of the GLB (null while the car is procedural) and of the procedural car it mirrors. */
const paintHex = page => page.evaluate(() => {
  const car = window.gameScene.player;
  const body = car.getObjectByName('body');
  return { model: body?.parent?.userData.garageModel ?? body?.parent?.parent?.userData.garageModel ?? null, glb: body?.material.color.getHexString() ?? null, proc: car.userData.body.material.color.getHexString() };
});
const attach = async (page, name) => {
  const path = test.info().outputPath(`${name}.png`);
  await page.screenshot({ path });
  await test.info().attach(name, { path });
  if (process.env.CRIMSON_GT_SHOTS) { mkdirSync(process.env.CRIMSON_GT_SHOTS, { recursive: true }); copyFileSync(path, join(process.env.CRIMSON_GT_SHOTS, `${name}.png`)); }
};

test('Garage and Preview Studio keep equipped and previewed paint while switching cars', async ({ gameplayPage: page, gameplayURL }) => {
  test.setTimeout(ciTimeout(90000));
  const { requests, errors } = await prepare(page, gameplayURL, { quality: 'low', storage: OWNED_GT });
  await page.locator('#garage-button').click();
  await useGarageRoadView(page);
  await expect(carButton(page, 'roadster')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#garage-screen [data-paint]')).toHaveCount(Object.keys(PAINTS).length);
  await expect.poll(() => dressed(page)).toBe('roadster2');
  expect(requests).toEqual(['/models/cars/roadster2/roadster2-low.glb']);
  const roadsterAirflow = await airflowBounds(page);
  await expect(carButton(page, 'roadster')).toHaveAccessibleName('Stratosway R2');
  await expect(carButton(page, 'crimson-gt')).toHaveAccessibleName('Vantaire GT');

  await carButton(page, 'crimson-gt').click();
  await expect(carButton(page, 'crimson-gt')).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => dressed(page)).toBe('crimson-gt'); // the Roadster's own `model` state would pass modelReady before the GT starts
  await modelReady(page);
  expect(requests).toEqual(['/models/cars/roadster2/roadster2-low.glb', '/models/cars/crimson-gt/crimson-gt-low.glb']); // settled: the GT dressing was polled above
  await expect(page.locator('#garage-screen [data-paint]')).toHaveCount(Object.keys(PAINTS).length);
  await expect.poll(() => paintHex(page)).toEqual({ model: 'crimson-gt', glb: 'e6e9e7', proc: 'e6e9e7' });
  await expect(page.locator('[data-paint="pearl"]')).toHaveAttribute('data-state', 'equipped');
  await expect.poll(() => airflowBounds(page)).not.toEqual(roadsterAirflow);
  await attach(page, 'gt-garage-pearl');

  await openGarageSection(page, 'paints');
  await page.locator('[data-paint="aurora"]').click();
  await page.locator('#garage-equip').click();
  await expect(page.locator('[data-paint="aurora"]')).toHaveAttribute('data-state', 'equipped');
  expect(await saved(page, 'skyline-rush-car')).toBe('crimson-gt');
  expect(await saved(page, 'skyline-rush-car-paints')).toEqual({ 'crimson-gt': 'aurora' });
  expect(await saved(page, 'skyline-rush-paint')).toBeNull(); // the Roadster's own save is untouched
  await attach(page, 'gt-garage-aurora');

  await page.reload();
  if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
  await modelReady(page); // Home, Garage closed, no URL flag
  await expect.poll(() => instances(page)).toEqual({ home: expect.any(String) });
  await expect.poll(() => paintHex(page)).toEqual({ model: 'crimson-gt', glb: PAINTS.aurora.paint.slice(1), proc: PAINTS.aurora.paint.slice(1) });

  await page.locator('#garage-button').click();
  await useGarageRoadView(page);
  await expect(carButton(page, 'crimson-gt')).toHaveAttribute('aria-pressed', 'true');
  await carButton(page, 'roadster').focus(); // keyboard: the picker is native buttons
  await page.keyboard.press('Enter');
  await expect(carButton(page, 'roadster')).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => dressed(page)).toBe('roadster2');
  await expect.poll(() => glbRoots(page)).toBe(1);
  await expect.poll(() => airflowBounds(page)).toEqual(roadsterAirflow);
  await expect.poll(async () => (await paintHex(page)).proc).toBe('a9c5a0');
  await expect.poll(() => saved(page, 'skyline-rush-paint')).toBe('aurora');
  await page.locator('#garage-studio-open').click();
  await openGarageSection(page, 'paints');
  const locked = page.locator('[data-paint="obsidian"]');
  await locked.click();
  await openGarageSection(page, 'cars');
  await carButton(page, 'crimson-gt').click();
  await openGarageSection(page, 'paints');
  await expect(locked).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#garage-equip')).toBeDisabled();
  const studioPaint = () => page.evaluate(() => {
    const scene = window.gameScene.composer.passes[0].scene;
    return scene.getObjectByName('body')?.material.color.getHexString() ?? null;
  });
  await expect.poll(async () => (await instances(page)).studio).toBeTruthy();
  await expect.poll(studioPaint).toBe('1b1e23');
  await attach(page, 'gt-studio-locked-paint-preview');
  expect(await saved(page, 'skyline-rush-car-paints')).toEqual({ 'crimson-gt': 'aurora' });

  await page.locator('#garage-close').click();
  await expect(page.locator('#garage-screen')).toBeHidden();
  await expect.poll(() => paintHex(page)).toEqual({ model: 'crimson-gt', glb: 'a9c5a0', proc: 'a9c5a0' });
  await page.locator('#garage-button').click();
  await page.locator('#garage-studio-open').click();
  await openGarageSection(page, 'paints');
  await page.locator('#garage-restore-default').click();
  await expect.poll(studioPaint).toBe(FACTORY_RED);
  expect(await saved(page, 'skyline-rush-car-paints')).toEqual({ 'crimson-gt': 'crimson' });
  expect(errors).toEqual([]);
});

test('every shared paint previews on the GT', async ({ gameplayPage: page, gameplayURL }) => {
  test.setTimeout(ciTimeout(90000));
  await prepare(page, gameplayURL, { quality: 'low', storage: GT });
  await page.locator('#garage-button').click();
  await useGarageRoadView(page);
  await modelReady(page);
  await openGarageSection(page, 'paints');
  for (const [id, paint] of Object.entries(PAINTS)) {
    await page.locator(`[data-paint="${id}"]`).click();
    await expect.poll(async () => (await paintHex(page)).glb, { message: id }).toBe(paint.paint.slice(1));
  }
});

test('a save from before cars existed loads as the Roadster with its paint', async ({ gameplayPage: page, gameplayURL }) => {
  const { requests, errors } = await prepare(page, gameplayURL, { storage: { 'skyline-rush-stars': { coast: 3 }, 'skyline-rush-paint': 'aurora' } });
  await page.locator('#garage-button').click();
  await expect(carButton(page, 'roadster')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-paint="aurora"]')).toHaveAttribute('data-state', 'equipped');
  await expect.poll(async () => (await paintHex(page)).proc).toBe(PAINTS.aurora.paint.slice(1));
  await expect.poll(() => paintHex(page)).toMatchObject({ model: 'roadster2', glb: PAINTS.aurora.paint.slice(1) });
  expect(requests).toEqual(['/models/cars/roadster2/roadster2.glb']);
  expect(await saved(page, 'skyline-rush-car')).toBeNull();
  expect(errors).toEqual([]);
});

test('legacy graphics URL keeps the equipped Crimson GT and follows the Garage car picker', async ({ gameplayPage: page, gameplayURL }) => {
  const dressedAs = () => dressed(page);
  test.setTimeout(ciTimeout(90000));
  const { requests, errors } = await prepare(page, `${gameplayURL}?3d=1&model=roadster&look=3d`, { quality: 'low', storage: GT });
  await modelReady(page);
  await expect.poll(dressedAs).toBe('crimson-gt');
  expect(requests).toEqual(['/models/cars/crimson-gt/crimson-gt-low.glb']); // settled: the dressed model was polled above
  await page.locator('#garage-button').click();
  await useGarageRoadView(page);
  await carButton(page, 'roadster').click();
  await expect.poll(dressedAs).toBe('roadster2');
  await carButton(page, 'crimson-gt').click();
  await expect.poll(dressedAs).toBe('crimson-gt');
  await page.locator('#garage-close').click();
  await expect.poll(() => instances(page)).toEqual({ home: expect.any(String) });
  await clickLobbyOption(page, '[data-upcoming-track="dune-tempest"]');
  await expect.poll(() => instances(page)).toEqual({ showcase: expect.any(String) });
  expect(requests).toEqual(['/models/cars/crimson-gt/crimson-gt-low.glb', '/models/cars/roadster2/roadster2-low.glb']);
  expect(errors).toEqual([]);
});

test('Preview Studio frames the Crimson GT from the front, side and rear', async ({ gameplayPage: page, gameplayURL }) => {
  await prepare(page, gameplayURL, { storage: GT });
  await page.locator('#garage-button').click();
  await modelReady(page);
  await page.locator('#garage-studio-open').click();
  await expect.poll(async () => (await instances(page)).studio ?? null).not.toBeNull();
  for (const angle of ['front', 'side', 'rear', 'cinematic']) {
    await chooseGarageAngle(page, angle);
    await expect(page.locator('#garage-preview')).toHaveAttribute('data-car-in-frame', 'true');
    await attach(page, `gt-studio-${angle}`);
  }
});

test('race: the equipped GT dresses Home and carries into the race with the rear-port VFX on its nozzles', async ({ gameplayPage: page, gameplayURL }) => {
  test.setTimeout(ciTimeout(90000));
  const { requests, errors } = await prepare(page, gameplayURL, { storage: GT });
  await modelReady(page);
  await expect.poll(() => instances(page)).toEqual({ home: expect.any(String) });
  expect(requests).toEqual(['/models/cars/crimson-gt/crimson-gt.glb']);
  await attach(page, 'gt-home');
  await page.locator('#start-button').click();
  await expect(page.locator('#race-status')).toHaveText('RACING', { timeout: ciTimeout(15000) });
  expect(await glbRoots(page)).toBe(1);
  const raceScale = await page.evaluate(() => window.gameScene.player.children.find(c => c.userData.garageModel).scale.toArray());
  expect(raceScale.map(v => v.toFixed(4)), 'the race GT is measured to the Roadster size').toEqual((await scaleOf()).map(v => v.toFixed(4)));
  const nozzles = await page.evaluate(() => {
    const car = window.gameScene.player;
    return [1, 2, 3, 4].map(i => car.worldToLocal(car.getObjectByName(`nozzle_rear_0${i}`).getWorldPosition(car.position.clone())).toArray().map(v => Math.round(v * 1e3) / 1e3));
  });
  expect(nozzles).toEqual(await Promise.all(REAR_PORT_X.map(x => shown([x, ...NOZZLE]))));
  const ports = await page.evaluate(() => window.gameScene.player.getObjectByName('Rear ports').position.toArray().map(v => Math.round(v * 1e3) / 1e3 + 0)); // + 0: a rounded -0 is 0
  const port = [REAR_PORT_X[0], 0.64, 2.39], nozzle = [REAR_PORT_X[0], ...NOZZLE];
  expect(ports, 'the rear-port VFX moved onto the nozzles').toEqual(nozzle.map((v, axis) => Math.round((v * gtScale[axis] - port[axis]) * 1e3) / 1e3 + 0));
  const before = await programs(page);
  const wheel = () => page.evaluate(() => window.gameScene.player.getObjectByName('wheel_fl_spin').quaternion.toArray().join());
  const parked = await wheel();
  await expect.poll(wheel, { message: 'the rig spins the GT wheels' }).not.toBe(parked);
  await page.waitForTimeout(ciTimeout(1500)); // a moment of driving for the capture
  await attach(page, 'gt-race');
  expect(await programs(page), 'no shader compiled while driving').toBe(before);
  expect((await paintHex(page)).glb).toBe(FACTORY_RED);
  expect(errors).toEqual([]);
});

/** Car root, chase camera and tyre contact height on the Coast grid, held in the countdown: no input, no speed, the same for every run. */
async function gridPose(page, url, storage = {}) {
  // Medium loads the same high-detail car GLB with a smaller scenery budget.
  const { errors } = await prepare(page, url, { quality: 'medium', storage });
  await expect.poll(() => dressed(page), { timeout: ciTimeout(20000) }).toBe(storage['skyline-rush-car'] ? 'crimson-gt' : 'roadster2');
  const start = page.locator('#start-button');
  await start.click();
  await expect(page.locator('body')).toHaveAttribute('data-phase', 'countdown');
  await expect.poll(() => page.evaluate(() => {
    const { race } = window.gameplay;
    return race.countdown > 1e5 && race.elapsed === 0;
  })).toBe(true);
  const read = () => page.evaluate(async () => {
    await new Promise(requestAnimationFrame);
    const { player, camera } = window.gameScene, round = v => Math.round(v * 1e3) / 1e3 + 0;
    player.updateWorldMatrix(true, true);
    const carInverse = player.matrixWorld.clone().invert();
    const meshInCar = carInverse.clone();
    const vertex = player.position.clone();
    const lowest = root => { // tyre surface in car space, independent of the spin of the rim's bounding box
      let y = Infinity;
      root.traverse(mesh => {
        if (!mesh.isMesh) return;
        meshInCar.multiplyMatrices(carInverse, mesh.matrixWorld);
        const positions = mesh.geometry.getAttribute('position');
        for (let i = 0; i < positions.count; i++) y = Math.min(y, vertex.fromBufferAttribute(positions, i).applyMatrix4(meshInCar).y);
      });
      return round(y);
    };
    const glb = ["fl", "fr", "rl", "rr"].map(w => player.getObjectByName(`wheel_${w}_tire`)).filter(Boolean); // every car GLB names its tyre `wheel_<corner>_tire` (only the GT has `_axle`)
    return {
      car: [...player.position.toArray(), ...player.quaternion.toArray()].map(round),
      camera: [...camera.position.toArray(), ...camera.quaternion.toArray(), camera.fov].map(round),
      wheelPivots: player.userData.wheels.map(wheel => wheel.position.toArray().map(round)), glbTyres: glb.map(lowest),
    };
  });
  let last = ''; // the car pitch and the chase camera ease onto the grid: wait until two reads half a second apart agree
  await expect.poll(async () => { const now = JSON.stringify(await read()), settled = now === last; last = now; return settled; }, { intervals: [500], timeout: ciTimeout(20000) }).toBe(true);
  expect(errors).toEqual([]);
  return JSON.parse(last);
}

test('the GT stands on the road and under the chase camera exactly like the Roadster', async ({ gameplayURL, browser, viewport, deviceScaleFactor }) => {
  test.setTimeout(ciTimeout(120000));
  // Compare both cars with the same canvas size, one renderer at a time on a CPU-only runner.
  const sample = async (storage, shot = '') => {
    const page = await browser.newPage({ viewport, deviceScaleFactor });
    try {
      // Arm the countdown at the real START boundary, after the asynchronous pack preflight.
      await captureHooks(page, [['raceSelect.rememberTrack(race.trackId);', 'raceSelect.rememberTrack(race.trackId); race.countdown = 1e6;']]);
      const pose = await gridPose(page, gameplayURL, storage);
      if (shot) await attach(page, shot);
      return pose;
    } finally {
      await page.close();
    }
  };
  const gt = await sample(GT, 'gt-grid');
  const roadster = await sample();
  expect(roadster.glbTyres).toHaveLength(4);
  expect(gt.car, 'car root: the collision box and the road frame hang on it').toEqual(roadster.car);
  gt.camera.forEach((value, index) => expect(value, `chase camera component ${index}`).toBeCloseTo(roadster.camera[index], 2));
  expect(gt.wheelPivots, 'the shared procedural wheel pivots').toEqual(roadster.wheelPivots);
  expect(gt.glbTyres).toHaveLength(4);
  // Use the shipped GLBs' ground clearance contract even when their hidden procedural rig has a different tyre profile.
  for (const [model, tyres] of [['Roadster', roadster.glbTyres], ['GT', gt.glbTyres]]) {
    for (const [wheel, y] of tyres.entries()) {
      expect(y, `${model} tyre ${wheel} stays above the road plane`).toBeGreaterThanOrEqual(0);
      expect(y, `${model} tyre ${wheel} stays within the ground contact tolerance`).toBeLessThan(0.05);
    }
  }
  gt.glbTyres.forEach((y, i) => {
    expect(Math.abs(y - roadster.glbTyres[i]), `GT tyre ${i} matches the Roadster's contact height within 1 cm`).toBeLessThanOrEqual(0.01);
  });
});

/** GLB rig nodes next to the procedural parts they follow, in the Garage (src/garage-model-rig.ts). */
const wingRig = page => page.evaluate(() => {
  const car = window.gameScene.player, wing = car.userData.wing, glb = name => car.getObjectByName(name);
  const trs = o => [...o.position.toArray(), ...o.quaternion.toArray()].map(v => Math.round(v * 1e4) / 1e4 + 0);
  const blade = glb('wing_blade'), q = blade.getWorldQuaternion(blade.quaternion.clone());
  let folded = 0; // meshes that turn away from the blade (the Roadster's tips fold 60 degrees; the GT's endplates must not)
  blade.traverse(o => { if (o.isMesh && o.getWorldQuaternion(q.clone()).angleTo(q) > 1e-3) folded++; });
  return {
    wing: [trs(glb('wing')), trs(wing)], blade: [trs(blade), trs(wing.userData.blade)], folded,
    fans: glb('lift_fans').visible, jets: car.userData.jets.visible,
    hinge: car.worldToLocal(blade.getWorldPosition(car.position.clone())).toArray().map(v => Math.round(v * 1e3) / 1e3 + 0),
    rear: Math.round(car.worldToLocal(blade.localToWorld(car.position.clone().set(0, -0.03, 0.36))).y * 1e3) / 1e3, // trailing edge height
  };
});

test('the GT wing rests stowed, tilts and raises with the procedural wing, and the lift fans follow the jets', async ({ gameplayPage: page, gameplayURL }) => {
  test.setTimeout(ciTimeout(75_000)); // Three genuine WebGL screenshots on software runners.
  const { errors } = await prepare(page, gameplayURL, { storage: GT });
  await page.locator('#garage-button').click();
  await useGarageRoadView(page);
  await modelReady(page);
  const follows = rig => JSON.stringify(rig.wing[0]) === JSON.stringify(rig.wing[1]) && JSON.stringify(rig.blade[0]) === JSON.stringify(rig.blade[1]);
  // The wing eases down as the Garage opens: wait for the rest height, not only for the GLB to follow.
  await expect.poll(async () => { const rig = await wingRig(page); return rig.wing[0][1] === 1.08 && follows(rig); }, { timeout: ciTimeout(10000) }).toBe(true);
  const rest = await wingRig(page); // settled: polled above
  expect(rest.wing[0].slice(0, 3), 'the contract pivot').toEqual([0, 1.08, 2.25]);
  expect(rest.hinge, 'stowed: the leading edge lies just above the tail deck').toEqual(await shown([0, 0.86, 1.63]));
  expect(rest.rear, 'stowed: the blade lies flat').toBeCloseTo((await shown([0, 0.83, 0]))[1], 2);
  expect([rest.fans, rest.jets]).toEqual([false, false]);
  await attach(page, 'gt-wing-stowed');

  await page.locator('#garage-wing').click();
  await expect(page.locator('#garage-preview')).toHaveAttribute('data-garage-wing', 'true');
  await expect.poll(async () => { const rig = await wingRig(page); return rig.blade[0][3] !== 0 && follows(rig); }, { timeout: ciTimeout(10000) }).toBe(true);
  const tilted = await wingRig(page); // settled: polled above
  expect(tilted.folded, 'endplates stay on the tilted blade').toBe(0);
  expect(tilted.hinge, 'tilt: the leading edge stays on the deck').toEqual(rest.hinge);
  expect(tilted.rear, 'tilt: the trailing edge swings up, clear of the tail').toBeGreaterThan(rest.rear + 0.15);
  await attach(page, 'gt-wing-tilted');

  await page.locator('button[data-garage-mode="flight"]').click();
  await expect(page.locator('#garage-preview')).toHaveAttribute('data-garage-mode', 'flight');
  await expect.poll(async () => { const rig = await wingRig(page); return rig.wing[0][1] === 1.24 && follows(rig) && rig.fans && rig.jets; }, { timeout: ciTimeout(10000) }).toBe(true);
  const raised = await wingRig(page); // settled: polled above
  expect(raised.hinge, 'raised: one raise travel (.16) above the stowed hinge').toEqual(await shown([0, 1.02, 1.63]));
  expect(raised.folded, 'endplates stay on the raised blade').toBe(0);
  await attach(page, 'gt-wing-raised');
  expect(errors).toEqual([]);
});

// One test per category: the whole catalog in one CPU-rendered page outgrew its budget on CI (run 44736477255).
for (const category of SKIN_CATEGORIES) test(`every Garage ${category} skin previews on the Crimson GT`, async ({ gameplayPage: page, gameplayURL }) => {
  test.setTimeout(ciTimeout(120000));
  // A drift-trail click opens the live drift preview, a second WebGL renderer; still frames keep both off CI's CPU.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  // CPU WebGL can starve the real fetch/decode deadlines while the initial scene loads.
  // Keep asserting the actual GT GLB; timeout/fallback behavior is tested separately.
  if (process.env.CI) await widenModelDeadline(page, true);
  const { errors } = await prepare(page, gameplayURL, { storage: GT });
  await page.locator('#garage-button').click();
  await modelReady(page);
  for (const { id } of GARAGE_SKINS.filter(skin => skin.category === category)) {
    await openGarageSection(page, 'effects');
    await page.locator(`[data-skin="${id}"] .garage-skin-preview-hitarea`).click();
    await expect(page.locator('#garage-preview'), id).toHaveAttribute(`data-skin-preview-${category}`, id);
    if (process.env.CRIMSON_GT_SHOTS) await attach(page, `gt-skin-${id}`); // local review sheet: every skin on the GT
  }
  expect(await glbRoots(page)).toBe(1); // still the GT under the last skin
  await attach(page, `gt-garage-skins-${category}`);
  expect(errors).toEqual([]);
});

test('keyboard: Tab walks the cars in catalog order, Enter equips the focused car, and the Paints section is keyboard accessible', async ({ gameplayPage: page, gameplayURL }) => {
  const { errors } = await prepare(page, gameplayURL, { storage: OWNED_GT });
  await page.locator('#garage-button').click();
  await carButton(page, 'roadster').focus();
  await page.keyboard.press('Tab');
  await expect(carButton(page, 'crimson-gt')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(carButton(page, 'crimson-gt')).toHaveAttribute('aria-pressed', 'true');
  await modelReady(page);
  await expect(carButton(page, 'crimson-gt'), 'equipping keeps the focus on the picked car').toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(carButton(page, 'roadster')).toBeFocused();
  const paints = page.locator('[data-garage-section="paints"]');
  await paints.focus();
  await page.keyboard.press('Enter');
  await expect(paints).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-paint="pearl"]')).toBeVisible();
  await expect(carButton(page, 'crimson-gt')).toBeHidden();
  expect(errors).toEqual([]);
});

test('low quality loads only the GT low LOD', async ({ gameplayPage: page, gameplayURL }) => {
  const { requests, errors } = await prepare(page, gameplayURL, { quality: 'low', storage: GT });
  await modelReady(page);
  expect(requests).toEqual(['/models/cars/crimson-gt/crimson-gt-low.glb']);
  await expect.poll(() => page.evaluate(() => ['body', 'wheel_fl_spin', 'wing_blade', 'thruster_04'].every(n => window.gameScene.player.getObjectByName(n)))).toBe(true);
  expect(errors).toEqual([]);
});

test('a missing GT GLB falls back to the procedural car', async ({ gameplayPage: page, gameplayURL }) => {
  await page.route(GLB, route => route.fulfill({ status: 404, body: '' }));
  const { errors } = await prepare(page, gameplayURL, { quality: 'low', storage: GT });
  await expect(world(page)).toHaveAttribute('data-garage-model', 'fallback:missing', { timeout: ciTimeout(15000) });
  expect(await glbRoots(page)).toBe(0);
  expect(errors).toEqual([]);
});

// Since 556d163c the starting grid waits for the equipped car (race-hud 'loading'), so a race cannot begin before the GLB
// arrives; a GLB landing after GO is covered by tests/garage-model.test.js (*not attached mid-race*).
test('the starting grid waits for the GT, then races dressed in it and compiles nothing while driving; the GT stays worn after a restart', async ({ gameplayPage: page, gameplayURL }) => {
  test.setTimeout(ciTimeout(90000));
  let arrive;
  const held = new Promise(resolve => { arrive = resolve; });
  await widenModelDeadline(page); // the held GLB must not race the loader's 15 s deadline on a slow runner
  await page.route(GLB, async route => { await held; await route.continue(); });
  const { requests, errors } = await prepare(page, gameplayURL, { quality: 'low', storage: GT });
  await page.locator('#start-button').click();
  await page.evaluate(() => { window.gameplay.race.countdown = .01; });
  await expect(page.locator('#countdown')).toHaveAttribute('data-step', 'loading', { timeout: ciTimeout(15000) });
  await expect(page.locator('#race-status')).toHaveText('COUNTDOWN'); // the grid is held while the GLB is outstanding
  expect(requests).toEqual(['/models/cars/crimson-gt/crimson-gt-low.glb']); // settled: the request is what the route holds
  arrive();
  await expect(page.locator('#race-status')).toHaveText('RACING', { timeout: ciTimeout(20000) });
  await expect.poll(() => glbRoots(page), { message: 'the GT dresses the car before GO' }).toBe(1);
  await modelReady(page);
  const before = await programs(page);
  await page.waitForTimeout(ciTimeout(1500)); // a moment of driving
  expect(await programs(page), 'no shader compiled while driving').toBe(before);
  expect(await glbRoots(page), 'the car never swaps during a race').toBe(1);
  await page.locator('#pause-button').click();
  await page.locator('#restart-button').click();
  await expect.poll(() => glbRoots(page), { timeout: ciTimeout(15000), message: 'back on the grid, the GT is worn' }).toBe(1);
  expect(errors).toEqual([]);
});

for (const [name, viewport] of [['phone portrait', { width: 390, height: 844 }], ['phone landscape', { width: 844, height: 390 }]]) {
  test.describe(name, () => {
    test.use({ viewport, isMobile: true, hasTouch: true, locale: 'zh-TW' });
    test('the car picker is reachable by touch, in Traditional Chinese, and equips the GT', async ({ gameplayPage: page, gameplayURL }) => {
      const { requests, errors } = await prepare(page, gameplayURL, { storage: OWNED_GT });
      await openGarage(page, 'tap');
      const gt = carButton(page, 'crimson-gt');
      await gt.scrollIntoViewIfNeeded();
      await expect(gt).toContainText('夜鋒 GT');
      await expect(carButton(page, 'roadster')).toHaveAccessibleName('天航 R2');
      await expect(carButton(page, 'roadster')).toContainText('使用中');
      const box = await gt.boundingBox();
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
      // The default portrait showroom can render a different host from the road player.
      // Read the active composition, and wait for the new GLB rather than generic model readiness.
      const displayedCars = () => page.evaluate(() => {
        const { scene } = window.gameScene.composer.passes[0];
        const cars = [];
        scene.traverseVisible(car => {
          if (!car.userData.garageModel) return;
          const body = car.getObjectByName('body');
          cars.push({
            model: car.userData.garageModel,
            glb: body?.material.color.getHexString() ?? null,
            proc: car.parent?.userData.body?.material.color.getHexString() ?? null,
          });
        });
        return cars;
      });
      await expect.poll(displayedCars, { timeout: ciTimeout(20000) }).toEqual([
        { model: 'roadster2', glb: 'e6e9e7', proc: 'e6e9e7' },
      ]);
      await gt.tap();
      await expect(gt).toHaveAttribute('aria-pressed', 'true');
      await expect.poll(displayedCars, { timeout: ciTimeout(20000) }).toEqual([
        { model: 'crimson-gt', glb: 'e6e9e7', proc: 'e6e9e7' },
      ]);
      expect(requests).toContain('/models/cars/crimson-gt/crimson-gt.glb');
      await expect(page.locator('[data-paint="crimson"]')).toContainText('深紅');
      await attach(page, `gt-garage-${name.replace(' ', '-')}`);
      expect(errors).toEqual([]);
    });
  });
}

for (const viewport of [{ width: 390, height: 844 }, { width: 844, height: 390 }, { width: 1440, height: 900 }]) {
  test.describe(`car picker ${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport });
    test('each car has a distinct, fully visible 3x thumbnail and a caption', async ({ gameplayPage: page, gameplayURL }) => {
      await prepare(page, gameplayURL);
      await openGarage(page);
      for (const id of ['roadster', 'crimson-gt']) {
        const button = carButton(page, id);
        const image = button.locator('img[src*="/car-picker/"]');
        await expect(image).toHaveAttribute('src', new RegExp(`/car-picker/${id}@3x\\.webp$`));
        await expect(image).toHaveJSProperty('naturalWidth', 432);
        await expect(image).toHaveJSProperty('naturalHeight', 198);
        const bounds = await button.evaluate(card => {
          const img = card.querySelector('img[src*="/car-picker/"]');
          const image = img.getBoundingClientRect();
          const name = card.querySelector('.garage-car-name').getBoundingClientRect();
          const { left, right, height, bottom } = card.getBoundingClientRect();
          const canvas = Object.assign(document.createElement('canvas'), { width: img.naturalWidth, height: img.naturalHeight });
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0);
          const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
          let clipped = 0;
          let minX = canvas.width, maxX = -1;
          for (let y = 0; y < canvas.height; y++) {
            for (let x = 0; x < canvas.width; x++) {
              if (data[4 * (y * canvas.width + x) + 3] <= 16) continue;
              minX = Math.min(minX, x);
              maxX = Math.max(maxX, x);
              if (x >= 4 && y >= 4 && x < canvas.width - 4 && y < canvas.height - 4) continue;
              clipped++;
            }
          }
          return { left, right, height, imageLeft: image.left, imageRight: image.right,
            imageWidth: image.width, imageBottom: image.bottom, nameTop: name.top, nameLeft: name.left,
            nameRight: name.right, nameBottom: name.bottom, cardBottom: bottom, clipped,
            artFill: (maxX - minX + 1) / canvas.width };
        });
        expect(bounds.clipped).toBe(0);
        expect(bounds.artFill).toBeGreaterThanOrEqual(0.9);
        expect(bounds.height).toBeGreaterThanOrEqual(44);
        expect(bounds.left).toBeGreaterThanOrEqual(0);
        expect(bounds.right).toBeLessThanOrEqual(viewport.width);
        expect(bounds.imageLeft).toBeGreaterThanOrEqual(bounds.left + 8);
        expect(bounds.imageRight).toBeLessThanOrEqual(bounds.right - 8);
        expect(bounds.imageWidth).toBeGreaterThan(0);
        expect(bounds.imageWidth).toBeLessThanOrEqual(144);
        if (viewport.width < 900) {
          // The current phone picker reserves a row under the full thumbnail.
          expect(bounds.nameTop).toBeGreaterThanOrEqual(bounds.imageBottom);
          expect(bounds.nameLeft).toBeGreaterThanOrEqual(bounds.left + 3);
          expect(bounds.nameRight).toBeLessThanOrEqual(bounds.right - 3);
          expect(bounds.nameBottom).toBeLessThanOrEqual(bounds.cardBottom - 1);
        } else {
          expect(bounds.nameLeft).toBeGreaterThanOrEqual(bounds.imageRight);
        }
      }
      await attach(page, `car-picker-${viewport.width}x${viewport.height}`);
    });

    test('the car in use stays distinguishable in the compact and full pickers', async ({ gameplayPage: page, gameplayURL }) => {
      const compactPicker = viewport.width < 900;
      await prepare(page, gameplayURL, { storage: OWNED_GT });
      await openGarage(page);
      const look = id => carButton(page, id).evaluate(card => {
        const style = getComputedStyle(card), pill = card.querySelector('.garage-car-badge'), pillStyle = getComputedStyle(pill);
        return { frame: style.borderTopColor, glow: style.boxShadow, height: card.getBoundingClientRect().height,
          width: card.getBoundingClientRect().width,
          pillShown: pillStyle.visibility === 'visible' && pill.getBoundingClientRect().width > 0,
          pillFilled: pillStyle.backgroundImage !== 'none', pillText: pill.textContent.trim() };
      });
      for (const [inUse, other] of [['crimson-gt', 'roadster'], ['roadster', 'crimson-gt']]) {
        await carButton(page, inUse).click();
        await expect(carButton(page, inUse)).toHaveAttribute('aria-pressed', 'true');
        await expect(carButton(page, other)).toHaveAttribute('aria-pressed', 'false');
        // The frame colour and glow ease in: poll until they settle on the selected look.
        await expect.poll(async () => { const [on, off] = [await look(inUse), await look(other)]; return on.frame !== off.frame && on.glow !== off.glow; }).toBe(true);
        const [on, off] = [await look(inUse), await look(other)];
        await expect(carButton(page, inUse)).toHaveAttribute('data-car-equipped', 'true');
        await expect(carButton(page, other)).toHaveAttribute('data-car-equipped', 'false');
        // The compact picker trades the spare pill row for a larger car thumbnail.
        expect([on.pillShown, off.pillShown]).toEqual([!compactPicker, !compactPicker]);
        if (!compactPicker) {
          expect([on.pillFilled, off.pillFilled]).toEqual([true, false]);
          expect(on.pillText).not.toBe(off.pillText);
        }
        expect(on.height).toBe(off.height);
        expect(on.height).toBeGreaterThanOrEqual(44);
        expect(Math.min(on.width, off.width)).toBeGreaterThanOrEqual(44);
      }
      await attach(page, `car-picker-selected-${viewport.width}x${viewport.height}`);
    });
  });
}

// Deep Crimson uses the shared 960×510 artwork and the collection’s responsive tile layout.
for (const viewport of [{ width: 390, height: 844 }, { width: 844, height: 390 }, { width: 1440, height: 900 }]) {
  test.describe(`Deep Crimson card ${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport });
    test('the shared Deep Crimson card is native 3x, opaque, and uses the same layout as the paint collection', async ({ gameplayPage: page, gameplayURL }) => {
      const { errors } = await prepare(page, gameplayURL, { storage: GT });
      await openGarage(page);
      await openGarageSection(page, 'paints');
      const button = page.locator('#garage-screen [data-paint="crimson"]');
      await button.scrollIntoViewIfNeeded();
      const image = button.locator('img.garage-paint-image');
      await expect(image).toBeVisible();
      await expect(image).toHaveAttribute('src', /paint-cards\/crimson@3x\.webp$/);
      await expect(image).toHaveJSProperty('naturalWidth', 960);
      await expect(image).toHaveJSProperty('naturalHeight', 510);
      const facts = await page.evaluate(() => {
        const rect = selector => { const { left, top, right, bottom, width, height } = document.querySelector(selector).getBoundingClientRect(); return { left, top, right, bottom, width, height }; };
        const img = document.querySelector('[data-paint="crimson"] img.garage-paint-image');
        const canvas = Object.assign(document.createElement('canvas'), { width: img.naturalWidth, height: img.naturalHeight });
        const context = canvas.getContext('2d');
        context.drawImage(img, 0, 0);
        const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
        let minAlpha = 255, red = 0;
        for (let i = 0; i < data.length; i += 4) {
          minAlpha = Math.min(minAlpha, data[i + 3]);
          if (data[i] > 90 && data[i] > 2.5 * data[i + 1] && data[i] > 2.5 * data[i + 2]) red++;
        }
        return {
          minAlpha, redShare: red / (data.length / 4),
          image: rect('[data-paint="crimson"] img.garage-paint-image'), preview: rect('[data-paint="crimson"] .garage-paint-preview'),
          button: rect('[data-paint="crimson"]'), name: rect('[data-paint="crimson"] .garage-paint-name'),
          pearl: rect('[data-paint="pearl"] .garage-paint-preview'), pearlButton: rect('[data-paint="pearl"]'),
          meta: rect('[data-paint="crimson"] .garage-paint-meta'), pearlMeta: rect('[data-paint="pearl"] .garage-paint-meta'),
        };
      });
      expect(facts.minAlpha, 'full-bleed card, no transparent edge').toBe(255);
      expect(facts.redShare, 'Deep Crimson covers a visible portion of the card').toBeGreaterThan(0.1);
      expect(Math.abs(facts.image.width - facts.preview.width)).toBeLessThan(1);
      expect(Math.abs(facts.image.height - facts.preview.height)).toBeLessThan(1);
      expect(Math.abs(facts.preview.width - facts.pearl.width), 'same frame as the paint cards').toBeLessThan(1);
      if (viewport.width >= 980) {
        // In the stacked square tiles, long captions can legitimately take another line.
        // Check equal outer tiles and the complete art/caption stack, not equal art heights.
        expect(Math.abs(facts.button.width - facts.pearlButton.width)).toBeLessThan(1);
        for (const [card, art, meta] of [[facts.button, facts.preview, facts.meta], [facts.pearlButton, facts.pearl, facts.pearlMeta]]) {
          expect(Math.abs(card.height - card.width)).toBeLessThan(1);
          expect(art.height).toBeGreaterThan(0);
          expect(meta.top).toBeGreaterThanOrEqual(art.bottom - .5);
          expect(meta.bottom).toBeLessThanOrEqual(card.bottom + .5);
        }
      } else {
        expect(Math.abs(facts.preview.height - facts.pearl.height)).toBeLessThan(1);
      }
      expect(facts.preview.left).toBeGreaterThanOrEqual(facts.button.left);
      expect(facts.preview.right).toBeLessThanOrEqual(facts.button.right);
      expect(facts.name.top, 'the name sits below the artwork').toBeGreaterThanOrEqual(facts.image.bottom);
      expect(facts.button.left).toBeGreaterThanOrEqual(0);
      expect(facts.button.right).toBeLessThanOrEqual(viewport.width);
      await attach(page, `gt-factory-card-${viewport.width}x${viewport.height}`);
      expect(errors).toEqual([]);
    });
  });
}

test('Garage airflow previews and equipped styles follow Crimson GT onto Coming Soon tracks', async ({ gameplayPage: page, gameplayURL }) => {
  test.setTimeout(ciTimeout(90000));
  const { errors } = await prepare(page, gameplayURL, { storage: GT });
  await modelReady(page);
  await expect.poll(() => instances(page)).toEqual({ home: expect.any(String) });
  await clickLobbyOption(page, '[data-upcoming-track="dune-tempest"]');
  const style = () => page.evaluate(() => {
    const { composer } = window.gameScene;
    const flow = composer.passes.find(pass => pass.scene?.isScene)?.scene.getObjectByName('Airflow showcase')?.children[0];
    const model = flow?.parent.parent.children.find(part => part.userData.garageModel)?.userData.garageModel;
    return [model, flow?.material.uniforms.skinPattern.value];
  });
  await expect.poll(style, { timeout: ciTimeout(20000) }).toEqual(['crimson-gt', 0]);
  await page.locator('#garage-button').click();
  for (const [pattern, id] of ['airflow-basic', 'airflow-slipstream', 'airflow-vortex', 'airflow-prism'].entries()) {
    await openGarageSection(page, 'effects');
    await page.locator(`[data-skin="${id}"] .garage-skin-preview-hitarea`).click();
    await expect.poll(style).toEqual(['crimson-gt', pattern]);
  }
  await page.locator('#garage-close').click();
  await expect.poll(style).toEqual(['crimson-gt', 0]);

  await page.locator('#garage-button').click();
  await openGarageSection(page, 'effects');
  await page.locator('[data-skin="airflow-vortex"] .garage-skin-preview-hitarea').click();
  await page.locator('[data-skin="airflow-vortex"] .garage-skin-action').click();
  await page.locator('#garage-close').click();
  await expect.poll(style).toEqual(['crimson-gt', 2]);
  await clickLobbyOption(page, '[data-upcoming-track="monsoon-ruins"]');
  await expect.poll(style, { timeout: ciTimeout(20000) }).toEqual(['crimson-gt', 2]);
  expect(errors).toEqual([]);
});
