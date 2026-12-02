import { test } from './helpers/gameplay-browser.js';
import { expect } from '@playwright/test';
import { ciTimeout } from './helpers/ci.js';

test.use({ viewport: { width: 1440, height: 900 }, hasTouch: false });

test('desktop race briefing scrolls independently of the start and navigation dock', async ({ gameplayPage: page }) => {
  test.setTimeout(ciTimeout(90_000));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const intro = page.locator('#intro');
  const setup = intro.locator('.lobby-setup');
  const dock = intro.locator('.intro-actions');
  const start = page.locator('#start-button');
  await expect(intro).toHaveCSS('display', 'grid');
  await expect(setup).toHaveCSS('overflow-y', 'auto');
  await expect(dock).toHaveCSS('display', 'grid');
  await expect(dock).toHaveCSS('position', 'fixed');
  expect((await dock.boundingBox()).width).toBeGreaterThan((await intro.boundingBox()).width + 100);
  await expect(intro.locator('.race-mode-tabs')).toHaveCSS('display', 'grid');
  const available = await intro.evaluate(node => (innerWidth - node.getBoundingClientRect().right) / innerWidth);
  expect(available).toBeGreaterThanOrEqual(.55);
  const before = await start.boundingBox();
  expect(before).not.toBeNull();
  for (const selector of ['#garage-button', '#practice-button', '.intro .history-button']) {
    const box = await page.locator(selector).boundingBox();
    expect(Math.abs(box.y - before.y)).toBeLessThanOrEqual(1);
  }
  await setup.evaluate(node => { node.scrollTop = node.scrollHeight; });
  await expect(start).toBeInViewport({ ratio: 1 });
  expect(await start.boundingBox()).toEqual(before);
  await expect(page.locator('#garage-button')).toBeInViewport({ ratio: 1 });
  await expect(page.locator('#practice-button')).toBeInViewport({ ratio: 1 });
  await expect(page.locator('.intro .history-button')).toBeInViewport({ ratio: 1 });
  await setup.evaluate(node => { node.scrollTop = 0; });
  await page.locator('#lobby-tracks-toggle').click();
  const chooser = page.locator('#track-chooser');
  await expect(chooser).toBeVisible();
  const card = chooser.locator('[data-track="coast"]');
  expect((await card.boundingBox()).height).toBeGreaterThanOrEqual(180);
  const artwork = chooser.locator('#track-choose-art');
  const rail = await chooser.locator('.track-chooser-footer').boundingBox();
  const catalog = await chooser.locator('.track-select').boundingBox();
  expect(rail.x + rail.width).toBeLessThanOrEqual(catalog.x + 1);
  await expect(artwork).toBeVisible();
  await expect(artwork).toHaveAttribute('src', /track-teasers\/coast\.jpg$/);
  await chooser.locator('[data-track="neon"]').click();
  await expect(artwork).toHaveAttribute('src', /track-teasers\/neon\.jpg$/);
  await card.click();
  await expect(card).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#track-choose-confirm').click();
  await expect(chooser).toBeHidden();
  await expect(artwork).not.toHaveAttribute('src', /.+/);
  await expect(start).toBeEnabled();
});

test('desktop race uses the original live gauge and outcome with a distinct result dock', async ({ gameplayPage: page }) => {
  test.setTimeout(ciTimeout(120_000));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.locator('#start-button').click();
  await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing', { timeout: ciTimeout(60_000) });
  await expect(page.locator('#speed')).toHaveCount(1);
  await expect(page.locator('.position-stat')).toHaveCSS('display', 'grid');
  const [dial, digits] = await Promise.all([page.locator('.speed-ticks').boundingBox(), page.locator('.speed-number').boundingBox()]);
  expect(dial).not.toBeNull();
  expect(digits).not.toBeNull();
  expect(digits.y).toBeGreaterThanOrEqual(dial.y);
  expect(digits.y + digits.height).toBeLessThanOrEqual(dial.y + dial.height + 1);
  await page.evaluate(() => {
    const race = window.gameplay.race;
    race.elapsed = 80;
    Object.assign(race.player, { distance: race.length - 10, speed: 60 });
  });
  await expect(page.locator('#race-overlay')).toBeVisible();
  await expect(page.locator('#result-stats')).toHaveCSS('display', 'grid');
  await expect(page.locator('#overlay-title')).toHaveAttribute('data-outcome', /^(victory|complete|failed)$/);
  await expect(page.locator('.overlay-buttons')).toHaveCSS('display', 'grid');
  await expect(page.locator('#again-button')).toBeInViewport({ ratio: 1 });
  await page.locator('#again-button').click();
  await expect(page.locator('body')).toHaveAttribute('data-phase', /countdown|racing/);
});

test('desktop showroom keeps one live canvas and static decoration while the catalog is reachable', async ({ gameplayPage: page }) => {
  test.setTimeout(ciTimeout(90_000));
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(page.locator('#garage-button')).toHaveCSS('animation-name', 'none');
  await page.locator('#garage-button').click();
  const garage = page.locator('#garage-screen');
  await expect(garage).toBeVisible();
  await expect(garage.locator('.garage-visual')).toHaveCSS('display', 'grid');
  const preview = garage.locator('#garage-preview');
  expect((await preview.boundingBox()).width).toBeGreaterThan(1440 * .63);
  await expect(page.locator('#world')).toHaveCount(1);
  await expect(garage.locator('.garage-section-nav')).toBeVisible();
  await page.locator('#garage-close').click();
  await expect(garage).toBeHidden();
  await expect(page.locator('#start-button')).toBeVisible();
  await expect(page.locator('#world')).toHaveCount(1);
});

test('tall portrait lobby uses a compact briefing and a separate icon navigation dock', async ({ gameplayPage: page }) => {
  test.setTimeout(ciTimeout(90_000));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const intro = page.locator('#intro');
  const start = page.locator('#start-button');
  await expect(intro.locator('.lobby-setup')).toHaveCSS('display', 'grid');
  await expect(intro.locator('.garage-button')).toHaveCSS('flex-direction', 'column');
  await expect(start).toBeInViewport({ ratio: 1 });
  expect((await start.boundingBox()).height).toBeGreaterThanOrEqual(44);
  await expect(page.locator('.intro .history-button')).toBeInViewport({ ratio: 1 });
  await page.locator('#lobby-tracks-toggle').click();
  await expect(page.locator('#track-chooser')).toBeVisible();
  await page.locator('#track-choose-close').click();
  await expect(page.locator('#track-chooser')).toBeHidden();
  await expect(start).toBeInViewport({ ratio: 1 });
});
