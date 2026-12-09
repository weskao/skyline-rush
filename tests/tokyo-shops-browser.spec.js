import { expect } from '@playwright/test';
import { ciTimeout } from './helpers/ci.js';
import { captureHooks, test } from './helpers/gameplay-browser.js';
import { clickLobbyOption } from './helpers/home-lobby.js';
import { waitForWorldFrame } from './helpers/test.js';

const SHOP_MODEL = '**/models/tokyo-shops/tokyo-shops.glb';
const LANDMARK_MODEL = '**/models/tokyo-afterdark/tokyo-afterdark.glb';
const SHOTS = process.env.TOKYO_SHOP_SHOTS;
const desktop = { width: 1440, height: 900 };
const portrait = { width: 390, height: 844 };
const landscape = { width: 844, height: 390 };

async function openHome(page, url = '/') {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  const body = page.locator('body');
  await expect(body).toHaveAttribute('data-vfx-quality', /./, { timeout: ciTimeout(60_000) });
  await expect(body).toHaveAttribute('data-phase', 'ready', { timeout: ciTimeout(45_000) });
}

async function startTokyo(page, quality) {
  await expect(page.locator('body')).toHaveAttribute('data-vfx-quality', quality);
  await page.locator('#start-button').click();
  await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing', { timeout: ciTimeout(45_000) });
  await waitForWorldFrame(page);
}

async function seed(page, quality) {
  await page.addInitScript(tier => {
    localStorage.setItem('skyline-rush-unlocked', JSON.stringify(['tokyo']));
    localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: tier, enabled: true, preset: 'cinematic' }));
  }, quality);
}

async function holdAt(page, distance) {
  await page.evaluate(async at => {
    cancelAnimationFrame(window.tokyoShopPin);
    const { race } = window.gameplay;
    race.traffic = []; race.rivals = []; race.pickups = []; race.rings = [];
    const pin = () => {
      Object.assign(race.player, { distance: at, x: 0, speed: 0, altitude: 0, verticalSpeed: 0, tokyoShortcut: undefined });
      window.tokyoShopPin = requestAnimationFrame(pin);
    };
    pin();
    for (let i = 0; i < 18; i++) await new Promise(requestAnimationFrame);
  }, distance);
}

const shopStats = page => page.evaluate(() => {
  const { renderer, scene } = window.gameScene;
  const kit = scene.getObjectByName('Tokyo Afterdark Blender scenery');
  const newMeshes = [], houses = [];
  const shopLayer = kit?.getObjectByName('Tokyo shop streets');
  const fallback = scene.getObjectByName('Tokyo shop fallback');
  if (kit?.visible) {
    for (const mesh of shopLayer?.children ?? []) if (mesh.visible && mesh.count > 0) newMeshes.push(mesh);
    for (const mesh of kit.children) if (/^house_(gable|hip)/.test(mesh.name) && mesh.visible && mesh.count > 0) houses.push(mesh);
  }
  const cost = meshes => ({
    draws: meshes.length,
    materials: new Set(meshes.map(mesh => mesh.material.name)).size,
    triangles: meshes.reduce((sum, mesh) => sum + mesh.count *
      (mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count) / 3, 0),
  });
  return {
    webgl: !renderer.getContext().isContextLost(),
    names: [...new Set(newMeshes.map(mesh => mesh.name))],
    kitVisible: kit?.visible ?? false,
    houses: cost(houses),
    shops: cost(newMeshes),
    fallback: cost(fallback?.visible ? fallback.children.filter(mesh => mesh.isMesh) : []),
  };
});

const scenarios = [
  ['high-desktop', 'high', desktop, false, [535, 610, 4780]],
  ['medium-portrait', 'medium', portrait, true, [535]],
  ['ultra-landscape', 'ultra', landscape, true, [4780]],
  ['low-landscape', 'low', landscape, true, [530, 610, 4780]],
  ['failed-glb-desktop', 'high', desktop, false, [530, 610, 4780]],
  ['failed-landmarks-desktop', 'high', desktop, false, [530, 610]],
];

