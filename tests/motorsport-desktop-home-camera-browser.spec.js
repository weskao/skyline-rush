import { expect, openGarage, waitForHome, waitForWorldFrame } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';
import { test } from './helpers/gameplay-browser.js';

// Explicit Drive remains available and must keep the former multi-car road framing.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const key = 'skyline-rush-vfx';
    localStorage.setItem(key, JSON.stringify({ ...JSON.parse(localStorage.getItem(key) ?? '{}'), homeHero: false }));
  });
});

test('wide Home has a closer live car and resets the lens on the first race frame', async ({ gameplayPage: page }, info) => {
  test.setTimeout(ciTimeout(120_000));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await waitForHome(page);
  await waitForWorldFrame(page);
  const scene = () => page.evaluate(async () => {
    const { camera, player, rivals } = window.gameScene;
    const { createCarBounds } = await import('/src/car-bounds.ts');
    const { projectedCarBounds } = createCarBounds(camera.clone(), camera, player, () => player.getObjectByName('Airflow showcase'));
    const bounds = projectedCarBounds(camera.position, camera.getWorldDirection(camera.position.clone()).add(camera.position), true, undefined, camera.fov);
    const inFrustum = [player, ...rivals].filter(actor => {
      const point = actor.getWorldPosition(camera.position.clone()).project(camera);
      return actor.visible && Math.abs(point.x) < 1 && Math.abs(point.y) < 1 && Math.abs(point.z) < 1;
    }).length;
    return { fov: camera.fov, shift: camera.filmOffset, inFrustum, ...bounds };
  });
  // A software renderer can take tens of seconds to submit the real easing frames.
  const expectLens = fov => expect.poll(() => page.evaluate(() => window.gameScene.camera.fov), {
    timeout: ciTimeout(25_000),
  }).toBeCloseTo(fov, 0);
  await expectLens(42);
  const hero = await scene();
  expect(hero.maxX - hero.minX, 'the complete hero spans at least 28% of the viewport').toBeGreaterThan(.56);
  expect(hero.inFrustum, 'the hero and at least two rivals remain on screen').toBeGreaterThanOrEqual(3);
  expect(hero.shift).toBeGreaterThan(0);
  expect(hero.minX).toBeGreaterThan(-.65);
  expect(hero.maxX).toBeLessThan(.93);
  expect(hero.minY).toBeGreaterThan(-.82);
  expect(hero.maxY).toBeLessThan(.78);
  const viewport = page.viewportSize();
  const setup = await page.locator('#intro .lobby-setup').boundingBox();
  expect((1 + hero.minX) * viewport.width / 2).toBeGreaterThan(setup.x + setup.width);
  await info.attach('desktop-home-camera.json', { body: JSON.stringify(hero), contentType: 'application/json' });
  if (process.env.MOTORSPORT_VISUAL) {
    await page.screenshot({ path: info.outputPath('desktop-home-live-hero.png'), animations: 'disabled', scale: 'css' });
  }
  const dock = page.locator('#showcase-camera-dock');
  await page.locator('#showcase-camera-next').click();
  await expect(dock).toHaveAttribute('data-view', 'front');
  await expectLens(50);
  await page.locator('#showcase-camera-prev').click();
  await expect(dock).toHaveAttribute('data-view', 'drive');
  await expectLens(42);
  for (const compact of [{ width: 844, height: 390 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(compact);
    await expectLens(50);
  }
  await page.setViewportSize(viewport);
  await expectLens(42);
  await openGarage(page);
  const showroom = page.locator('#garage-showroom-switch');
  await expect(showroom).toHaveAttribute('aria-pressed', 'true');
  await expectLens(49);
  await showroom.click();
  await expect(showroom).toHaveAttribute('aria-pressed', 'false');
  await expectLens(50);
  await page.locator('#garage-studio-open').click();
  await expectLens(49);
  await page.locator('#garage-studio-back').click();
  await expect(showroom).toHaveAttribute('aria-pressed', 'false');
  await expectLens(50);
  await page.locator('#garage-close').click();
  await expect(page.locator('#garage-screen')).toBeHidden();
  await expectLens(42);
  await page.evaluate(() => {
    const { camera, composer } = window.gameScene;
    const original = composer.render.bind(composer);
    composer.render = (...args) => {
      if (window.gameplay.race.phase !== 'ready') window.firstRaceLens ??= { fov: camera.fov, shift: camera.filmOffset };
      return original(...args);
    };
  });
  await page.locator('#start-button').click();
  await expect.poll(() => page.evaluate(() => window.firstRaceLens)).toEqual({ fov: 64, shift: 0 });
});
