import { expect } from '@playwright/test';
import { test, captureHooks, widenModelDeadline } from './helpers/gameplay-browser.js';
import { ciTimeout } from './helpers/ci.js';
import { openGarage, waitForHome } from './helpers/test.js';
import { openGarageSection } from './helpers/garage-browser.js';
import { chooseGarageAngle } from './helpers/garage-angle.js';
import { finishProfiles } from './helpers/wheel-rim-glb.js';
import { createWave3LocalDemo } from '../src/wave3-local-demo.ts';
import { encodeWave3DemoCheckpoint } from '../src/wave3-demo-storage.ts';
import { WHEEL_RIMS } from '../src/wheel-rim-catalog.ts';

test.use({ gameplayViteConfig: { define: { __SOLAR_VORTEX_GT_ENABLED__: 'true' } } });

const KEY = 'skyline-rush-wave3-demo:v1:guest';
const readSave = page => page.evaluate(key => JSON.parse(localStorage.getItem(key)).snapshot, KEY);
const world = page => page.locator('#world');
const wheelsOn = (page, root) => page.evaluate(target => {
  const game = window.gameScene;
  const tree = target === 'race' ? game.player : game.composer.passes[0].scene;
  const rims = [];
  tree.traverse(node => {
    if (node.name === 'custom_wheel_rim') rims.push([
      node.parent.name, node.geometry.uuid, node.parent.rotation.x,
      node.material.roughness, node.material.metalness, node.material.uuid,
    ]);
  });
  return rims.sort();
}, root);
const setup = async (page, url, q, owned = [], car = 'roadster', equipped = {}) => {
  const demo = createWave3LocalDemo(), original = demo.getCheckpoint();
  const funded = { ...original.snapshot, demoEconomy: { coins: 2200, diamonds: 7, firstFinishes: [] },
    demoInventory: owned, equippedWheelRims: equipped };
  demo.restoreCheckpoint({ ...original, snapshot: funded });
  const raw = encodeWave3DemoCheckpoint(demo.getCheckpoint(), Date.now());
  await captureHooks(page);
  await widenModelDeadline(page, true);
  await page.addInitScript(({ key, raw, quality, car }) => {
    localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality, enabled: true, comfortable: true }));
    if (localStorage.getItem(key) === null) {
      localStorage.setItem(key, raw);
      localStorage.setItem('skyline-rush-car', JSON.stringify(car));
      // Seed ordinary access: Vantaire's trial, or the Career unlock for Riftfin and Cyan.
      if (car === 'crimson-gt') localStorage.setItem('skyline-rush-gt-trial-started-at', JSON.stringify(Date.now() - 1000));
      if (car === 'riftfin-t2') localStorage.setItem('skyline-rush-stars', JSON.stringify({ coast: 3, neon: 3, canyon: 3, aurora: 3 }));
      if (car === 'cyan-widebody-gt') localStorage.setItem('skyline-rush-stars', JSON.stringify({ coast: 3, neon: 3, canyon: 3, aurora: 3, spiral: 3, taipei: 3, tokyo: 3, alpine: 3 }));
    }
  }, { key: KEY, raw, quality: q, car });
  await page.goto(url);
  if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
  await expect.poll(() => page.evaluate(() => !!window.gameScene)).toBe(true);
  await expect(page.locator('#garage-button')).toBeVisible();
};

