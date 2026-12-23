import { test } from './helpers/gameplay-browser.js';
import { expect } from '@playwright/test';
import { ciTimeout } from './helpers/ci.js';
import { openLobbyModes } from './helpers/home-lobby.js';
import { gotoHome, openGarage, settled, waitForWorldFrame } from './helpers/test.js';

test.use({ viewport: { width: 1440, height: 900 }, hasTouch: false });

test('desktop race briefing scrolls independently of the start and navigation dock', async ({ page }) => {
  test.setTimeout(ciTimeout(90_000));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await gotoHome(page);
  const intro = page.locator('#intro');
  const setup = intro.locator('.lobby-setup');
  const dock = intro.locator('.intro-actions');
  const start = page.locator('#start-button');
  await expect(intro).toHaveCSS('display', 'grid');
  await expect(setup).toHaveCSS('overflow-y', 'auto');
  await expect(dock).toHaveCSS('display', 'grid');
  await expect(dock).toHaveCSS('position', 'fixed');
  expect((await dock.boundingBox()).width).toBeGreaterThan((await intro.boundingBox()).width + 100);
  await openLobbyModes(page);
  await expect(page.locator('#lobby-mode-options')).toHaveCSS('display', 'grid');
  await page.locator('#mode-gallery-done').click();
  await expect(page.locator('#lobby-mode-options')).toBeHidden();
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
  await settled(chooser);
  const card = chooser.locator('[data-track="coast"]');
  expect((await card.boundingBox()).height).toBeGreaterThanOrEqual(180);
  const artwork = chooser.locator('#track-choose-art');
  const briefing = await chooser.locator('.track-chooser-footer').boundingBox();
  const catalog = await chooser.locator('.track-select').boundingBox();
  expect(catalog.y + catalog.height).toBeLessThanOrEqual(briefing.y + 1);
  expect(briefing.width).toBeGreaterThanOrEqual(catalog.width - 1);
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

test('desktop mode cards put mode artwork above readable labels without moving Start', async ({ page }, info) => {
  test.setTimeout(ciTimeout(90_000));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await gotoHome(page);
  const dockBefore = await page.locator('#start-button').boundingBox();
  await openLobbyModes(page);
  const modes = page.locator('#lobby-mode-options');
  const classic = modes.locator('button[data-race-mode="classic"]');
  const featured = modes.locator('button[data-race-mode="endless"]');
  const time = modes.locator('button[data-race-mode="time"]');
  const start = page.locator('#start-button');
  await expect(classic).toHaveAttribute('aria-pressed', 'true');
  await expect(modes.locator('[data-race-mode]')).toHaveCount(12);
  const [card, icon, label] = await Promise.all([classic.boundingBox(), classic.locator('.mode-glyph').boundingBox(), classic.locator('[data-i18n]').boundingBox()]);
  const secondary = await modes.locator('button[data-race-mode="custom"]').boundingBox();
  const [timeCard, eliminationCard] = await Promise.all([
    featured.boundingBox(), modes.locator('button[data-race-mode="elimination"]').boundingBox(),
  ]);
  expect(card.height).toBeGreaterThanOrEqual(108);
  expect(timeCard.height).toEqual(card.height);
  expect(eliminationCard.height).toEqual(card.height);
  expect(card.height).toBeGreaterThan(secondary.height + 32);
  expect(secondary.height).toBeGreaterThanOrEqual(44);
  expect(icon.height).toBeGreaterThanOrEqual(32);
  expect(icon.y + icon.height).toBeLessThanOrEqual(label.y);
  expect(label.x + label.width).toBeLessThanOrEqual(card.x + card.width);
  await time.click();
  await expect(time).toHaveAttribute('aria-pressed', 'true');
  await expect(classic).toHaveAttribute('aria-pressed', 'false');
  await classic.click();
  await expect(classic).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Tab');
  await expect(featured).toBeFocused();
  await modes.screenshot({ path: info.outputPath('desktop-mode-cards.png'), scale: 'css' });
  await page.locator('#mode-gallery-done').click();
  await expect(modes).toBeHidden();
  await expect(start).toBeInViewport({ ratio: 1 });
  expect(await start.boundingBox()).toEqual(dockBefore);
});

test('desktop race uses the original live gauge and outcome with a distinct result dock', async ({ gameplayPage: page }) => {
  test.setTimeout(ciTimeout(120_000));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.locator('#start-button').click();
  await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing', { timeout: ciTimeout(60_000) });
  await expect(page.locator('#speed')).toHaveCount(1);
  const [rank, clock] = await Promise.all([
    page.locator('.position-stat > .race-place').boundingBox(), page.locator('#race-clock').boundingBox(),
  ]);
  expect(clock.y).toBeGreaterThanOrEqual(rank.y + rank.height - 1);
  expect(clock.x).toBeLessThan(await page.evaluate(() => innerWidth * .15));
  const [dial, digits] = await Promise.all([page.locator('.speed-ticks').boundingBox(), page.locator('.speed-number').boundingBox()]);
  expect(dial).not.toBeNull();
  expect(digits).not.toBeNull();
  expect(digits.y).toBeGreaterThanOrEqual(dial.y);
  expect(digits.y + digits.height).toBeLessThanOrEqual(dial.y + dial.height + 1);
  const [energy, map, screenWidth] = await Promise.all([
    page.locator('.flight-telemetry').boundingBox(), page.locator('#race-route-map').boundingBox(), page.evaluate(() => innerWidth),
  ]);
  expect(dial.width).toBeGreaterThanOrEqual(236);
  expect(dial.x).toBeGreaterThanOrEqual(0);
  // The rank reads inside its plate: the dial shares the plate's edge, not the digits'.
  expect(dial.x).toBeCloseTo((await page.locator('.position-stat').boundingBox()).x, 0);
  expect(dial.x + dial.width).toBeLessThan(screenWidth * .33);
  expect(dial.y).toBeGreaterThan(clock.y + clock.height + 40);
  expect(map.y + map.height + 5).toBeLessThanOrEqual(energy.y);
  expect(energy.x).toBeGreaterThan(screenWidth * .72);
  expect(energy.x + energy.width).toBeLessThanOrEqual(screenWidth);
  expect(energy.x + energy.width).toBeCloseTo(map.x + map.width, 0);
  expect(map.x).toBeGreaterThan(screenWidth * .72);
  const screenHeight = await page.evaluate(() => innerHeight);
  for (const instrument of [dial, map, energy]) {
    expect(instrument.y + instrument.height).toBeLessThanOrEqual(screenHeight);
  }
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
  await openGarage(page);
  const garage = page.locator('#garage-screen');
  const preview = garage.locator('#garage-preview');
  const catalog = garage.locator('.garage-collection');
  const [stageBox, previewBox, catalogBox] = await Promise.all([
    garage.locator('.garage-layout').boundingBox(), preview.boundingBox(), catalog.boundingBox(),
  ]);
  expect(previewBox.width).toBeGreaterThan(stageBox.width * .60);
  expect(previewBox.x + previewBox.width).toBeLessThanOrEqual(catalogBox.x + 1);
  await expect(preview.locator('#world')).toBeVisible();
  await expect(page.locator('#world')).toHaveCount(1);
  await expect(garage.locator('.garage-section-nav:visible')).toHaveCount(1);
  await expect(catalog.locator('[data-car="roadster"]')).toBeInViewport();
  await page.locator('#garage-close').click();
  await expect(garage).toBeHidden();
  await expect(page.locator('#start-button')).toBeVisible();
  await expect(page.locator('#world')).toHaveCount(1);
});

test('tall portrait lobby uses a compact briefing and a separate icon navigation dock', async ({ page }, info) => {
  test.setTimeout(ciTimeout(90_000));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await gotoHome(page);
  await waitForWorldFrame(page);
  await expect(page.locator('#lobby-mode-name')).toHaveText(/\S/);
  const intro = page.locator('#intro');
  const start = page.locator('#start-button');
  await expect(intro.locator('.lobby-setup')).toHaveCSS('display', 'grid');
  await expect(intro.locator('.garage-button')).toHaveCSS('flex-direction', 'column');
  await expect(start).toBeInViewport({ ratio: 1 });
  expect((await start.boundingBox()).height).toBeGreaterThanOrEqual(44);
  const shortcuts = ['#garage-button', '#intro .history-button', '#practice-button'];
  const actions = await page.evaluate(selectors => selectors.map(selector => {
    const { x, y, width, height } = document.querySelector(selector).getBoundingClientRect();
    return { x, y, width, height };
  }), [...shortcuts, '#start-button']);
  const cta = actions.at(-1);
  for (const { x, y, width, height } of actions.slice(0, -1)) {
    expect(height).toBeGreaterThanOrEqual(44);
    expect(y + height).toBeLessThanOrEqual(cta.y);
    expect(x + width).toBeLessThanOrEqual(cta.x + cta.width);
  }
  expect(cta.width).toBeGreaterThan(actions[0].width * 2);
  await page.locator(shortcuts[0]).focus();
  for (const selector of [...shortcuts.slice(1), '#daily-card-open', '#daily-card-start', '#start-button']) {
    await page.keyboard.press('Tab');
    await expect(page.locator(selector)).toBeFocused();
  }
  await page.screenshot({ path: info.outputPath('home-390x844-en.png'), animations: 'disabled', scale: 'css' });
  const modes = page.locator('#lobby-modes-toggle');
  await modes.click();
  const modeOptions = page.locator('#lobby-mode-options');
  const current = modeOptions.locator('button[data-race-mode][aria-pressed="true"]');
  await expect(current).toBeInViewport({ ratio: .75 });
  expect((await current.boundingBox()).height).toBeGreaterThanOrEqual(44);
  expect((await modeOptions.boundingBox()).width).toBe(390);
  const back = page.locator('#mode-gallery-back');
  await expect(back).toBeInViewport({ ratio: 1 });
  await expect(back).toHaveCSS('min-height', '44px');
  await page.screenshot({ path: info.outputPath('mode-390x844-en.png'), animations: 'disabled', scale: 'css' });
  await back.click();
  await expect(current).toBeHidden();
  await expect(modes).toBeFocused();
  await page.locator('#lobby-tracks-toggle').click();
  await expect(page.locator('#track-chooser')).toBeVisible();
  await page.locator('#track-choose-close').click();
  await expect(page.locator('#track-chooser')).toBeHidden();
  await expect(start).toBeInViewport({ ratio: 1 });
});
