import { ciTimeout } from './helpers/ci.js';
import { expect, gotoHome, settled, test, waitForWorldFrame } from './helpers/test.js';

const title = '#lobby-track-name', mode = '#lobby-mode-name';
const route = '#lobby-tracks-toggle', modeToggle = '#lobby-modes-toggle';
const rail = '#intro .lobby-setup';
const dimensions = (page, selector) => page.locator(selector).evaluate(el => {
  const { x, y, width, height } = el.getBoundingClientRect();
  const { scrollWidth, clientWidth } = el;
  return { x, y, width, height, scrollWidth, clientWidth };
});
const fontSize = (page, selector) => page.locator(selector).evaluate(el => parseFloat(getComputedStyle(el).fontSize));

test.describe('desktop Home briefing', () => {
  test.use({ viewport: { width: 1440, height: 900 }, hasTouch: false, reducedMotion: 'no-preference', locale: 'zh-TW' });

  test('enlarges the actual route and mode briefing without moving the action dock', async ({ page }, info) => {
    test.setTimeout(ciTimeout(65_000));
    await page.addInitScript(() => localStorage.setItem('skyline-rush-music', 'off'));
    await gotoHome(page);
    await waitForWorldFrame(page);
    const preview = page.locator('#lobby-hero-art');
    const routeButton = page.locator(route);
    const modeButton = page.locator(modeToggle);
    if (process.env.MOTORSPORT_VISUAL) {
      await page.screenshot({ path: info.outputPath('desktop-home-briefing-default.png'), scale: 'css' });
    }

    for (const viewport of [{ width: 1440, height: 900 }, { width: 1280, height: 720 }, { width: 1920, height: 1080 }]) {
      await page.setViewportSize(viewport);
      const briefing = await dimensions(page, rail);
      const dock = await dimensions(page, '#intro .intro-actions');
      expect(briefing.width).toBeGreaterThanOrEqual(viewport.width >= 1440 ? 305 : 282);
      expect(briefing.width).toBeLessThan(viewport.width * .24);
      expect(briefing.scrollWidth).toBeLessThanOrEqual(briefing.clientWidth + 1);
      expect(briefing.y + briefing.height).toBeLessThan(dock.y);
      expect(await fontSize(page, title)).toBeGreaterThanOrEqual(28);
      expect(await fontSize(page, route)).toBeGreaterThanOrEqual(13);
      expect(await fontSize(page, mode)).toBeGreaterThanOrEqual(16);
      expect(await fontSize(page, '#mode-rules-summary')).toBeGreaterThanOrEqual(12);
      expect(await fontSize(page, '.intro-controls > div:first-child')).toBeGreaterThanOrEqual(12);
      await expect(page.locator('#start-button')).toBeInViewport({ ratio: 1 });
      const { y, height } = await dimensions(page, '#lobby-tracks-toggle > span');
      const distance = await dimensions(page, '#lobby-race-distance');
      expect(y).toBeGreaterThanOrEqual(distance.y + distance.height + 4);
      expect(y + height).toBeLessThan(briefing.y + briefing.height);
    }

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.mouse.move(700, 300);
    const posterOpacity = await preview.evaluate(el => getComputedStyle(el).opacity);
    await routeButton.hover({ position: { x: 220, y: 20 } });
    await expect.poll(() => preview.evaluate(el => getComputedStyle(el).opacity)).not.toBe(posterOpacity);
    await expect(routeButton).toHaveAttribute('aria-expanded', 'false');
    const idleModeEdge = await modeButton.evaluate(el => getComputedStyle(el).borderTopColor);
    await modeButton.hover();
    await expect.poll(() => modeButton.evaluate(el => getComputedStyle(el).borderTopColor)).not.toBe(idleModeEdge);
    await expect(modeButton).toHaveAttribute('aria-expanded', 'false');
    if (process.env.MOTORSPORT_VISUAL) {
      await page.screenshot({ path: info.outputPath('desktop-home-briefing-hover.png'), scale: 'css' });
    }

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(preview).toHaveCSS('transition-duration', '0s');
    await page.emulateMedia({ forcedColors: 'active' });
    await routeButton.focus();
    await page.keyboard.press('Enter');
    await settled(page.locator('#track-chooser'));
    await page.keyboard.press('Escape');
    await expect(page.locator('#track-chooser')).toBeHidden();
    await expect(routeButton).toBeFocused();
    await page.emulateMedia({ forcedColors: 'none' });
    if (process.env.MOTORSPORT_VISUAL) await page.screenshot({ path: info.outputPath('desktop-home-briefing.png'), scale: 'css' });
  });
});

test.describe('touch Home briefing', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce', locale: 'zh-TW' });

  test('keeps readable portrait controls and real compact actions after rotation', async ({ page }, info) => {
    test.setTimeout(ciTimeout(65_000));
    await page.addInitScript(() => localStorage.setItem('skyline-rush-music', 'off'));
    await gotoHome(page);
    await waitForWorldFrame(page);
    if (process.env.MOTORSPORT_VISUAL) {
      await page.screenshot({ path: info.outputPath('portrait-home-briefing-default.png'), scale: 'css' });
    }
    expect(await fontSize(page, mode)).toBeGreaterThanOrEqual(16);
    expect(await fontSize(page, '#lobby-race-distance')).toBeGreaterThanOrEqual(12);
    const routeButton = page.locator(route);
    const modeButton = page.locator(modeToggle);
    const start = page.locator('#start-button');
    await expect(modeButton).toBeInViewport({ ratio: 1 });
    await expect(start).toBeInViewport({ ratio: 1 });
    await modeButton.tap();
    await expect(modeButton).toHaveAttribute('aria-expanded', 'true');
    await page.locator('#mode-gallery-back').tap();
    await expect(modeButton).toHaveAttribute('aria-expanded', 'false');
    if (process.env.MOTORSPORT_VISUAL) await page.screenshot({ path: info.outputPath('portrait-home-briefing.png'), scale: 'css' });

    for (const viewport of [{ width: 320, height: 568 }, { width: 844, height: 390 }]) {
      await page.setViewportSize(viewport);
      await expect(start).toBeInViewport({ ratio: 1 });
      await expect(routeButton).toBeVisible();
      const action = await dimensions(page, '#start-button');
      expect(action.height).toBeGreaterThanOrEqual(44);
      expect(action.x + action.width).toBeLessThanOrEqual(viewport.width + 1);
      await routeButton.tap();
      await settled(page.locator('#track-chooser'));
      await page.locator('#track-choose-close').tap();
      await expect(page.locator('#track-chooser')).toBeHidden();
    }
  });
});