test('wheel studio shares the Effects action face and uses restrained pointer feedback', async ({ page, gameplayURL }) => {
  test.setTimeout(ciTimeout(90_000));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await setup(page, gameplayURL, 'low', ['rim-arc-3']);
  await openGarage(page);
  await page.locator('#garage-studio-open').click();
  const panel = page.locator('[data-rim-panel="garage"]');
  await expect(panel.locator('summary')).toHaveCount(0);
  await expect(panel.locator('[data-rim-style]')).toHaveCount(6);
  const rim = panel.locator('[data-rim-style="rim-arc-3"]');
  const equip = panel.locator('[data-rim-apply="rim-arc-3"]');
  await expect(equip).toBeVisible();
  await expect(rim).toHaveAttribute('aria-pressed', 'false');
  await expect(panel.locator('[data-rim-apply="rim-fork-6"]')).toHaveCount(0);
  await rim.scrollIntoViewIfNeeded();
  const frame = () => rim.evaluate(el => getComputedStyle(el, '::before').backgroundColor);
  await page.mouse.move(1, 1);
  const idleFrame = await frame();
  expect(idleFrame).not.toBe('rgba(0, 0, 0, 0)');
  await rim.hover();
  await expect.poll(frame).not.toBe(idleFrame);
  await page.mouse.down();
  await expect(rim).toHaveCSS('outline-style', 'none');
  await expect(rim).toHaveCSS('animation-name', 'none');
  await expect(rim).toHaveCSS('opacity', '1');
  await expect.poll(() => rim.evaluate(el => getComputedStyle(el, '::after').opacity)).toBe('0.78');
  await page.mouse.up();
  await expect(rim).toHaveAttribute('aria-pressed', 'true');
  await expect(rim).toHaveCSS('animation-name', 'none');
  const face = await equip.evaluate(el => {
    const style = getComputedStyle(el);
    return [style.backgroundImage, style.fontWeight, el.offsetHeight];
  });
  expect(face[0]).toMatch(/linear-gradient/);
  expect(face[1]).toBe('800');
  expect(face[2]).toBeGreaterThanOrEqual(44);
  await equip.hover();
  await expect(equip).toHaveCSS('filter', 'brightness(1.11)');
  await panel.screenshot({ path: test.info().outputPath('wheel-studio-hover.png'), scale: 'css' });
  await equip.hover();
  await page.mouse.down();
  await expect(equip).toHaveCSS('filter', 'brightness(0.86)');
  await page.mouse.move(1, 1);
  await page.mouse.up();
  await rim.press('Tab');
  await expect(equip).toBeFocused();
  await expect(equip).toHaveCSS('outline-style', 'solid');

  await panel.locator('[data-rim-style="rim-fork-6"]').click();
  const review = panel.locator('[data-rim-review]');
  await expect(panel.locator('[data-rim-apply="rim-fork-6"]')).toHaveCount(0);
  await expect(rim.locator('..').locator('[data-rim-apply]')).toBeVisible();
  await expect(review).toHaveClass(/garage-skin-action/);
  await review.click();
  const confirm = panel.locator('[data-rim-confirm]');
  const cancel = panel.getByRole('button', { name: 'Cancel', exact: true });
  await expect(confirm).toHaveClass(/garage-skin-action/);
  await expect(cancel).toHaveClass(/garage-skin-action/);
  await expect(confirm).toBeFocused();
  await panel.screenshot({ path: test.info().outputPath('wheel-studio-confirm.png'), scale: 'css' });
  await expect(cancel).not.toHaveCSS('background-image', await confirm.evaluate(el => getComputedStyle(el).backgroundImage));
  await cancel.click();
  await expect(review).toBeFocused();
  expect((await readSave(page)).demoEconomy.coins).toBe(2200);
  await page.locator('#garage-screen [data-car="crimson-gt"]').click();
  await expect(panel.locator('[data-rim-apply]')).toHaveCount(0);
  await expect(rim).toContainText('Car locked');
  await rim.click();
  await expect(panel).toContainText('Unlock this car or start its test drive to apply.');
  expect((await readSave(page)).equippedWheelRims ?? {}).toEqual({});
});

test('Garage preview, Demo Store purchase, inspection, reload and actual race use the same rim', async ({ page, gameplayURL }) => {
  test.setTimeout(ciTimeout(100_000));
  const errors = [], requests = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', req => { if (req.url().endsWith('/wheel-rims/arc-3.glb')) requests.push(req.url()); });
  await setup(page, gameplayURL, 'low');
  await page.locator('#garage-button').click();
  await page.locator('#garage-studio-open').click();
  const garage = page.locator('[data-rim-panel="garage"]');
  const rims = garage.locator('[data-rim-style]');
  await expect(rims).toHaveCount(WHEEL_RIMS.length + 1);
  const factory = garage.locator('[data-rim-style="factory"]');
  const crescent = garage.locator('[data-rim-style="rim-arc-3"]');
  await expect(factory).toHaveAttribute('aria-pressed', 'true');
  await crescent.press('Enter');
  await expect(crescent).toHaveAttribute('aria-pressed', 'true');
  await expect(factory.locator('.rim-card-state')).toHaveText('Applied');
  await expect(world(page)).toHaveAttribute('data-wheel-rim-studio', 'rim-arc-3');
  expect(await wheelsOn(page, 'studio')).toHaveLength(4);
  const gt = page.locator('#garage-screen [data-car="crimson-gt"]');
  await gt.click();
  await expect(gt).toHaveAttribute('aria-pressed', 'true');
  await expect(crescent).toHaveAttribute('aria-pressed', 'true');
  await expect(world(page)).toHaveAttribute('data-wheel-rim-studio', 'rim-arc-3');
  await page.locator('#garage-screen [data-car="roadster"]').click();
  await expect(crescent).toHaveAttribute('aria-pressed', 'true');
  expect((await readSave(page)).equippedWheelRims).toBeUndefined();

  await openGarageSection(page, 'store');
  await page.locator('[data-rim-open-store]').click();
  const store = page.locator('[data-rim-panel="store"]');
  await store.locator('[data-rim-style="rim-arc-3"]').click();
  await store.locator('[data-rim-review]').click();
  await expect(store.locator('[data-rim-confirm]')).toBeFocused();
  await store.locator('[data-rim-confirm]').click();
  await expect(store).toContainText('Purchased. Apply');
  expect((await readSave(page)).demoEconomy).toMatchObject({ coins: 2040, diamonds: 7 });
  const apply = store.locator('[data-rim-apply="rim-arc-3"]');
  await expect(apply).toBeFocused();
  await expect(store.locator('.rim-option').filter({ has: page.locator('[data-rim-style="rim-arc-3"]') }).locator('[data-rim-apply]')).toHaveClass(/garage-skin-action/);
  await expect(store.getByRole('button', { name: 'End preview', exact: true })).toHaveCount(0);
  await apply.click();
  await expect(store).toContainText('This car will use it in races');
  await expect(world(page)).toHaveAttribute('data-wheel-rim-studio', 'rim-arc-3');
  expect((await readSave(page)).equippedWheelRims).toEqual({ roadster: 'rim-arc-3' });
  expect(requests).toHaveLength(1);
  await page.screenshot({ path: test.info().outputPath('roadster-studio-arc-3.png') });
  await page.locator('#garage-close').click();
  await expect(page.locator('#garage-screen')).toBeHidden();
  await page.reload();
  if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
  await page.locator('#start-button').click();
  await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing', { timeout: ciTimeout(30_000) });
  await expect(world(page)).toHaveAttribute('data-wheel-rim-home', 'rim-arc-3');
  const first = await wheelsOn(page, 'race');
  expect(first).toHaveLength(4);
  expect(new Set(first.map(row => row[1])).size).toBe(1);
  await page.keyboard.down('ArrowUp');
  await expect.poll(async () => (await wheelsOn(page, 'race'))[0]?.[2]).not.toBe(first[0][2]);
  await page.keyboard.up('ArrowUp');
  await page.screenshot({ path: test.info().outputPath('roadster-race-arc-3.png') });
  expect(errors).toEqual([]);
});