for (const [label, quality, viewport, hasTouch, distances] of scenarios) test.describe(label, () => {
  test.use({ viewport, hasTouch });
  test('Tokyo race streams the expected shop or fallback geometry', async ({ page, gameplayURL }) => {
    test.setTimeout(ciTimeout(150_000));
    await seed(page, quality);
    // Use the existing game scene inspection fixture without changing the race or renderer sources.
    await captureHooks(page);
    const errors = [];
    page.on('pageerror', error => errors.push(error.stack ?? error.message));
    page.on('console', message => {
      if (/THREE\.WebGLProgram|WebGL: INVALID/i.test(message.text())) errors.push(message.text());
    });
    let requests = 0;
    const failed = label === 'failed-glb-desktop';
    const failedLandmarks = label === 'failed-landmarks-desktop';
    if (failedLandmarks) await page.route(LANDMARK_MODEL, route => route.fulfill({ status: 404 }));
    await page.route(SHOP_MODEL, route => { requests++; return failed ? route.fulfill({ status: 404 }) : route.continue(); });
    // Restore Tokyo directly so a blocked runtime GLB cannot also block a chooser pack download.
    await openHome(page, `${gameplayURL}?raced=tokyo`);
    if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
    await startTokyo(page, quality);
    expect(await page.evaluate(() => window.gameplay.race.trackId)).toBe('tokyo');
    const world = page.locator('#world');
    if (failedLandmarks) {
      await expect(world).toHaveAttribute('data-tokyo-landmarks', 'fallback:missing');
      // Medium+ prefetch can warm shops while landmarks are loading, but shops never attach without the street.
      await expect(world).not.toHaveAttribute('data-tokyo-shops', 'attached');
    } else {
      if (quality === 'low') await expect(world).not.toHaveAttribute('data-tokyo-shops', /./);
      else await expect(world).toHaveAttribute('data-tokyo-shops', failed ? 'fallback:missing' : 'attached');
      expect(requests).toBe(quality === 'low' ? 0 : 1);
    }

    for (const distance of distances) {
      await holdAt(page, distance);
      const stats = await shopStats(page);
      expect(stats.webgl).toBe(true);
      expect(stats.kitVisible).toBe(quality !== 'low' && !failedLandmarks);
      if (failed || failedLandmarks || quality === 'low') {
        expect(stats.names).toEqual([]);
        if (failed) expect(stats.houses.triangles).toBeGreaterThan(0);
        expect(stats.fallback.draws).toBe(distance < 655 ? 4 : 0);
        expect(stats.fallback.triangles).toBeLessThanOrEqual(300);
      } else {
        expect(stats.fallback.draws).toBe(0);
        expect(stats.names.length).toBeGreaterThan(3);
        expect(stats.names.every(name => name.endsWith('_lod1') === (quality === 'medium'))).toBe(true);
        expect(stats.shops.materials).toBe(2);
        const kinds = distance < 1000 ? ['konbini', 'kissaten', 'greengrocer'] :
          ['konbini', 'pharmacy', 'kissaten', 'greengrocer', 'bookshop', 'bakery'];
        for (const kind of kinds)
          expect(stats.names).toContain('shop_detail_' + kind + (quality === 'medium' ? '_lod1' : ''));
        if (distance < 655) expect(stats.names).toContain(quality === 'medium' ? 'shop_koban_lod1' : 'shop_koban');
      }
      if (SHOTS) {
        await expect(page.locator('#countdown')).toBeHidden();
        await page.screenshot({ path: `${SHOTS}/${label}-${distance}.jpeg`, quality: 86 });
        console.log(label, distance, JSON.stringify({ shops: stats.shops, houses: stats.houses, fallback: stats.fallback }));
      }
    }
    expect(errors).toEqual([]);
  });
});

test('the production bundle reaches a real Tokyo race with the shops attached', async ({ page }) => {
  test.setTimeout(ciTimeout(120_000));
  await seed(page, 'medium');
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await openHome(page);
  if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
  await clickLobbyOption(page, '[data-track="tokyo"]');
  await startTokyo(page, 'medium');
  await expect(page.locator('#world')).toHaveAttribute('data-tokyo-shops', 'attached');
  expect(errors).toEqual([]);
});
