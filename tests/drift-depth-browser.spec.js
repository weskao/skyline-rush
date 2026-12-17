import { expect } from '@playwright/test';
import { captureHooks, test } from './helpers/gameplay-browser.js';
import { openGarage } from './helpers/test.js';
import { openGarageSection } from './helpers/garage-browser.js';
import { ciTimeout } from './helpers/ci.js';
import { DRIFT_TRAIL_SKINS } from '../src/garage-drift-styles.ts';

for (const device of [
  { name: 'desktop', width: 820, height: 420, quality: 'high' },
  { name: 'touch', width: 390, height: 264, quality: 'medium' },
]) {
  test(`six distinct real drift renders at ${device.name} quality`, async ({ page, gameplayURL }, info) => {
    test.setTimeout(ciTimeout(90_000));
    await page.setViewportSize({ width: device.width, height: device.height });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', msg => {
      if (msg.type() === 'error' && /shader|WebGL/i.test(msg.text())) errors.push(msg.text());
    });
    const url = new URL('/drift-depth-review.html', gameplayURL);
    await page.route(url.href, route => route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><style>body{margin:0}canvas{display:block}</style><canvas></canvas>',
    }));
    await page.goto(url.href);
    const preview = await page.evaluateHandle(async ({ width, height }) => {
      const { createGarageDriftPreview } = await import('/src/garage-drift-preview.ts');
      const { PAINTS } = await import('/src/appearance.ts');
      const canvas = document.querySelector('canvas');
      const world = createGarageDriftPreview(canvas, 'roadster', PAINTS.pearl);
      world.resize(width, height);
      await Promise.all([world.warmed, world.loaded]);
      return world;
    }, device);
    const canvas = page.locator('canvas');
    const images = new Set();
    for (const skin of DRIFT_TRAIL_SKINS) {
      const hash = await preview.evaluate((world, { id, quality }) => {
        world.setSkin(id);
        world.draw(1.18, false, quality);
        return document.querySelector('canvas').toDataURL();
      }, { id: skin.id, quality: device.quality });
      expect(hash.length).toBeGreaterThan(4000);
      images.add(hash);
      if (process.env.DRIFT_DEPTH_CAPTURES) {
        await canvas.screenshot({ path: info.outputPath(`${device.name}-${skin.id}.png`), scale: 'css' });
      }
    }
    expect(images.size, 'same car and shot, six distinct effects').toBe(DRIFT_TRAIL_SKINS.length);
    await preview.evaluate(world => {
      world.draw(1.18, true, 'ultra'); // reduced motion caps the accent budget even on Ultra
      world.draw(1.27, false, 'low');
      world.dispose();
    });
    expect(errors).toEqual([]);
  });
}

test('the equipped Garage trail draws world-anchored geometry during a native racing drift', async ({ page, gameplayURL }, info) => {
  test.setTimeout(ciTimeout(105_000));
  await page.setViewportSize({ width: 1058, height: 652 });
  await page.addInitScript(() => localStorage.setItem('skyline-rush-vfx', JSON.stringify({
    enabled: true, comfortable: false, quality: 'medium',
  })));
  await captureHooks(page);
  await page.goto(gameplayURL);
  await openGarage(page);
  await openGarageSection(page, 'effects');
  await page.locator('[data-skin="drift-trail-flame"] .garage-skin-action').click();
  await expect(page.locator('[data-loadout-category="drift-trail"]')).toHaveAttribute('data-equipped-skin', 'drift-trail-flame');
  await page.locator('#garage-close').click();
  await page.locator('#start-button').click();
  const body = page.locator('body');
  await expect(body).toHaveAttribute('data-phase', 'countdown');
  await page.evaluate(() => { window.gameplay.race.countdown = .01; });
  await expect(body).toHaveAttribute('data-phase', 'racing');
  await page.keyboard.down('ArrowDown');
  await page.keyboard.down('ArrowLeft');
  try {
    // Hold both native inputs before seeding speed: the race can fall below
    // drift entry speed while the test is still delivering the second key.
    await page.evaluate(() => { window.gameplay.race.player.speed = 82; });
    await expect.poll(() => page.evaluate(() => {
      const root = window.gameScene.scene;
      const layer = root.getObjectByName('Drift trail accents');
      const ribbon = root.getObjectByName('Drift trail');
      return Boolean(layer?.visible && layer.material.uniforms.style.value === 1 &&
        layer.geometry.instanceCount >= 2 && ribbon?.visible);
    })).toBe(true);
    if (process.env.DRIFT_DEPTH_CAPTURES) await page.screenshot({ path: info.outputPath('race-embercut.png') });
  } finally {
    await page.keyboard.up('ArrowLeft');
    await page.keyboard.up('ArrowDown');
  }
});