for (const [car, quality] of [['crimson-gt', 'high'], ['riftfin-t2', 'low']]) {
  test(`${car} previews and applies the shared styles in inspection and keeps the selection in a real race`, async ({ page, gameplayURL }) => {
    test.setTimeout(ciTimeout(100_000));
    await setup(page, gameplayURL, quality, WHEEL_RIMS.map(rim => rim.id), car);
    await page.locator('#garage-button').click();
    await page.locator('#garage-studio-open').click();
    const panel = page.locator('[data-rim-panel="garage"]');
    const capture = process.env.WHEEL_RIM_VISUAL === '1' && car === 'crimson-gt';
    const preview = page.locator('#garage-preview');
    if (capture) {
      const effects = page.locator('#garage-effects-toggle');
      if (await effects.getAttribute('aria-pressed') === 'true') await effects.click();
      await expect(effects).toHaveAttribute('aria-pressed', 'false');
      await chooseGarageAngle(page, 'side');
      await expect(preview).toHaveAttribute('data-car-in-frame', 'true');
    }
    let warmedMaterial;
    for (const { id, file, finish } of WHEEL_RIMS) {
      await panel.locator(`[data-rim-style="${id}"]`).click();
      await expect(panel.locator('[data-rim-finish] strong')).toHaveText(finish.en);
      await expect(world(page)).toHaveAttribute('data-wheel-rim-studio', id);
      const rims = await wheelsOn(page, 'studio');
      expect(rims).toHaveLength(4);
      warmedMaterial ??= rims[0][5];
      for (const rim of rims) {
        expect(rim.slice(3, 5), file).toEqual(finishProfiles.get(file));
        expect(rim[5], 'all four corners and all five styles share the warmed Studio material').toBe(warmedMaterial);
      }
      if (capture) {
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        await preview.screenshot({ path: test.info().outputPath(`crimson-gt-five-rims-${file}.png`), scale: 'css' });
      }
    }
    const programCount = () => page.evaluate(() => window.gameScene.renderer.info.programs.length);
    const warmedPrograms = await programCount();
    for (const file of ['arc-3', 'slot-8']) {
      await panel.locator(`[data-rim-style="rim-${file}"]`).click();
      await expect(world(page)).toHaveAttribute('data-wheel-rim-studio', 'rim-' + file);
      for (const rim of await wheelsOn(page, 'studio')) {
        expect(rim.slice(3, 5)).toEqual(finishProfiles.get(file));
        expect(rim[5]).toBe(warmedMaterial);
      }
      expect(await programCount()).toBe(warmedPrograms);
    }
    await panel.locator('[data-rim-apply="rim-slot-8"]').click();
    await expect(panel).toContainText('This car will use it in races');
    await page.screenshot({ path: test.info().outputPath(`${car}-studio-slot-8.png`) });
    await page.locator('#garage-close').click();
    await page.locator('#start-button').click();
    await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing', { timeout: ciTimeout(30_000) });
    await expect(world(page)).toHaveAttribute('data-wheel-rim-home', 'rim-slot-8');
    const mounted = await wheelsOn(page, 'race');
    expect(mounted).toHaveLength(4);
    for (const rim of mounted) expect(rim.slice(3, 5)).toEqual(finishProfiles.get('slot-8'));
    await page.screenshot({ path: test.info().outputPath(`${car}-race-slot-8.png`) });
  });
}

const SOLAR = 'solar-vortex-gt';
const CORNERS = ['wheel_fl_spin', 'wheel_fr_spin', 'wheel_rl_spin', 'wheel_rr_spin'];

