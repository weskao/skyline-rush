import { test, expect, gotoHome } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';

test.use({ lowGraphics: false, viewport: { width: 1180, height: 780 } });
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'medium', enabled: true, comfortable: false })));
});

test('the actual Garage and return camera keep the existing car canvas and restore Home focus', async ({ page }) => {
  test.setTimeout(ciTimeout(120_000));
  await gotoHome(page);
  const opener = page.locator('#garage-button');
  const garage = page.locator('#garage-screen');
  await expect(page.locator("#world")).not.toHaveAttribute("data-frame-loading", /.*/, { timeout: ciTimeout(45_000) });
  await expect(opener).toBeEnabled();
  await page.locator('#world').evaluate(el => {
    window.navCamera = { canvas: el, visits: [] };
    // Canvas can be detached or portal-mounted without telling the studio camera where it lives.
    const closest = el.closest.bind(el);
    el.closest = selector => selector === '#garage-screen' ? null : closest(selector);
    const observer = new MutationObserver(() => {
      if (el.dataset.cinematicNavigation) window.navCamera.visits.push(el.dataset.cinematicNavigation);
    });
    observer.observe(el, { attributes: true, attributeFilter: ['data-cinematic-navigation'] });
  });
  await opener.click();
  await expect(garage).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.navCamera.visits.includes('garage')), { timeout: ciTimeout(25_000) }).toBe(true);
  await page.locator('#garage-close').click();
  await expect(garage).toBeHidden();
  await expect(opener).toBeFocused();
  await expect.poll(() => page.evaluate(() => window.navCamera.visits.includes('home')), { timeout: ciTimeout(25_000) }).toBe(true);
  expect(await page.evaluate(() => window.navCamera.canvas === document.querySelector('#world'))).toBe(true);
});

for (const [surface, width, height, launcher, panelId, closer, translate] of [
  ['Track', 1280, 800, '#lobby-tracks-toggle', '#track-chooser', '#track-choose-close', '18px 0'],
  ['Mode', 390, 844, '#lobby-modes-toggle', '#lobby-mode-options', '#mode-gallery-back', '0 8px'],
]) {
  test(`${surface} returns to the original control with its directional cut`, async ({ page }) => {
    test.setTimeout(ciTimeout(90_000));
    await page.setViewportSize({ width, height });
    await gotoHome(page);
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

test('Garage Inspect retains its move while Paint and Effects tabs keep the live canvas and camera', async ({ page }) => {
  test.setTimeout(ciTimeout(120_000));
  await gotoHome(page);
  const canvas = page.locator('#world');
  await expect(canvas).not.toHaveAttribute('data-frame-loading', /.*/, { timeout: ciTimeout(45_000) });
  await page.locator('#garage-button').click();
  const garage = page.locator('#garage-screen');
  await expect(garage).toBeVisible();
  await canvas.evaluate(el => {
    window.customizationCuts = { canvas: el, names: [] };
    new MutationObserver(() => {
      const cut = el.dataset.cinematicNavigation;
      if (cut && cut !== window.customizationCuts.names.at(-1)) window.customizationCuts.names.push(cut);
    }).observe(el, { attributes: true, attributeFilter: ['data-cinematic-navigation'] });
  });
  await garage.locator('#garage-studio-open').click();
  await expect(garage).toHaveAttribute('data-page', 'studio');
  const cuts = () => page.evaluate(() => window.customizationCuts.names);
  await expect.poll(cuts, { timeout: ciTimeout(25_000) }).toContain('inspect');
  const preview = garage.locator('#garage-preview');
  const yaw = await preview.getAttribute('data-camera-yaw');
  const paint = garage.locator('[data-garage-section=paints]');
  await paint.click();
  await expect(paint).toHaveAttribute('aria-pressed', 'true');
  await expect(garage.locator('.paint-options')).toBeVisible();
  await expect(canvas).not.toHaveAttribute('data-cinematic-navigation', /.+/);
  await expect(preview).toHaveAttribute('data-camera-yaw', yaw);
  const effects = garage.locator('[data-garage-section=effects]');
  await effects.click();
  await expect(effects).toHaveAttribute('aria-pressed', 'true');
  await expect(canvas).not.toHaveAttribute('data-cinematic-navigation', /.+/);
  await expect(preview).toHaveAttribute('data-camera-yaw', yaw);
  expect(await cuts()).toEqual(['inspect']);
  expect(await page.evaluate(() => window.customizationCuts.canvas === document.querySelector('#world'))).toBe(true);
  await garage.locator('#garage-studio-back').click();
  await expect(garage.locator('#garage-studio-open')).toBeFocused();
});
