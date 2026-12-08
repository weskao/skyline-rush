import { ciTimeout } from './helpers/ci.js';
import { test } from './helpers/gameplay-browser.js';
import { expect, settled, waitForHome } from './helpers/test.js';

async function expectShell(dialog) {
  await settled(dialog);
  await expect(dialog).toHaveCSS('background-image', /^radial-gradient\(/, { timeout: ciTimeout(2_000) });
  await expect(dialog).toHaveCSS('box-shadow', /inset/);
  await expect.poll(() => dialog.evaluate(panel => getComputedStyle(panel, '::backdrop').backgroundImage))
    .toMatch(/^radial-gradient\(/);
  expect(await dialog.evaluate(panel => {
    const bounds = panel.getBoundingClientRect();
    return bounds.width > 0 && bounds.height > 0 && bounds.top >= -1 && bounds.left >= -1 &&
      bounds.right <= innerWidth + 1 && bounds.bottom <= innerHeight + 1 &&
      panel.scrollWidth <= panel.clientWidth + 1;
  })).toBe(true);
}

async function expectReachable(button) {
  await expect(button).toBeInViewport({ ratio: 0.99 });
  expect(await button.evaluate(element => {
    const { left, top, width, height } = element.getBoundingClientRect();
    return width >= 44 && height >= 44 &&
      element.contains(document.elementFromPoint(left + width / 2, top + height / 2));
  })).toBe(true);
}

async function capture(page, info, name) {
  if (process.env.MOTORSPORT_VISUAL)
    await page.screenshot({ path: info.outputPath(name + '.png'), scale: 'css' });
}

for (const [name, viewport] of [
  ['desktop', { width: 1440, height: 900 }],
  ['phone portrait', { width: 390, height: 844 }],
  ['short phone landscape', { width: 743, height: 340 }],
]) {
  test.describe(name, () => {
    test.use({ viewport, hasTouch: name !== 'desktop', reducedMotion: 'reduce' });

    test('Home dialogs share a visible shell without losing controls or keyboard close', async ({ gameplayPage: page }, info) => {
      test.setTimeout(ciTimeout(90_000));
      await waitForHome(page);
      const settingsOpener = page.locator('#settings-button');
      const settings = page.locator('#settings-panel');
      const settingsClose = settings.locator('#settings-close');
      await settingsOpener.click();
      await expectShell(settings);
      await expectReachable(settingsClose);
      await settings.locator('[data-settings-section="audio"]').click();
      await expect(settings.locator('#mute-all')).toBeVisible();
      await settings.locator('#mute-all').click();
      await capture(page, info, 'settings-dialog');
      await page.keyboard.press('Escape');
      await expect(settings).toBeHidden();
      await expect(settingsOpener).toBeFocused();

      const history = page.locator('#history-screen');
      await page.locator('.history-button').click();
      await expectShell(history);
      await expectReachable(history.locator('#history-close'));
      await capture(page, info, 'history-dialog');
      await history.locator('#history-close').click();
      await expect(history).toBeHidden();

      if (name === 'desktop') {
        const release = page.locator('#whats-new-screen');
        await page.locator('#whats-new-open').click();
        await expectShell(release);
        await expectReachable(release.locator('#release-close'));
        await expectReachable(release.locator('#release-continue'));
        await capture(page, info, 'release-dialog');
        await release.locator('#release-continue').click();
        await expect(release).toBeHidden();

        await page.emulateMedia({ forcedColors: 'active' });
        await settingsOpener.click();
        await expect(settings).toHaveCSS('background-image', 'none');
        await page.keyboard.press('Tab');
        await page.keyboard.press('Shift+Tab');
        await expect(settingsClose).toBeFocused();
        await expect(settingsClose).toHaveCSS('outline-style', 'solid');
        await settingsClose.click();
        await expect(settings).toBeHidden();
      }
    });
  });
}

for (const [name, viewport] of [
  ['desktop', { width: 1440, height: 900 }],
  ['phone portrait', { width: 390, height: 844 }],
  ['short phone landscape', { width: 743, height: 340 }],
]) {
  test.describe(name, () => {
    test.use({ viewport, hasTouch: name !== 'desktop', reducedMotion: 'reduce' });

    test('pause and ordinary finish use the same bevel without blocking race navigation', async ({ gameplayPage: page }, info) => {
      test.setTimeout(ciTimeout(90_000));
      await waitForHome(page);
      const phase = page.locator('body');
      const overlay = page.locator('#race-overlay');
      await page.locator('#start-button').click();
      await page.evaluate(() => { window.gameplay.race.countdown = .01; });
      await expect(phase).toHaveAttribute('data-phase', 'racing');
      await page.locator('#pause-button').click();
      await expect(phase).toHaveAttribute('data-phase', 'paused');
      await settled(overlay.locator('.overlay-content'));
      const resume = overlay.locator('#resume-button');
      const pauseClose = overlay.locator('#pause-overlay-close');
      await expect(overlay.locator('#overlay-title')).toHaveText('Race paused');
      await expect(resume).toBeFocused();
      if (name === 'desktop') {
        await expect(overlay.locator('.overlay-route')).toHaveText('Coast');
        await expect(pauseClose).toHaveAccessibleName('Close pause menu');
        await expectReachable(pauseClose);
        await pauseClose.click();
        await expect(phase).toHaveAttribute('data-phase', 'racing');
        await page.locator('#pause-button').click();
        await expect(phase).toHaveAttribute('data-phase', 'paused');
        await settled(overlay.locator('.overlay-content'));
        await expect(resume).toBeFocused();
      } else {
        await expect(pauseClose).toBeHidden();
      }
      await expectReachable(resume);
      await expect(overlay).toHaveCSS('background-image', /^radial-gradient\(/);
      const plate = () => overlay.locator('.overlay-content').evaluate(el => {
        const paint = getComputedStyle(el, '::before');
        return { clip: paint.clipPath, pointer: paint.pointerEvents };
      });
      await expect.poll(plate).toEqual({ clip: expect.stringMatching(/^polygon/), pointer: 'none' });
      await expectReachable(overlay.locator('#again-button'));
      await expectReachable(overlay.locator('#pause-leave'));
      if (name === 'desktop') {
        await page.emulateMedia({ forcedColors: 'active' });
        await expect.poll(async () => (await plate()).clip).toBe('none');
        await expect(resume).toBeFocused();
        await page.emulateMedia({ forcedColors: 'none' });
      }
      const steel = await overlay.locator('#again-button').evaluate(button => getComputedStyle(button).backgroundImage);
      expect(steel).toContain('rgb(43, 70, 89)');
      await capture(page, info, 'pause-overlay');
      await resume.click();
      await expect(phase).toHaveAttribute('data-phase', 'racing');
      await page.evaluate(() => {
        const { race } = window.gameplay;
        race.elapsed = 80;
        for (const rival of race.rivals) rival.finishTime = 1;
        Object.assign(race.player, { distance: race.length - 10, speed: 60 });
      });
      await expect(phase).toHaveAttribute('data-phase', 'finished');
      await settled(overlay.locator('.overlay-content'));
      expect(await page.evaluate(() => window.gameplay.race.result.position)).toBeGreaterThan(1);
      await expect(overlay).toHaveCSS('background-image', /^radial-gradient\(/);
      await expect.poll(async () => (await plate()).clip).toBe('none');
      const again = overlay.locator('#again-button');
      await expectReachable(again);
      await capture(page, info, 'ordinary-results-overlay');
      await again.click();
      await expect(phase).toHaveAttribute('data-phase', /countdown|racing/);
    });
  });
}