async function solarRimDraws(page, race) {
  return page.evaluate(inRace => {
    const game = window.gameScene;
    const scene = inRace ? game?.player : game?.composer.passes[0].scene;
    let solar;
    scene?.traverse(node => { if (node.userData.garageModel === 'solar-vortex-gt' && node.visible) solar = node; });
    if (!solar) return null;
    const rims = [];
    solar.traverse(node => {
      if (node.name === 'custom_wheel_rim' && node.visible && node.isMesh) rims.push(node);
    });
    if (rims.length !== 4) return null;
    return new Promise(resolve => {
      const draws = new Set();
      const originals = rims.map(rim => rim.onBeforeRender);
      rims.forEach((rim, i) => {
        rim.onBeforeRender = function (...args) {
          draws.add(rim.parent.name);
          return originals[i].apply(this, args);
        };
      });
      requestAnimationFrame(() => requestAnimationFrame(() => {
        rims.forEach((rim, i) => { rim.onBeforeRender = originals[i]; });
        resolve({
          draws: draws.size,
          corners: rims.map(rim => rim.parent.name).sort(),
          geometry: [...new Set(rims.map(rim => rim.geometry.uuid))],
          finish: rims.map(rim => [rim.material.roughness, rim.material.metalness]),
          spin: rims.map(rim => rim.parent.rotation.x),
        });
      }));
    });
  }, race);
}

for (const { id, file } of WHEEL_RIMS) {
  test(`Solar Vortex GT renders ${id} in Garage, Inspect and a real race`, async ({ page, gameplayURL }) => {
    test.setTimeout(ciTimeout(100_000));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await setup(page, gameplayURL, 'low', [SOLAR, id], SOLAR);
    await openGarage(page);
    const garage = page.locator('#garage-screen');
    const panel = garage.locator('[data-rim-panel="garage"]');
    const card = panel.locator(`[data-rim-style="${id}"]`);
    const closeup = garage.locator('#garage-wheel-detail');
    await expect(garage.locator(`[data-car="${SOLAR}"]`)).toHaveAttribute('data-car-access', 'owned');
    await expect(garage).toHaveAttribute('data-page', 'home');
    await closeup.click();
    await card.click();
    const expected = { corners: CORNERS, finish: CORNERS.map(() => finishProfiles.get(file)) };
    const drawnRims = async (race = false) => {
      const state = await solarRimDraws(page, race);
      return state?.draws ? state : null;
    };
    await expect.poll(() => drawnRims(), { timeout: ciTimeout(20_000) }).toMatchObject(expected);
    const selected = await drawnRims();
    expect(selected.geometry).toHaveLength(1);
    expect((await readSave(page)).equippedWheelRims).toBeUndefined();

    await garage.locator('#garage-studio-open').click();
    await expect(garage).toHaveAttribute('data-page', 'studio');
    await expect(card).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => drawnRims()).toMatchObject({ ...expected, geometry: selected.geometry });
    await closeup.click();
    await expect(closeup).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => drawnRims()).toMatchObject({ ...expected, geometry: selected.geometry });

    await panel.locator(`[data-rim-apply="${id}"]`).click();
    await expect.poll(async () => (await readSave(page)).equippedWheelRims).toEqual({ [SOLAR]: id });
    await garage.locator('#garage-studio-back').click();
    await expect(garage).toHaveAttribute('data-page', 'home');
    await expect(card.locator('.rim-card-state')).toHaveText('Applied');
    await expect.poll(() => drawnRims()).toMatchObject({ ...expected, geometry: selected.geometry });
    await garage.locator('#garage-close').click();
    await expect(garage).toBeHidden();
    await page.locator('#start-button').click();
    await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing', { timeout: ciTimeout(30_000) });
    await expect(world(page)).toHaveAttribute('data-wheel-rim-home', id);
    await expect.poll(() => drawnRims(true)).toMatchObject({ ...expected, geometry: selected.geometry });
    const mounted = await drawnRims(true);
    await page.keyboard.down('ArrowUp');
    try {
      await expect.poll(async () => (await drawnRims(true))?.spin).not.toEqual(mounted.spin);
    } finally { await page.keyboard.up('ArrowUp'); }
  });
}

test('an interrupted first rim download recovers the selected GT preview without another click', async ({ page, gameplayURL }) => {
  test.setTimeout(ciTimeout(100_000));
  let requests = 0;
  await page.route('**/models/wheel-rims/arc-3.glb', route =>
    ++requests === 1 ? route.abort('connectionreset') : route.continue());
  await setup(page, gameplayURL, 'high', ['rim-arc-3'], 'crimson-gt');
  await page.locator('#garage-button').click();
  await page.locator('#garage-studio-open').click();
  const panel = page.locator('[data-rim-panel="garage"]');
  await panel.locator('[data-rim-style="rim-arc-3"]').click();
  await expect(world(page)).toHaveAttribute('data-wheel-rim-studio', 'rim-arc-3');
  expect(requests).toBe(2);
  expect(await wheelsOn(page, 'studio')).toHaveLength(4);
});

