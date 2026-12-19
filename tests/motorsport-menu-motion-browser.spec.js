import { expect, gotoHome, test } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';
import { clickLobbyOption } from './helpers/home-lobby.js';

const panels = [
  { name: 'mode', entrance: 'motorsport-menu-in', root: '#lobby-mode-options', opener: '#lobby-modes-toggle', rail: '.mode-gallery-layout', back: '#mode-gallery-back', active: 'button[data-race-mode][aria-pressed="true"]' },
  { name: 'track', entrance: 'motorsport-menu-shell', root: '#track-chooser', opener: '#lobby-tracks-toggle', rail: '#lobby-track-options', back: '#track-choose-close', active: '.track-card-select[aria-pressed="true"]' },
];
const motionName = (page, selector) => page.locator(selector).evaluate(el => getComputedStyle(el).animationName);

for (const [width, height, touch, fold] of [
  [1440, 900, false], [390, 844, true], [844, 390, true], [1024, 768, true], [844, 390, true, true],
]) {
  test.describe(`menu navigation ${width}×${height}${fold ? ' fold' : ''}`, () => {
    test.use({ viewport: { width, height }, hasTouch: touch, isMobile: touch });
    test('entrance, exit and focus preserve the real menu flow', async ({ page }) => {
      test.setTimeout(ciTimeout(75_000));
      if (fold) await page.addInitScript(() => Object.defineProperty(window, 'viewport', {
        configurable: true, value: { segments: [
          { left: 0, top: 0, width: 410, height: 390 }, { left: 434, top: 0, width: 410, height: 390 },
        ] },
      }));
      await gotoHome(page);
      if (fold) await expect(page.locator('body')).toHaveAttribute('data-fold-axis', 'vertical');
      for (const { name, entrance, root, opener, rail, back, active } of panels) {
        const panel = page.locator(root);
        const button = page.locator(opener);
        await button[touch ? 'tap' : 'click']();
        await expect(panel).toBeVisible();
        expect(await motionName(page, `${root} ${rail}`), name).toBe(entrance);
        const selected = panel.locator(active);
        await expect(selected).toBeVisible();
        await panel.evaluate(root => {
          window.srMenuExit = null;
          if (root instanceof HTMLDialogElement) {
            const close = root.close.bind(root);
            root.close = (...args) => { window.srMenuExit = +getComputedStyle(root).opacity; close(...args); };
          }
        });
        await page.locator(back)[touch ? 'tap' : 'click']();
        await expect(panel).toBeHidden();
        await expect(button).toBeFocused();
        if (name === 'track') expect(await page.evaluate(() => window.srMenuExit)).toBe(0);
        await button[touch ? 'tap' : 'click']();
        await expect(panel).toBeVisible();
        await expect.poll(() => panel.evaluate(el => +getComputedStyle(el).opacity)).toBe(1);
        // Browser Back bypasses the cosmetic animation without adding an extra history entry.
        await page.goBack();
        await expect(panel).toBeHidden();
        await expect(button).toBeFocused();
      }
    });
  });
}

test('reduced motion and Comfort leave the native controls immediately available', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await gotoHome(page);
  for (const { root, opener, rail } of panels) {
    const button = page.locator(opener);
    await button.click();
    await expect(page.locator(root)).toBeVisible();
    expect(await motionName(page, `${root} ${rail}`)).toBe('none');
    await page.keyboard.press('Escape');
    await expect(button).toBeFocused();
  }
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.locator('body').evaluate(el => el.classList.add('vfx-comfort'));
  await page.locator('#lobby-modes-toggle').click();
  expect(await motionName(page, '#lobby-mode-options .mode-gallery-layout')).toBe('none');
  await page.keyboard.press('Escape');
  await expect(page.locator('#lobby-modes-toggle')).toBeFocused();
});


test('Garage, Pause and Photo reveal controls without moving the live scene', async ({ page }) => {
  test.setTimeout(ciTimeout(70_000));
  await gotoHome(page);
  await page.locator('#garage-button').click();
  await expect(page.locator('#garage-screen')).toBeVisible();
  expect(await motionName(page, '#garage-screen .garage-heading')).toBe('motorsport-menu-in');
  expect(await motionName(page, '#world')).not.toContain('motorsport-menu-in');
  await page.locator('#garage-close').click();
  await expect(page.locator('#garage-screen')).toBeHidden();

  await clickLobbyOption(page, 'button[data-race-mode="free"]');
  await page.locator('#start-button').click();
  await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing', { timeout: ciTimeout(30_000) });
  await expect(page.locator('#countdown')).toBeHidden();
  await page.locator('#pause-button').click();
  await expect(page.locator('body')).toHaveAttribute('data-phase', 'paused');
  await expect(page.locator('#race-overlay')).toBeVisible();
  expect(await motionName(page, '#race-overlay .overlay-summary')).toBe('motorsport-overlay-in');
  await page.locator('#photo-open').click();
  await expect(page.locator('#photo-screen')).toBeVisible();
  expect(await motionName(page, '#photo-screen .photo-tools')).toBe('motorsport-menu-in');
  await page.locator('#photo-close').click();
  await expect(page.locator('#photo-open')).toBeFocused();
  await page.locator('#resume-button').click();
  await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing');
});
