import { expect } from '@playwright/test';
import { test } from './helpers/gameplay-browser.js';
import { ciTimeout } from './helpers/ci.js';

const film = page => page.getByRole('button', { name: 'Skip pre-race cinematic' });
const clock = page => page.locator('#countdown');
const start = page => page.locator('#start-button').click();
const number = page => page.locator('#countdown-number');

test('the pre-race film owns focus before the ordinary 3–2–1 countdown', async ({ gameplayPage: page }) => {
  test.setTimeout(ciTimeout(100_000));
  await page.evaluate(() => {
    window.preludeCountdownSamples = [];
    const number = document.querySelector('#countdown-number');
    const track = () => {
      if (document.body.hasAttribute('data-race-prelude') || document.querySelector('#countdown').hidden) return;
      const value = number.textContent;
      if (['3', '2', '1'].includes(value) && value !== window.preludeCountdownSamples.at(-1)) window.preludeCountdownSamples.push(value);
    };
    new MutationObserver(track).observe(document.body, {
      subtree: true, childList: true, attributes: true, attributeFilter: ['data-race-prelude', 'hidden', 'data-step'],
    });
  });
  await start(page);
  await expect(film(page)).toBeVisible({ timeout: ciTimeout(25_000) });
  await expect(film(page)).toBeFocused();
  await expect(clock(page)).toBeHidden();
  expect(await page.evaluate(() => window.gameplay.race.countdown)).toBe(3);
  await expect(film(page)).toBeHidden({ timeout: ciTimeout(16_000) });
  await expect(page.locator('#race-status')).toHaveText('RACING', { timeout: ciTimeout(12_000) });
  expect(await page.evaluate(() => window.preludeCountdownSamples)).toEqual(['3', '2', '1']);
});

test('Escape skips the film, not the countdown', async ({ gameplayPage: page }) => {
  test.setTimeout(ciTimeout(85_000));
  await start(page);
  await expect(film(page)).toBeVisible({ timeout: ciTimeout(25_000) });
  await expect(clock(page)).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(film(page)).toBeHidden();
  await expect(clock(page)).toBeVisible();
  await expect(number(page)).toHaveText('3');
});

test.describe('touch landscape', () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true });
  test('a tap away from the hint skips and starts at three', async ({ gameplayPage: page }) => {
    test.setTimeout(ciTimeout(85_000));
    await start(page);
    await expect(film(page)).toBeVisible({ timeout: ciTimeout(25_000) });
    await expect(film(page).getByText('Tap anywhere')).toBeVisible();
    await expect(clock(page)).toBeHidden();
    await page.touchscreen.tap(10, 10);
    await expect(film(page)).toBeHidden();
    await expect(clock(page)).toBeVisible();
    await expect(number(page)).toHaveText('3');
  });
});

test('Always skip persists after reload and leaves the normal countdown', async ({ gameplayPage: page }) => {
  test.setTimeout(ciTimeout(95_000));
  await page.locator('#settings-button').click();
  await page.locator('[data-settings-section="display"]').click();
  const pref = page.getByRole('checkbox', { name: 'Always skip the pre-race cinematic' });
  await pref.check();
  await page.reload();
  expect(await page.evaluate(() => localStorage.getItem('skyline-rush-skip-race-prelude-v1'))).toBe('1');
  await start(page);
  await expect(clock(page)).toBeVisible({ timeout: ciTimeout(25_000) });
  await expect(film(page)).toBeHidden();
  await expect(number(page)).toHaveText('3');
});


test.describe('countdown sound on a freshly drawn grid', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => { window.preludeTicks = []; });
    await page.route(url => url.pathname === '/src/race-audio-events.ts', async route => {
      const response = await route.fetch(), source = await response.text();
      const cue = /if \(count !== null && count !== previousCount\) sounds\.push\(["']tick["']\);/;
      if (!cue.test(source)) throw new Error('The countdown cue probe lost its anchor');
      await route.fulfill({ response, body: source.replace(cue, 'if (count !== null && count !== previousCount) { sounds.push("tick"); window.preludeTicks.push({ count, film: document.body.hasAttribute("data-race-prelude") }); }') });
    });
  });

  test('Space skips before the first audible tick and leaves exactly three ticks', async ({ gameplayPage: page }) => {
    test.setTimeout(ciTimeout(85_000));
    await start(page);
    await expect(film(page)).toBeVisible({ timeout: ciTimeout(25_000) });
    expect(await page.evaluate(() => window.preludeTicks)).toEqual([]);
    await page.keyboard.press('Space');
    await expect(film(page)).toBeHidden();
    await expect(number(page)).toHaveText('3');
    await expect(page.locator('#race-status')).toHaveText('RACING', { timeout: ciTimeout(12_000) });
    expect(await page.evaluate(() => window.preludeTicks)).toEqual([3, 2, 1].map(count => ({ count, film: false })));
  });
});