test('saved rim warms while the cold Roadster loads and is mounted at GO', async ({ page, gameplayURL }) => {
  test.setTimeout(ciTimeout(100_000));
  let releaseModel;
  const modelGate = new Promise(resolve => { releaseModel = resolve; });
  let modelRequests = 0;
  await page.route('**/models/cars/roadster2/roadster2-low.glb', async route => {
    modelRequests++;
    await modelGate;
    await route.continue();
  });
  await page.route(/^https?:\/\/[^/]+\/src\/wheel-rim-renderer\.ts(?:\?|$)/, async route => {
    const response = await route.fetch();
    const before = 'then(() => !disposed,';
    const code = await response.text();
    expect(code.split(before)).toHaveLength(2);
    await route.fulfill({ response, body: code.replace(before,
      'then(() => { if (!disposed) window.__wheelWarmHost = host.name; return !disposed; },') });
  });
  try {
    const rim = 'rim-arc-3';
    await setup(page, gameplayURL, 'low', [rim], 'roadster', { roadster: rim });
    await page.locator('#start-button').click();
    await expect.poll(() => modelRequests).toBe(1);
    // The base car response is still held, so this cannot be the normal after-dress warmup.
    await expect.poll(() => page.evaluate(() => window.__wheelWarmHost)).toBe('home');
    await expect(page.locator('body')).toHaveAttribute('data-phase', 'countdown');
    releaseModel();
    await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing', { timeout: ciTimeout(30_000) });
    await expect(world(page)).toHaveAttribute('data-wheel-rim-home', rim);
    expect(await wheelsOn(page, 'race')).toHaveLength(4);
  } finally { releaseModel(); }
});

test.describe('compact touch Garage', () => {
  test.use({ viewport: { width: 320, height: 740 }, hasTouch: true, isMobile: true });
  test('owned rims equip directly by touch in Garage and Store and persist into a race', async ({ page, gameplayURL }) => {
    test.setTimeout(ciTimeout(100_000));
    await setup(page, gameplayURL, 'low', ['rim-arc-3', 'rim-slot-8']);
    await openGarage(page, 'tap');
    await page.locator('#garage-studio-open').tap();
    const garage = page.locator('[data-rim-panel="garage"]');
    await expect(garage.locator('[data-rim-style="rim-arc-3"]')).toHaveAttribute('aria-pressed', 'false');
    await expect(garage.locator('[data-rim-apply="rim-fork-6"]')).toHaveCount(0);
    await garage.locator('[data-rim-apply="rim-arc-3"]').tap();
    await expect.poll(async () => (await readSave(page)).equippedWheelRims).toEqual({ roadster: 'rim-arc-3' });
    await page.screenshot({ path: test.info().outputPath('touch-garage-equipped.png') });
    await page.locator('[data-garage-section="store"]').tap();
    await page.locator('[data-rim-open-store]').tap();
    const store = page.locator('[data-rim-panel="store"]');
    await expect(store.locator('[data-rim-style="rim-slot-8"]')).toHaveAttribute('aria-pressed', 'false');
    await expect(store.locator('[data-rim-apply="rim-fork-6"]')).toHaveCount(0);
    await store.locator('[data-rim-apply="rim-slot-8"]').tap();
    await expect.poll(async () => (await readSave(page)).equippedWheelRims).toEqual({ roadster: 'rim-slot-8' });
    await page.screenshot({ path: test.info().outputPath('touch-store-equipped.png') });
    await page.locator('#garage-close').tap();
    // Wait for the garage's actual entry point, not decorative startup images.
    await page.reload({ waitUntil: 'domcontentloaded' });
    await waitForHome(page);
    if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').tap();
    await openGarage(page, 'tap');
    await page.locator('#garage-studio-open').tap();
    await expect(garage.locator('[data-rim-style="rim-slot-8"] .rim-card-state')).toHaveText('Applied');
    await page.locator('#garage-close').tap();
    await page.locator('#start-button').tap();
    await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing', { timeout: ciTimeout(30_000) });
    await expect(world(page)).toHaveAttribute('data-wheel-rim-home', 'rim-slot-8');
    expect(await wheelsOn(page, 'race')).toHaveLength(4);
    await page.screenshot({ path: test.info().outputPath('touch-race.png') });
  });
  test('a missing rim stays factory without blocking a race or leaking the preview', async ({ page, gameplayURL }) => {
    test.setTimeout(ciTimeout(100_000));
    let loads = 0;
    await page.route('**/models/wheel-rims/slot-8.glb', route => {
      loads++;
      return route.fulfill({ status: 404, body: '' });
    });
    await setup(page, gameplayURL, 'low', ['rim-slot-8'], 'roadster', { roadster: 'rim-slot-8' });
    await openGarage(page, 'tap');
    const panel = page.locator('[data-rim-panel="garage"]');
    const rim = panel.locator('[data-rim-style="rim-slot-8"]');
    await rim.tap();
    await expect(rim).toHaveAttribute('aria-pressed', 'true');
    const box = await rim.boundingBox();
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(320);
    await page.locator('#garage-close').tap();
    await expect(page.locator('#garage-screen')).toBeHidden();
    await page.locator('#start-button').tap();
    await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing', { timeout: ciTimeout(30_000) });
    await expect(world(page)).toHaveAttribute('data-wheel-rim-home', 'factory');
    expect(await wheelsOn(page, 'race')).toHaveLength(0);
    expect(loads).toBe(1);
    expect((await readSave(page)).equippedWheelRims).toEqual({ roadster: 'rim-slot-8' });
  });
});

