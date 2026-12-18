import { expectResultScene } from './helpers/result-scene-browser.js';
import { test } from './helpers/gameplay-browser.js';
import { expect, settled, waitForHome } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce', gameplaySearch: '?seed=12345' });
test.beforeEach(async ({ page }) => {
  await page.context().route(url => /^https?:$/.test(url.protocol) && !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname), route => route.abort());
  await page.addInitScript(() => {
    localStorage.setItem('skyline-rush-locale', 'zh-TW');
    localStorage.setItem('skyline-rush-music', 'off');
  });
});

test('portrait puts the real trophy before the timing cards without covering the receipt or Retry', async ({ gameplayPage: page }, info) => {
  test.setTimeout(ciTimeout(100_000));
  await waitForHome(page);
  await page.locator('#start-button').tap();
  await page.evaluate(() => { window.gameplay.race.countdown = .01; });
  await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing');
  await page.evaluate(() => {
    const race = window.gameplay.race;
    race.elapsed = 52;
    Object.assign(race.player, { distance: race.length - 10, speed: 60 });
  });
  await expect(page.locator('#overlay-title')).toHaveAttribute('data-outcome', 'victory');
  await settled(page.locator('#race-overlay .overlay-content'));
  await expectResultScene(page, 0.8);
  const trophy = page.locator('.result-trophy-art');
  await expect(trophy).toBeVisible();
  await expect(trophy).toHaveJSProperty('naturalWidth', 288);
  const result = await page.evaluate(() => {
    const reader = document.querySelector('#result-reader').getBoundingClientRect();
    const dock = document.querySelector('.overlay-buttons').getBoundingClientRect();
    const title = document.querySelector('#overlay-title').getBoundingClientRect();
    const badge = document.querySelector('#new-best').getBoundingClientRect();
    const art = document.querySelector('.result-trophy-art').getBoundingClientRect();
    const medal = document.querySelector('.result-trophy-art').closest('div').getBoundingClientRect();
    const time = document.querySelector('#result-stats > div:nth-child(2)').getBoundingClientRect();
    return {
      medalBottom: medal.bottom, timeTop: time.top, dockTop: dock.top, readerBottom: reader.bottom,
      titleHeight: title.height, trophyWidth: art.width, badgeBesideTitle: badge.left >= title.right + 3 &&
        badge.top < title.bottom && badge.bottom > title.top,
    };
  });
  expect(result.badgeBesideTitle).toBe(true);
  expect(result.titleHeight).toBeLessThan(result.trophyWidth / 2);
  expect(result.trophyWidth).toBeGreaterThanOrEqual(80);
  expect(result.medalBottom + 3).toBeLessThanOrEqual(result.timeTop);
  expect(result.readerBottom + 4).toBeLessThanOrEqual(result.dockTop);
  await expect(page.locator('.wave3-demo-results--earned')).toBeVisible();
  if (process.env.MOTORSPORT_VISUAL) await page.screenshot({ path: info.outputPath('color-portrait-result.png'), scale: 'css' });
  const receipt = page.locator('.wave3-demo-results__toggle');
  await expect(receipt).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('.wave3-demo-results__status')).toBeVisible();
  await expect(page.locator('.wave3-demo-results__disclaimer')).toBeHidden();
  await receipt.tap();
  await expect(receipt).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('.wave3-demo-results__disclaimer')).toBeVisible();
  await page.locator('#result-cloud-login').tap({ trial: true });
  await page.locator('#again-button').tap();
  await expect(page.locator('body')).toHaveAttribute('data-phase', /countdown|racing/);
});
