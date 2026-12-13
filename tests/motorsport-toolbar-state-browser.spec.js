import { ciTimeout } from './helpers/ci.js';
import { test } from './helpers/gameplay-browser.js';
import { expect, waitForHome } from './helpers/test.js';

for (const { width, height, touch } of [
  { width: 1440, height: 900, touch: false },
  { width: 743, height: 340, touch: true },
]) {
  test.describe(`pause toolbar ${width}x${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: touch, reducedMotion: 'reduce' });

    test('the Pause control shows the action it now performs and supports the existing input', async ({ gameplayPage: page }, info) => {
      test.setTimeout(ciTimeout(100_000));
      await waitForHome(page);
      const phase = page.locator('body');
      const button = page.locator('#pause-button');
      const pause = button.locator('[data-toolbar-glyph="pause"]');
      const resume = button.locator('[data-toolbar-glyph="resume"]');
      await page.locator('#start-button').click();
      await page.evaluate(() => { window.gameplay.race.countdown = .01; });
      await expect(phase).toHaveAttribute('data-phase', 'racing');
      await expect(button).toHaveAccessibleName('Pause race');
      await expect(button).toHaveAttribute('title', 'Pause · Esc');
      await expect(pause).toBeVisible();
      await expect(resume).toBeHidden();
      const bounds = await button.boundingBox();

      if (touch) await button.tap();
      else await page.keyboard.press('Escape');
      await expect(phase).toHaveAttribute('data-phase', 'paused');
      await expect(button).toHaveAccessibleName('Resume race');
      await expect(button).toHaveAttribute('title', 'Resume race · Esc');
      await expect(resume).toBeVisible();
      await expect(pause).toBeHidden();
      expect(await button.boundingBox()).toEqual(bounds);
      if (process.env.MOTORSPORT_VISUAL) await button.screenshot({ path: info.outputPath('toolbar-resume.png') });
      if (!touch) {
        await page.emulateMedia({ forcedColors: 'active' });
        await expect(resume).toBeVisible();
        await page.keyboard.press('Escape');
      } else await button.tap();
      await expect(phase).toHaveAttribute('data-phase', 'racing');
      await expect(pause).toBeVisible();
      await expect(resume).toBeHidden();
    });
  });
}