for (const [width, height, locale, fold] of [
  [320, 740, 'zh-TW', false],
  [320, 740, 'en', false],
  [667, 375, 'en', false],
  [810, 1080, 'en', false],
  [884, 720, 'zh-TW', true],
]) {
  test.describe(`Garage wheel-rim fit ${width}×${height} ${locale}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, reducedMotion: 'reduce' });
    test('centered artwork and readable states do not move on tap', async ({ page, gameplayURL }) => {
      test.setTimeout(ciTimeout(90_000));
      await page.addInitScript(({ locale, fold }) => {
        localStorage.setItem('skyline-rush-locale', locale);
        if (fold) Object.defineProperty(window, 'viewport', { value: { segments: [
          { left: 0, top: 0, width: 430, height: 720 },
          { left: 454, top: 0, width: 430, height: 720 },
        ] } });
      }, { locale, fold });
      await setup(page, gameplayURL, 'low', ['rim-arc-3']);
      await openGarage(page, 'tap');
      if (fold) await expect(page.locator('body')).toHaveAttribute('data-fold-axis', 'vertical');
      const panel = page.locator('[data-rim-panel="garage"]');
      await expect(panel.getByRole('heading', { name: locale === 'zh-TW' ? '輪框' : 'Wheel Rims', exact: true })).toBeVisible();
      const cards = panel.locator('[data-rim-style]');
      const bounds = () => cards.evaluateAll(nodes => nodes.map(el => [el.offsetWidth, el.offsetHeight]));
      const before = await bounds();
      const finishLights = await cards.evaluateAll(nodes => nodes.map(el => {
        const art = el.querySelector('.rim-card-art');
        return {
          width: art.getBoundingClientRect().width,
          light: getComputedStyle(art, '::before').backgroundImage,
        };
      }));
      expect(finishLights.every(({ width }) => width >= 48)).toBe(true);
      expect(new Set(finishLights.map(({ light }) => light)).size).toBe(finishLights.length);
      const rim = panel.locator('[data-rim-style="rim-arc-3"]');
      await rim.tap();
      await expect(panel.locator('[data-rim-current-state]')).toHaveText(locale === 'zh-TW' ? '僅預覽' : 'Preview only');
      await expect(panel.locator('[data-rim-installed] strong')).toHaveText(locale === 'zh-TW' ? '原廠' : 'Factory');
      const stateAboveCards = await panel.evaluate(el =>
        Boolean(el.querySelector('.rim-detail').compareDocumentPosition(el.querySelector('.rim-options')) & Node.DOCUMENT_POSITION_FOLLOWING));
      expect(stateAboveCards).toBe(true);
      await expect(rim.locator('img')).toHaveJSProperty('naturalWidth', 216);
      expect(await bounds()).toEqual(before);
      for (const card of await cards.all()) {
        await card.scrollIntoViewIfNeeded();
        const layout = await card.evaluate(el => {
          const r = el.getBoundingClientRect();
          const panel = el.closest('[data-rim-panel]').getBoundingClientRect();
          const art = el.querySelector('.rim-card-art').getBoundingClientRect();
          const name = el.querySelector('.rim-card-name').getBoundingClientRect();
          // A phone card is a row with its artwork at the start; elsewhere the artwork is centred over the name.
          const placed = el.closest('[data-garage-layout^="mobile"]')
            ? Math.abs(art.y + art.height / 2 - (r.y + r.height / 2)) < 1 && art.left >= r.left + 4 && art.right <= name.left
            : Math.abs(art.x + art.width / 2 - (r.x + r.width / 2)) < 1;
          const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
          const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
          const outOfBounds = [];
          for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            if (!node.textContent.trim() || node.parentElement.closest('.currency-name')) continue;
            const range = document.createRange();
            range.selectNodeContents(node);
            for (const line of range.getClientRects()) {
              if (line.left < r.left + 4 || line.right > r.right - 4 || line.top < r.top + 3 || line.bottom > r.bottom - 3)
                outOfBounds.push({ text: node.textContent, bottomInset: r.bottom - line.bottom });
            }
          }
          const reachable = r.height >= 44 && r.width >= 44 && r.left >= panel.left &&
            r.right <= panel.right && el.scrollWidth <= el.clientWidth + 1 &&
            placed && el.contains(hit);
          return { reachable, outOfBounds };
        });
        expect(layout).toEqual({ reachable: true, outOfBounds: [] });
      }
      const equip = panel.locator('[data-rim-apply="rim-arc-3"]');
      await equip.scrollIntoViewIfNeeded();
      const equipBox = await equip.boundingBox();
      const rimBox = await rim.boundingBox();
      const artBox = await rim.locator('.rim-card-art').boundingBox();
      expect(equipBox.width).toBeGreaterThanOrEqual(44);
      expect(equipBox.height).toBeGreaterThanOrEqual(44);
      if (width < 700) expect(equipBox.x).toBeGreaterThanOrEqual(artBox.x + artBox.width);
      else expect(equipBox.y).toBeGreaterThanOrEqual(artBox.y + artBox.height);
      expect(equipBox.y + equipBox.height).toBeLessThanOrEqual(rimBox.y + rimBox.height);
      await equip.tap();
      await expect(panel.locator('[data-rim-current-state]')).toHaveText(locale === 'zh-TW' ? '已套用' : 'Applied');
      expect((await readSave(page)).equippedWheelRims).toEqual({ roadster: 'rim-arc-3' });
      await panel.screenshot({ path: test.info().outputPath('garage-wheel-studio.png'), scale: 'css' });
    });
  });
}

// Phones leave the catalog a short pane under or beside the car. A whole card, Equip included, has to fit in it.
for (const [width, height, locale] of [
  [390, 844, 'en'], [360, 640, 'zh-TW'], [320, 740, 'en'],
  [844, 390, 'zh-TW'], [667, 375, 'en'], [568, 320, 'en'],
]) {
  test.describe(`phone rim cards ${width}×${height} ${locale}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    test('every card and its Equip button fit whole in the visible catalog', async ({ page, gameplayURL }) => {
      test.setTimeout(ciTimeout(90_000));
      await page.addInitScript(value => localStorage.setItem('skyline-rush-locale', value), locale);
      await setup(page, gameplayURL, 'low', WHEEL_RIMS.map(rim => rim.id));
      await openGarage(page, 'tap');
      await page.locator('#garage-studio-open').tap();
      const cards = page.locator('[data-rim-panel="garage"] [data-rim-style]');
      await expect(cards).toHaveCount(WHEEL_RIMS.length + 1);
      await expect(page.locator('[data-rim-panel="garage"] [data-rim-apply]')).toHaveCount(WHEEL_RIMS.length);
      const problems = await cards.evaluateAll(nodes => nodes.flatMap(card => {
        const pane = card.closest('#garage-catalog-scroll');
        const equip = card.parentElement.querySelector('[data-rim-apply]');
        card.scrollIntoView({ block: 'nearest' });
        const inside = (a, b) => a.top >= b.top - .5 && a.bottom <= b.bottom + .5 && a.left >= b.left - .5 && a.right <= b.right + .5;
        const apart = (a, b) => a.bottom <= b.top + .5 || b.bottom <= a.top + .5 || a.right <= b.left + .5 || b.right <= a.left + .5;
        const box = card.getBoundingClientRect(), view = pane.getBoundingClientRect();
        const art = card.querySelector('.rim-card-art').getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(card.querySelector('.rim-card-name'));
        const name = range.getBoundingClientRect();
        const found = [];
        if (!inside(box, view)) found.push(`card ${Math.round(box.height)}px in a ${Math.round(view.height)}px pane`);
        if (!inside(art, box) || !inside(name, box) || !apart(art, name)) found.push('artwork or name leaves the card');
        if (!card.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2))) found.push('a tap on the middle does not preview');
        if (equip) {
          const button = equip.getBoundingClientRect();
          if (button.width < 44 || button.height < 44) found.push('Equip under 44px');
          if (!inside(button, view) || !inside(button, box)) found.push('Equip cut off');
          if (!apart(button, art) || !apart(button, name)) found.push('Equip covers the artwork or name');
          if (equip.scrollWidth > equip.clientWidth) found.push('Equip label overflows');
          for (const y of [button.top + 4, button.bottom - 4]) {
            if (!equip.contains(document.elementFromPoint(button.x + button.width / 2, y))) found.push('Equip not hittable');
          }
        }
        return found.map(problem => `${card.dataset.rimStyle}: ${problem}`);
      }));
      expect(problems).toEqual([]);
      const last = WHEEL_RIMS.at(-1).id;
      await page.locator(`[data-rim-panel="garage"] [data-rim-apply="${last}"]`).tap();
      await expect.poll(async () => (await readSave(page)).equippedWheelRims).toEqual({ roadster: last });
      await page.screenshot({ path: test.info().outputPath('phone-rim-cards.png'), scale: 'css' });
    });
  });
}

