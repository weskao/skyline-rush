import { ciTimeout } from './helpers/ci.js';
import { dressedAs, HERO_MODEL, test } from './helpers/gameplay-browser.js';
import { expect, waitForHome } from './helpers/test.js';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce', locale: 'zh-TW' });

test('the portrait Home mode card paints the racing motif without changing its control', async ({ gameplayPage: page }, info) => {
  test.setTimeout(ciTimeout(80_000));
  await waitForHome(page);
  await expect(page.locator('#world')).toHaveAttribute('data-home-showroom', 'active', { timeout: ciTimeout(12_000) });
  const mode = page.locator('#lobby-modes-toggle');
  const motif = () => mode.evaluate(el => {
    const paint = getComputedStyle(el, '::before');
    return { art: paint.backgroundImage, size: paint.backgroundSize, mask: paint.maskImage, pointer: paint.pointerEvents };
  });
  await expect(mode).toHaveCSS('background-image', /linear-gradient\(145deg/, { timeout: ciTimeout(3_000) });
  await expect.poll(motif).toEqual({
    art: expect.stringContaining('mode-checkered@3x.webp'),
    size: '144px 48px',
    mask: expect.stringMatching(/linear-gradient.*linear-gradient/),
    pointer: 'none',
  });
  await expect(mode).toBeInViewport({ ratio: 1 });
  expect((await mode.boundingBox()).height).toBeGreaterThanOrEqual(70);
  await expect.poll(() => dressedAs(page), { timeout: ciTimeout(20_000) }).toBe(HERO_MODEL);
  await page.screenshot({ path: info.outputPath('portrait-live-mode-card.png'), scale: 'css' });
  await mode.tap();
  await expect(mode).toHaveAttribute('aria-expanded', 'true');
  await expect.poll(async () => (await motif()).art).not.toContain('mode-checkered@3x.webp');
  await page.locator('#mode-gallery-back').tap();
  await expect(mode).toHaveAttribute('aria-expanded', 'false');
  await page.setViewportSize({ width: 844, height: 390 });
  await expect.poll(async () => (await motif()).art).not.toContain('mode-checkered@3x.webp');
});
