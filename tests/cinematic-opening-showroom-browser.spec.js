import { expect } from '@playwright/test';
import { sceneHooks, test } from './helpers/gameplay-browser.js';
import { ciTimeout } from './helpers/ci.js';
import { replaceFrameHook } from './helpers/film-probe.js';

test.use({ startupSeen: false, cinematicSeen: true, lowGraphics: false });
const platePath = '/feature-assets/garage-studio-design/showroom.webp';
const film = page => page.locator('#cinematic-opening');
const canvas = page => page.locator('#world');

test('opening reveal keeps the live stage before and after visiting the illustrated Garage', async ({ page, gameplayURL }) => {
  test.setTimeout(ciTimeout(150_000));
  await sceneHooks(page);
  // Hold the wheel-to-car reveal so the assertion samples the actual submitted stage.
  await page.route(url => url.pathname === '/src/cinematic-opening-clock.ts', async route => {
    const response = await route.fetch();
    const anchor = 'at(now) {';
    await route.fulfill({ response, body: replaceFrameHook(await response.text(), anchor, anchor + ' return previous + 3000;') });
  });
  const requests = [];
  page.on('request', request => {
    if (new URL(request.url()).pathname.endsWith(platePath)) requests.push(request.url());
  });
  await page.addInitScript(() => {
    localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'medium', enabled: true, comfortable: false }));
    localStorage.setItem('skyline-rush-music', 'off');
  });
  await page.goto(gameplayURL);
  await page.getByRole('button', { name: 'Enter game', exact: true }).click();
  const stage = () => page.evaluate(() => {
    const scene = window.gameScene?.composer.passes[0].scene;
    return { photo: Boolean(scene?.background?.isTexture),
      floor: Boolean(scene?.children.some(o => o.visible && o.geometry?.type === 'CylinderGeometry')) };
  });
  const replay = async () => {
    await page.locator('#settings-button').click();
    await page.locator('[data-settings-section="display"]').click();
    await page.getByRole('button', { name: 'Replay opening', exact: true }).click();
    await expect(film(page)).toHaveAttribute('data-shot', '03-vehicle-reveal');
    await expect(canvas(page)).toHaveAttribute('data-opening-venue', 'garage');
    expect(await stage()).toEqual({ photo: false, floor: true });
    await page.keyboard.press('Escape');
    await expect(film(page)).toBeHidden();
  };
  await replay();
  expect(requests).toHaveLength(0);
  await page.locator('#garage-button').click();
  const garage = page.locator('#garage-screen');
  const showroom = garage.locator('#garage-showroom-switch');
  await expect(garage).toBeVisible();
  if (await showroom.getAttribute('aria-pressed') !== 'true') await showroom.click();
  await expect(garage).toHaveAttribute('data-showroom', 'true');
  await expect.poll(stage, { timeout: ciTimeout(25_000) }).toEqual({ photo: true, floor: false });
  expect(requests.length).toBeGreaterThan(0);
  await page.locator('#garage-close').click();
  await expect(garage).toBeHidden();
  const prior = requests.length;
  await replay();
  expect(requests).toHaveLength(prior);
});
