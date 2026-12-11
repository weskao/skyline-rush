import { expect } from '@playwright/test';
import { test, captureHooks, widenModelDeadline } from './helpers/gameplay-browser.js';
import { ciTimeout } from './helpers/ci.js';
import { chooseGarageAngle } from './helpers/garage-angle.js';
import { openGarage } from './helpers/test.js';

for (const [width, height, locale, text] of [
  [1440, 900, 'en', 'Fixed canopy · No door preview'],
  [320, 740, 'zh-TW', '固定式座艙罩・無法展示開門'],
  [844, 390, 'en', 'Fixed canopy · No door preview'],
]) {
  test(`Riftfin explains its fixed canopy without obscuring Garage controls at ${width}×${height}`, async ({ page, gameplayURL }) => {
    test.setTimeout(ciTimeout(90000));
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await captureHooks(page);
    await widenModelDeadline(page, true);
    await page.addInitScript(language => {
      for (const [key, value] of [['guide-seen', '1'], ['tutorial-completed', '1'], ['music', 'off'], ['sound', 'off'],
        ['whats-new-seen-v1', '999.0.0'], ['locale', language], ['vfx', JSON.stringify({ quality: 'low', enabled: false })]])
        localStorage.setItem('skyline-rush-' + key, value);
    }, locale);
    await page.goto(gameplayURL);
    await openGarage(page);

    const preview = page.locator('#garage-preview');
    const status = preview.locator('#garage-door-availability');
    const door = page.locator('#garage-doors');
    const pick = id => page.locator(`#garage-screen [data-car="${id}"]`).click();
    await expect(door).toBeVisible();
    await expect(status).not.toBeVisible();

    await pick('riftfin-t2');
    async function expectFixedCanopy() {
      await expect(door).toHaveCount(0);
      await expect(status).toHaveText(text, { timeout: ciTimeout(5000) });
      await expect(status).toBeInViewport({ ratio: 1 });
      await expect(preview).toHaveAccessibleDescription(text);
      await expect.poll(() => status.evaluate(el => {
        const note = el.getBoundingClientRect();
        const area = el.parentElement.getBoundingClientRect();
        return note.width > 0 && note.height > 0 && note.left >= area.left && note.right <= area.right
          && note.top >= area.top && note.bottom <= area.bottom;
      })).toBe(true);
      await expect(page.locator('#garage-pose-action')).toBeInViewport({ ratio: .99 });
    }
    await expectFixedCanopy();
    await page.locator('#garage-studio-open').click();
    await expectFixedCanopy();
    await chooseGarageAngle(page, 'side');
    await expect.poll(() => page.evaluate(() => {
      let hasRiftfin = false;
      window.gameScene.composer.passes[0].scene.traverse(node => {
        if (node.userData.garageModel === 'riftfin-t2') hasRiftfin = true;
      });
      return hasRiftfin;
    }), { timeout: ciTimeout(22000) }).toBe(true);
    await page.locator('#garage-pose-action').click();
    await expect(preview).toHaveAttribute('data-garage-mode', 'flight');
    await expectFixedCanopy();
    await page.locator('#garage-pose-action').click();
    await pick('crimson-gt');
    await expect(status).not.toBeVisible();
    await expect(door).toHaveAttribute('aria-checked', 'false');
  });
}
