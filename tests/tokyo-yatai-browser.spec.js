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
  expect(errors).toEqual([]);
});
