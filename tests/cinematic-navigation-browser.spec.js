import { test, expect } from './helpers/test.js';

test.use({ lowGraphics: false, viewport: { width: 1180, height: 780 } });
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'medium', enabled: true, comfortable: false })));
});

test('the actual Garage and return camera keep the existing car canvas and restore Home focus', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/');
  const opener = page.locator('#garage-button');
  const garage = page.locator('#garage-screen');
  await expect(opener).toBeEnabled();
  await expect(page.locator("#world")).not.toHaveAttribute("data-frame-loading", /.*/, { timeout: 45_000 });
  await page.locator('#world').evaluate(el => {
    window.navCamera = { canvas: el, visits: [] };
    const observer = new MutationObserver(() => {
      if (el.dataset.cinematicNavigation) window.navCamera.visits.push(el.dataset.cinematicNavigation);
    });
    observer.observe(el, { attributes: true, attributeFilter: ['data-cinematic-navigation'] });
  });
  await opener.click();
  await expect(garage).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.navCamera.visits.includes('garage')), { timeout: 25_000 }).toBe(true);
  await page.locator('#garage-close').click();
  await expect(garage).toBeHidden();
  await expect(opener).toBeFocused();
  await expect.poll(() => page.evaluate(() => window.navCamera.visits.includes('home')), { timeout: 25_000 }).toBe(true);
  expect(await page.evaluate(() => window.navCamera.canvas === document.querySelector('#world'))).toBe(true);
});

for (const [surface, width, height, launcher, panelId, closer, translate] of [
  ['Track', 1280, 800, '#lobby-tracks-toggle', '#track-chooser', '#track-choose-close', '18px 0'],
  ['Mode', 390, 844, '#lobby-modes-toggle', '#lobby-mode-options', '#mode-gallery-back', '0 8px'],
]) {
  test(`${surface} returns to the original control with its directional cut`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width, height });
    await page.goto('/');
    const opener = page.locator(launcher), panel = page.locator(panelId);
    await opener.click();
    await expect(panel).toBeVisible();
    await panel.evaluate(el => {
      const animate = el.animate.bind(el);
      el.animate = (frames, opts) => {
        if (Array.isArray(frames) && frames.at(-1)?.opacity === 0) window.menuReturnEnd = frames.at(-1).translate;
        return animate(frames, opts);
      };
    });
    const close = panel.locator(closer);
    await close.click();
    await expect(panel).toBeHidden();
    await expect(opener).toBeFocused();
    expect(await page.evaluate(() => window.menuReturnEnd)).toBe(translate);
  });
}
