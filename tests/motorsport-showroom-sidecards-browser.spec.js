import { ciTimeout } from './helpers/ci.js';
import { test } from './helpers/gameplay-browser.js';
import { expect, waitForHome } from './helpers/test.js';

test.use({ viewport: { width: 1440, height: 900 }, hasTouch: false, reducedMotion: 'reduce' });

test('the desktop showroom sidecards distinguish live modes from the Daily challenge', async ({ gameplayPage: page }, info) => {
  test.setTimeout(ciTimeout(75_000));
  await waitForHome(page);
  const preview = page.locator('#home-mode-preview');
  const daily = page.locator('#daily-card');
  const challenge = page.locator('#daily-card-start');
  await expect(page.locator('#world')).toHaveAttribute('data-home-showroom', 'desktop', { timeout: ciTimeout(10_000) });
  await expect(preview).toHaveCSS('border-inline-start-color', 'rgb(63, 144, 199)');
  await expect(daily).toHaveCSS('border-inline-start-color', 'rgb(199, 149, 77)');
  for (const panel of [preview, daily]) {
    await expect(panel).toHaveCSS('background-image', /radial-gradient/);
    await expect(panel).toBeInViewport({ ratio: 1 });
  }
  await expect(preview).toHaveAttribute('data-mode', 'classic');
  await expect(page.locator('#home-mode-preview-title')).not.toBeEmpty();
  await expect(challenge).toBeEnabled();
  await challenge.focus();
  await expect(challenge).toBeFocused();
  await challenge.click({ trial: true });
  await page.screenshot({ path: info.outputPath('desktop-live-sidecards.png'), scale: 'css' });
  await page.emulateMedia({ forcedColors: 'active' });
  await expect(preview).not.toHaveCSS('border-inline-start-color', 'rgb(63, 144, 199)');
  await expect(challenge).toBeEnabled();
});
