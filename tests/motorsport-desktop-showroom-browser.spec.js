import { ciTimeout } from './helpers/ci.js';
import { dressedAs, HERO_MODEL, test, watchRequests } from './helpers/gameplay-browser.js';
import { expect, openGarage, waitForHome, waitForWorldFrame } from './helpers/test.js';

test.use({ reducedMotion: 'reduce' });

test('the desktop skyline frames the equipped car and gives the same canvas back to the race', async ({ gameplayPage: page }, info) => {
  test.setTimeout(ciTimeout(90_000));
  await waitForHome(page);
  await waitForWorldFrame(page);
  const canvas = page.locator('#world');
  await expect(canvas).toHaveAttribute('data-home-showroom', 'desktop', { timeout: ciTimeout(7_000) });
  await expect.poll(() => dressedAs(page)).toBe(HERO_MODEL);
  const original = await canvas.elementHandle();
  const measure = () => page.evaluate(() => {
    const plate = window.gameScene.scene.getObjectByName('home-showroom-skyline');
    const image = plate.material.uniforms.image.value.image;
    const pixels = plate.material.uniforms.windowCss.value;
    return { width: image.naturalWidth, height: image.naturalHeight, maxScale: Math.max(pixels.x * 3 / image.naturalWidth, pixels.y * 3 / image.naturalHeight) };
  });
  const checkFraming = () => page.evaluate(async () => {
    const { camera, player } = window.gameScene;
    const { createCarBounds } = await import('/src/car-bounds.ts');
    const { projectedCarBounds } = createCarBounds(camera.clone(), camera, player, () => player.getObjectByName('Airflow showcase'));
    // The aggregate 3D world box includes corners where nothing is rendered.
    // Project the visible silhouette through the actual cropped Home camera.
    const bounds = projectedCarBounds(camera.position, camera.getWorldDirection(camera.position.clone()).add(camera.position), true, undefined, camera.fov, true);
    const center = .5 + (bounds.minX + bounds.maxX) / 4;
    const left = (1 + bounds.minX) * innerWidth / 2;
    const rail = document.querySelector('.lobby-setup').getBoundingClientRect();
    const clearance = left - rail.right;
    return [
      ...(!(center > .48 && center < .65) ? [`normalized center ${center}, expected within (.48, .65)`] : []),
      ...(!(clearance > 24) ? [`briefing clearance ${clearance}px, expected >24px`] : []),
      ...(bounds.minX < -1 || bounds.maxX > 1 || bounds.minY < -1 || bounds.maxY > 1 ? ['part of the car leaves the viewport'] : []),
    ];
  });
  await expect.poll(checkFraming, {
    timeout: ciTimeout(6_000), message: 'The live car must stay centered in the available Home stage without covering the briefing',
  }).toEqual([]);
  const checkResizedFrame = async (viewport) => {
    await page.setViewportSize(viewport);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    // Do not wait for an animated camera to cross the new layout. Test the first
    // visible frames at the resized dimensions, not merely the settled state.
    expect(await checkFraming(), `visible Home car at ${viewport.width}×${viewport.height}`).toEqual([]);
  };
  const wallLettering = page.locator('#home-showroom-marque');
  const homeLogo = page.locator('#intro .intro-wordmark');
  await expect(wallLettering).toHaveCount(0, { timeout: ciTimeout(2_000) });
  await expect(homeLogo).toHaveText('SKYLINE RUSH');
  await checkResizedFrame({ width: 1280, height: 720 });
  await expect(wallLettering).toHaveCount(0);
  for (const viewport of [{ width: 1366, height: 820 }, { width: 1920, height: 1080 }]) {
    await checkResizedFrame(viewport);
    await expect(canvas).toHaveAttribute('data-home-showroom', 'desktop');
    await expect(wallLettering).toHaveCount(0);
    await expect(homeLogo).toBeInViewport({ ratio: 1 });
    const logo = await homeLogo.boundingBox();
    expect(logo.x + logo.width).toBeLessThan(viewport.width * .25);
    expect(logo.y + logo.height).toBeLessThan(viewport.height * .13);
  }
  const evidence = await measure();
  expect(evidence).toMatchObject({ width: 2172, height: 723 });
  expect(evidence.maxScale).toBeLessThanOrEqual(1);
  await openGarage(page);
  await expect(wallLettering).toHaveCount(0);
  await page.locator('#garage-close').click();
  await expect(page.locator('#garage-screen')).toBeHidden();
  await expect(canvas).toHaveAttribute('data-home-showroom', 'desktop');
  await expect(wallLettering).toHaveCount(0);
  await expect(page.locator('#garage-button')).toBeInViewport();
  await expect(page.locator('#showcase-camera-next')).toBeInViewport();
  await page.screenshot({ path: info.outputPath('desktop-live-showroom.png'), scale: 'css' });
  const dock = page.locator('#showcase-camera-dock');
  await page.locator('#showcase-camera-next').press('Enter');
  await expect(dock).toHaveAttribute('data-view', 'front');
  await expect(canvas).not.toHaveAttribute('data-home-showroom');
  // Manually returning to Drive keeps the player's explicit camera preference.
  await page.locator('#showcase-camera-prev').press('Enter');
  await expect(dock).toHaveAttribute('data-view', 'drive');
  await expect(canvas).not.toHaveAttribute('data-home-showroom');
  await page.locator('#start-button').click();
  await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing', { timeout: ciTimeout(24_000) });
  await expect(canvas).not.toHaveAttribute('data-home-showroom');
  await expect(wallLettering).toHaveCount(0);
  await expect(page.locator('#race-route-map svg')).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.gameScene.camera.layers.mask)).toBe(1);
  expect(await original.evaluate(node => node === document.getElementById('world'))).toBe(true);
});

for (const fallback of ['forced-colors', 'data-saver', 'blocked-image']) {
  test(`desktop showroom ${fallback} keeps the road and Start available`, async ({ page }) => {
    test.setTimeout(ciTimeout(50_000));
    if (fallback === 'forced-colors') await page.emulateMedia({ forcedColors: 'active' });
    if (fallback === 'data-saver') await page.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true } }));
    if (fallback === 'blocked-image') await page.route('**/home-showroom-skyline@3x.webp', route => route.abort());
    const seen = await watchRequests(page, /\/home-showroom-skyline@3x\.webp$/);
    await page.addInitScript(() => localStorage.setItem('skyline-rush-music', 'off'));
    await page.goto('/');
    await waitForHome(page);
    await waitForWorldFrame(page);
    await expect(page.locator('#world')).not.toHaveAttribute('data-home-showroom');
    await expect(page.locator('#home-showroom-marque')).toHaveCount(0);
    await expect(page.locator('#start-button')).toBeEnabled();
    if (fallback === 'blocked-image') await expect.poll(() => seen.length).toBe(1);
    else expect(seen).toHaveLength(0);
  });
}
