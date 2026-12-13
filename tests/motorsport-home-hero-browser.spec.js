import { expect, openGarage, waitForHome, waitForWorldFrame } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';
import { test } from './helpers/gameplay-browser.js';

test('Coast opens with a larger live hero, keeps explicit angles, and leaves the race lens untouched', async ({ gameplayPage: page }, info) => {
  test.setTimeout(ciTimeout(150_000));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await waitForHome(page);
  await waitForWorldFrame(page);
  const world = page.locator('#world');
  const dock = page.locator('#showcase-camera-dock');
  await expect(world).toHaveAttribute('data-home-hero', 'true');
  await expect(page.locator('#showcase-camera-name')).toHaveText(/Hero camera|主視角/);
  await expect.poll(() => page.evaluate(() => Math.abs(window.gameScene.player.userData.wheels[0].rotation.z))).toBeLessThan(.04);
  await expect.poll(() => page.evaluate(() => window.gameScene.scene.getObjectByName('Nitro pickups').children.filter(mesh => mesh.visible).length)).toBe(0);
  const scene = () => page.evaluate(async () => {
    const { camera, player, rivals } = window.gameScene;
    const { createCarBounds } = await import('/src/car-bounds.ts');
    const { projectedCarBounds } = createCarBounds(camera.clone(), camera, player, () => player.getObjectByName('Airflow showcase'));
    const bounds = projectedCarBounds(camera.position, camera.getWorldDirection(camera.position.clone()).add(camera.position), true, undefined, camera.fov, true);
    const x = (1 + bounds.minX) * innerWidth / 2, y = (1 - bounds.maxY) * innerHeight / 2;
    const w = (bounds.maxX - bounds.minX) * innerWidth / 2, h = (bounds.maxY - bounds.minY) * innerHeight / 2;
    const rail = document.querySelector('.lobby-setup').getBoundingClientRect();
    const rightCard = document.querySelector('#daily-card').getBoundingClientRect();
    const actions = document.querySelector('.intro-actions').getBoundingClientRect();
    const cameraDock = document.querySelector('#showcase-camera-dock').getBoundingClientRect();
    const inFrustum = [player, ...rivals].filter(actor => {
      const point = actor.getWorldPosition(camera.position.clone()).project(camera);
      return actor.visible && Math.abs(point.x) < 1 && Math.abs(point.y) < 1 && Math.abs(point.z) < 1;
    }).length;
    return { x,y,w,h, fov:camera.fov, inFrustum, right: x + w, leftClearance: x - rail.right,
      rightClearance: Math.max(rightCard.left - x - w, y - rightCard.bottom),
      deckClearance: actions.top - y - h,
      cameraClearance: Math.max(cameraDock.left - x - w, cameraDock.top - y - h) };
  });
  // Poll the failed constraints, not a boolean: CI reports the exact camera
  // or panel clearance even when it cannot reach the screenshot assertions.
  let latestShot;
  try {
    await expect.poll(async () => {
      latestShot = await scene();
      const requirements = { w: 610, leftClearance: 24, rightClearance: 6, deckClearance: 20, cameraClearance: 6 };
      return Object.entries(requirements).filter(([key, min]) => !(latestShot[key] > min))
        .map(([key, min]) => `${key} ${latestShot[key]} <= ${min}`);
    }, { timeout: ciTimeout(30_000), message: 'Complete live hero must clear the briefing, Daily, camera and Start areas' }).toEqual([]);
  } finally {
    if (latestShot) await info.attach('desktop-live-hero.json', { body: JSON.stringify(latestShot), contentType: 'application/json' });
  }
  if (process.env.MOTORSPORT_VISUAL) {
    await page.screenshot({ path: info.outputPath('desktop-live-coast-hero.png'), scale: 'css', animations: 'disabled' });
  }
  await page.locator('#showcase-camera-next').click();
  await expect(dock).toHaveAttribute('data-view', 'front');
  await expect(world).not.toHaveAttribute('data-home-hero', 'true');
  await expect.poll(() => page.evaluate(() => window.gameScene.camera.fov), { timeout: ciTimeout(25_000) }).toBeCloseTo(50, 0);
  await page.locator('#showcase-camera-prev').click();
  await expect(dock).toHaveAttribute('data-view', 'drive');
  await expect(page.locator('#showcase-camera-name')).toHaveText(/Driving camera|駕駛視角/);
  await expect(world).not.toHaveAttribute('data-home-hero', 'true');
  await expect.poll(async () => (await scene()).inFrustum, { timeout: ciTimeout(25_000) }).toBeGreaterThanOrEqual(3);
  await openGarage(page);
  await expect(world).not.toHaveAttribute('data-home-hero', 'true');
  await page.locator('#garage-close').click();
  await expect(page.locator('#garage-screen')).toBeHidden();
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

test.describe('portrait Home', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  for (const locale of ['en', 'zh-TW']) {
    test.describe(locale, () => {
      test.beforeEach(async ({ page }) => {
        await page.addInitScript(language => localStorage.setItem('skyline-rush-locale', language), locale);
        await page.emulateMedia({ reducedMotion: 'reduce' });
      });
      test('the live front silhouette fits between the mode preview and setup', async ({ gameplayPage: page }, info) => {
        test.setTimeout(ciTimeout(90_000));
        await waitForHome(page);
        await waitForWorldFrame(page);
        await expect(page.locator('#world')).toHaveAttribute('data-home-hero', 'true');
        await expect(page.locator('html')).toHaveAttribute('lang', locale);
        await expect(page.locator('#home-mode-preview-description')).toBeVisible();
        await expect(page.locator('#home-mode-preview .home-mode-preview__stage')).toBeHidden();
        await expect.poll(() => page.evaluate(() => Math.abs(window.gameScene.player.userData.wheels[0].rotation.z))).toBeLessThan(.05);
        const measure = () => page.evaluate(async () => {
          const { camera, player } = window.gameScene;
          const { createCarBounds } = await import('/src/car-bounds.ts');
          const { projectedCarBounds } = createCarBounds(camera.clone(), camera, player, () => player.getObjectByName('Airflow showcase'));
          const bounds = projectedCarBounds(camera.position, camera.getWorldDirection(camera.position.clone()).add(camera.position), true, undefined, camera.fov, true);
          const x = (1 + bounds.minX) * innerWidth / 2, y = (1 - bounds.maxY) * innerHeight / 2;
          const w = (bounds.maxX - bounds.minX) * innerWidth / 2, h = (bounds.maxY - bounds.minY) * innerHeight / 2;
          const mode = document.querySelector('#home-mode-preview').getBoundingClientRect();
          const track = document.querySelector('.lobby-race-heading').getBoundingClientRect();
          return { x, y, w, h, topGap: y - mode.bottom, bottomGap: track.top - y - h, rightGap: innerWidth - x - w };
        });
        await expect.poll(async () => {
          const shot = await measure();
          return shot.w > 307 && shot.x > 9 && shot.rightGap > 9 && shot.topGap > 6 && shot.bottomGap > 20;
        }, { timeout: ciTimeout(28_000), message: 'The complete hero cannot sit behind the briefing or setup' }).toBe(true);
        await info.attach('mobile-live-hero.json', { body: JSON.stringify(await measure()), contentType: 'application/json' });
        await expect(page.locator('#start-button')).toBeInViewport({ ratio: 1 });
        if (process.env.MOTORSPORT_VISUAL) await page.screenshot({ path: info.outputPath('mobile-live-coast-hero.png'), scale: 'css', animations: 'disabled' });
        await page.setViewportSize({ width: 844, height: 390 });
        await expect(page.locator('#world')).not.toHaveAttribute('data-home-hero', 'true');
      });
    });
  }
});
