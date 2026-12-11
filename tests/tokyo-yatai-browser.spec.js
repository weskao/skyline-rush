import { expect } from '@playwright/test';
import { captureHooks, test } from './helpers/gameplay-browser.js';
import { ciTimeout } from './helpers/ci.js';
import { frames, hold } from './helpers/tokyo-race.js';

const SHOTS = process.env.TOKYO_YATAI_SHOTS;

test('Tokyo side alleys render the hanging fixtures and steam during a real race', async ({ page, gameplayURL }) => {
  test.setTimeout(ciTimeout(90_000));
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (/THREE\.WebGLProgram|WebGL: INVALID/i.test(message.text())) errors.push(message.text());
  });
  await captureHooks(page);
  await page.addInitScript(() => {
    localStorage.setItem('skyline-rush-unlocked', JSON.stringify(['tokyo']));
    localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'high', preset: 'cinematic', enabled: true }));
    localStorage.setItem('skyline-rush-tutorial-completed', '1');
    localStorage.setItem('skyline-rush-music', 'off');
  });
  await page.goto(`${gameplayURL}?raced=tokyo&seed=12345`, { waitUntil: 'domcontentloaded' });
  if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
  await page.locator('#start-button').click();
  await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing', { timeout: ciTimeout(45_000) });
  await expect(page.locator('#world')).toHaveAttribute('data-tokyo-yatai', 'attached');

  for (const [stall, part, distance, x] of [['ramen', 'lantern', 609, -7], ['oden', 'noren', 764, 7]]) {
    await page.evaluate(({ stall, part }) => {
      const { scene } = window.gameScene;
      const layer = scene.getObjectByName('Tokyo Afterdark street vendors and props');
      for (const mesh of layer.children) mesh.onBeforeRender = () => {};
      window.tokyoYataiDraws = {};
      for (const name of [`yatai_${stall}:${part}`, 'Tokyo yatai steam']) {
        const mesh = layer.getObjectByName(name);
        if (!mesh) continue;
        const samples = window.tokyoYataiDraws[name] = { count: 0 };
        mesh.onBeforeRender = () => {
          samples.count++;
          samples.latest = Array.from(mesh.instanceMatrix.array.slice(0, 16));
          samples.first ??= samples.latest;
        };
      }
    }, { stall, part });
    await hold(page, { distance, x, speed: 0, altitude: 0 });
    await expect.poll(() => page.evaluate(({ stall, part }) => {
      const observed = window.tokyoYataiDraws;
      return [`yatai_${stall}:${part}`, 'Tokyo yatai steam'].every(name => {
        const draw = observed[name];
        return draw?.count > 2 && draw.first.some((value, i) => Math.abs(value - draw.latest[i]) > .0001);
      });
    }, { stall, part }), { timeout: ciTimeout(12_000) }).toBe(true);
    expect(await page.evaluate(() => !window.gameScene.renderer.getContext().isContextLost())).toBe(true);
    if (SHOTS) {
      await frames(page, 14);
      await page.screenshot({ path: `${SHOTS}/tokyo-yatai-${stall}.png` });
    }
  }
  await page.evaluate(() => cancelAnimationFrame(window.deckPin));
  await expect(page.locator('#world')).toHaveAttribute('data-tokyo-shops', 'attached');
  const teardown = await page.evaluate(() => {
    const { scene } = window.gameScene;
    const vendors = scene.getObjectByName('Tokyo Afterdark street vendors and props');
    const shops = scene.getObjectByName('Tokyo shop streets');
    const steam = vendors.getObjectByName('Tokyo yatai steam');
    const stall = vendors.getObjectByName('yatai_ramen');
    const shop = shops.getObjectByName('shop_izakaya');
    const disposed = [];
    for (const [name, resource] of [
      ['stall instance', stall], ['stall geometry', stall.geometry],
      ['shop instance', shop], ['shop geometry', shop.geometry],
      ['steam instance', steam], ['steam geometry', steam.geometry], ['steam material', steam.material],
    ]) resource.addEventListener('dispose', () => disposed.push(name));
    window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }));
    const retained = disposed.length === 0 && vendors.children.length > 0 && shops.children.length > 0;
    window.dispatchEvent(new PageTransitionEvent('pagehide'));
    return { retained, disposed, remaining: vendors.children.length + shops.children.length };
  });
  expect(teardown.retained).toBe(true);
  expect(teardown.remaining).toBe(0);
  expect(teardown.disposed.sort()).toEqual([
    'shop geometry', 'shop instance', 'stall geometry', 'stall instance',
    'steam geometry', 'steam instance', 'steam material',
  ]);
  expect(errors).toEqual([]);
});