for (const viewport of [{ width: 390, height: 844 }, { width: 844, height: 390 }]) {
  test.describe(`live wheel close-up ${viewport.width}×${viewport.height}`, () => {
    test.use({ viewport, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });

    test('magnifies the actual chosen front wheel and returns to the previous framing', async ({ page, gameplayURL }) => {
      test.setTimeout(ciTimeout(90_000));
      const zh = viewport.width > viewport.height;
      await page.addInitScript(locale => localStorage.setItem('skyline-rush-locale', locale), zh ? 'zh-TW' : 'en');
      await setup(page, gameplayURL, 'low', ['rim-arc-3', 'rim-bridge-5'], 'cyan-widebody-gt', { 'cyan-widebody-gt': 'rim-bridge-5' });
      await openGarage(page, 'tap');
      const toggle = page.getByRole('button', { name: zh ? '輪框近拍' : 'Wheel close-up' });
      const caption = page.locator('#garage-preview [data-rim-live-status]');
      await expect(toggle).toBeVisible();
      const rim = page.locator('[data-rim-panel="garage"] [data-rim-style="rim-arc-3"]');
      for (const control of [toggle, rim]) {
        const size = await control.boundingBox();
        expect(Math.min(size.width, size.height)).toBeGreaterThanOrEqual(44);
      }
      const span = () => page.evaluate(() => {
        const game = window.gameScene;
        const camera = game.composer.passes[0].camera;
        const spin = game.composer.passes[0].scene.getObjectByName('wheel_fr_spin');
        const mesh = spin?.getObjectByName('custom_wheel_rim');
        if (!mesh) return null;
        const vertices = mesh.geometry.getAttribute('position');
        const point = mesh.position.clone();
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        for (let i = 0; i < vertices.count; i++) {
          point.fromBufferAttribute(vertices, i).applyMatrix4(mesh.matrixWorld).project(camera);
          minX = Math.min(minX, point.x); maxX = Math.max(maxX, point.x);
          minY = Math.min(minY, point.y); maxY = Math.max(maxY, point.y);
        }
        return { span: maxY - minY, clear: Math.max(-minX, maxX, -minY, maxY) < .94 };
      });
      await expect.poll(async () => (await span())?.span ?? 0).toBeGreaterThan(.025);
      const before = await span();
      await toggle.tap();
      await expect(toggle).toHaveAttribute('aria-pressed', 'true');
      await expect.poll(async () => (await span())?.span ?? 0).toBeGreaterThan((before?.span ?? 0) * 2.1);
      await expect.poll(async () => (await span())?.clear).toBe(true);
      await rim.tap();
      await expect(world(page)).toHaveAttribute('data-wheel-rim-studio', 'rim-arc-3');
      await expect(page.locator('[data-rim-panel="garage"] [data-rim-current-state]')).toHaveText(zh ? '僅預覽' : 'Preview only');
      await expect(caption.locator('strong')).toHaveText(zh ? '裂月三孔' : 'Crescent Arc');
      await expect(caption).toBeInViewport({ ratio: 1 });
      expect((await readSave(page)).equippedWheelRims).toEqual({ 'cyan-widebody-gt': 'rim-bridge-5' });
      await expect.poll(async () => (await span())?.clear).toBe(true);
      await page.screenshot({ path: test.info().outputPath('live-wheel-closeup.png'), scale: 'css' });
      await toggle.tap();
      await expect(toggle).toHaveAttribute('aria-pressed', 'false');
      await expect(caption).toHaveCount(0);
      await expect.poll(async () => (await span())?.span ?? 2).toBeLessThan((before?.span ?? 0) * 1.2);
      await toggle.tap();
      await rim.press('Escape'); // dismiss the inner rim preview before the larger framing
      await expect(world(page)).toHaveAttribute('data-wheel-rim-studio', 'rim-bridge-5');
      await expect(toggle).toHaveAttribute('aria-pressed', 'true');
      await toggle.press('Escape');
      await expect(toggle).toHaveAttribute('aria-pressed', 'false');
      await expect(toggle).toBeFocused();
      await expect(page.locator('#garage-screen')).toBeVisible();
      await toggle.tap();
      await page.locator('#garage-close').tap();
      await expect(page.locator('#garage-screen')).toBeHidden();
      await openGarage(page, 'tap');
      await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    });
  });
}

