import { ciTimeout } from './helpers/ci.js';
import { dressedAs, HERO_MODEL, test, watchRequests } from './helpers/gameplay-browser.js';
import { expect, waitForHome, waitForWorldFrame } from './helpers/test.js';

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
  await expect.poll(() => page.evaluate(async () => {
    const { camera, player } = window.gameScene;
    const { createCarBounds } = await import('/src/car-bounds.ts');
    const { projectedCarBounds } = createCarBounds(camera.clone(), camera, player, () => player.getObjectByName('Airflow showcase'));
    const bounds = projectedCarBounds(camera.position, camera.getWorldDirection(camera.position.clone()).add(camera.position), true, undefined, camera.fov);
    const center = .5 + (bounds.minX + bounds.maxX) / 4;
    const left = (1 + bounds.minX) * innerWidth / 2;
    const rail = document.querySelector('.lobby-setup').getBoundingClientRect();
    const clearance = left - rail.right;
    return [
      ...(!(center > .48 && center < .59) ? [`normalized center ${center}, expected within (.48, .59)`] : []),
      ...(!(clearance > 24) ? [`briefing clearance ${clearance}px, expected >24px`] : []),
    ];
  }), { timeout: ciTimeout(6_000), message: 'The live car must read as the centered hero without covering the briefing' }).toEqual([]);
  const evidence = await measure();
  expect(evidence).toMatchObject({ width: 2172, height: 723 });
  expect(evidence.maxScale).toBeLessThanOrEqual(1);
  await page.screenshot({ path: info.outputPath('desktop-live-showroom.png'), scale: 'css' });
  await page.locator('#start-button').click();
  await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing', { timeout: ciTimeout(24_000) });
  await expect(canvas).not.toHaveAttribute('data-home-showroom');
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
    await expect(page.locator('#start-button')).toBeEnabled();
    if (fallback === 'blocked-image') await expect.poll(() => seen.length).toBe(1);
    else expect(seen).toHaveLength(0);
  });
}
