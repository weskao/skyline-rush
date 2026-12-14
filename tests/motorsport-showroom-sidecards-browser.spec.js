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
  await expect(preview).toHaveCSS('background-image', /radial-gradient/);
  await expect(preview).not.toHaveCSS('background-image', /daily-grid@3x\.webp/);
  // The Daily card now uses its own grid artwork on the shared frosted face,
  // not the live mode panel's radial spotlight.
  await expect(daily).toHaveCSS('background-image', /linear-gradient.+daily-grid@3x\.webp.+linear-gradient/);
  const dailyArt = await daily.evaluate(async card => {
    const { backgroundImage, backgroundSize, backdropFilter } = getComputedStyle(card);
    const src = backgroundImage.match(/url\("([^"]*\/daily-grid@3x\.webp)"\)/)?.[1];
    if (!src) return null;
    const image = new Image();
    image.src = src;
    await image.decode();
    return { source: [image.naturalWidth, image.naturalHeight], displayed: backgroundSize, glass: backdropFilter };
  });
  expect(dailyArt?.source).toEqual([432, 144]);
  expect(dailyArt?.displayed).toContain('144px 48px');
  expect(dailyArt?.glass).toContain('blur(5px)');
  for (const panel of [preview, daily]) await expect(panel).toBeInViewport({ ratio: 1 });
  await expect(preview).toHaveAttribute('data-mode', 'classic');
  await expect(page.locator('#home-mode-preview-title')).not.toBeEmpty();
  await expect(challenge).toBeEnabled();
  await challenge.focus();
  await expect(challenge).toBeFocused();
  await challenge.click({ trial: true });
  await page.screenshot({ path: info.outputPath('desktop-live-sidecards.png'), scale: 'css' });
  const dailyDetails = daily.locator('#daily-card-open');
  const history = page.locator('#history-screen');
  await dailyDetails.click();
  await expect(history.locator('#daily-board')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(history).toBeHidden();
  await expect(dailyDetails).toBeFocused();
  await page.emulateMedia({ forcedColors: 'active' });
  await expect(preview).not.toHaveCSS('border-inline-start-color', 'rgb(63, 144, 199)');
  await expect(challenge).toBeEnabled();
});