for (const [width, height] of [[390, 844], [844, 390], [820, 1180], [1440, 900]]) {
  test(`Garage and Store GLB rim images show the full front at ${width}×${height}`, async ({ page, gameplayURL }) => {
    await page.setViewportSize({ width, height });
    await setup(page, gameplayURL, 'low');
    await openGarage(page);
    const garage = page.locator('[data-rim-panel="garage"]');
    await expect(garage.locator('[data-rim-style="factory"] .rim-factory-icon')).toBeVisible();
    const garageImages = garage.locator('.rim-card-art img');
    await expect(garageImages).toHaveCount(WHEEL_RIMS.length);
    const garageSources = await garageImages.evaluateAll(cards => cards.map(img => img.src));
    await openGarageSection(page, 'store');
    await page.locator('[data-rim-open-store]').click();
    const images = page.locator('[data-rim-panel="store"] .rim-card-art img');
    await expect(images).toHaveCount(WHEEL_RIMS.length);
    expect(await images.evaluateAll(cards => cards.map(img => img.src))).toEqual(garageSources);
    for (const image of await images.all()) {
      const card = await image.evaluate(async img => {
        await img.decode();
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 216;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0);
        const pixels = ctx.getImageData(0, 0, 216, 216).data;
        let margin = 216, left = 216, top = 216, right = -1, bottom = -1;
        for (let i = 0; i < 216 * 216; i++) {
          if (pixels[i * 4 + 3] <= 16) continue;
          const x = i % 216, y = Math.floor(i / 216);
          margin = Math.min(margin, x, y, 215 - x, 215 - y);
          left = Math.min(left, x); top = Math.min(top, y); right = Math.max(right, x); bottom = Math.max(bottom, y);
        }
        const button = img.closest('button');
        const box = button.getBoundingClientRect();
        const art = img.getBoundingClientRect();
        const label = button.querySelector('.rim-card-name').getBoundingClientRect();
        const fits = rect => rect.left >= box.left && rect.right <= box.right && rect.top >= box.top && rect.bottom <= box.bottom;
        return { size: [img.naturalWidth, img.naturalHeight], margin, frontError: Math.max(Math.abs((right - left) - (bottom - top)), Math.abs(left + right - 215), Math.abs(top + bottom - 215)), fits: fits(art) && fits(label) && art.bottom <= label.top };
      });
      expect(card.size).toEqual([216, 216]);
      expect(card.margin).toBeGreaterThanOrEqual(20);
      expect(card.margin).toBeLessThan(108);
      expect(card.frontError).toBeLessThanOrEqual(2);
      expect(card.fits).toBe(true);
    }
  });
}
