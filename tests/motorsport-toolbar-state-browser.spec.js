import { ciTimeout } from './helpers/ci.js';
import { test } from './helpers/gameplay-browser.js';
import { expect, waitForHome } from './helpers/test.js';

async function expectToolbarSurfaces(page, sizes) {
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    const controls = await page.locator('.toolbar button.icon-button:visible').evaluateAll(buttons => buttons.map(button => {
      const { borderTopStyle, borderTopWidth, borderTopColor, borderTopLeftRadius } = getComputedStyle(button);
      const rect = button.getBoundingClientRect();
      return { id: button.id,
        outlined: borderTopStyle === 'solid' && parseFloat(borderTopWidth) >= 1 &&
          borderTopColor !== 'rgba(0, 0, 0, 0)' && parseFloat(borderTopLeftRadius) > 0,
        reachable: rect.width >= 44 && rect.height >= 44 &&
          rect.left >= 0 && rect.right <= innerWidth && rect.top >= 0 && rect.bottom <= innerHeight };
    }));
    expect(controls.length, `${width}×${height} toolbar`).toBeGreaterThan(0);
    for (const { id, ...state } of controls)
      expect(state, `${id} at ${width}×${height}`).toEqual({ outlined: true, reachable: true });
  }
}

for (const { width, height, touch } of [
  { width: 1440, height: 900, touch: false },
  { width: 743, height: 340, touch: true },
]) {
  test.describe(`pause toolbar ${width}x${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: touch, reducedMotion: 'reduce' });

    test('visible toolbar controls have permanent outlines at rest', async ({ gameplayPage: page }) => {
      test.setTimeout(ciTimeout(100_000));
      await waitForHome(page);
      const sizes = touch ? [[390, 844], [568, 320], [844, 390], [834, 1194]] : [[1440, 900], [1024, 768]];
      await expectToolbarSurfaces(page, sizes);
      await page.locator('#start-button').click();
      await page.evaluate(() => { window.gameplay.race.countdown = .01; });
      await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing');
      await expectToolbarSurfaces(page, sizes);

      await page.evaluate(() => {
        const race = window.gameplay.race;
        race.elapsed = 80;
        Object.assign(race.player, { distance: race.length - 10, speed: 60 });
      });
      await expect(page.locator('#race-overlay')).toBeVisible();
      await expectToolbarSurfaces(page, sizes);
      if (!touch) {
        await page.emulateMedia({ forcedColors: 'active' });
        await expectToolbarSurfaces(page, sizes);
      }
    });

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
