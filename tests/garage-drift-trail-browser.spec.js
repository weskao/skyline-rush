import { seedGtCareer } from './helpers/gt-progress.js';
import { test, expect, openGarage } from './helpers/test.js';
import { openGarageSection } from './helpers/garage-browser.js';
import { ciTimeout } from './helpers/ci.js';

for (const viewport of [{ width: 390, height: 844 }, { width: 844, height: 390 }, { width: 1440, height: 900 }]) {
  test('Garage drift preview and trial are independent at ' + viewport.width + '×' + viewport.height, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await seedGtCareer(page);
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await openGarage(page);
    await openGarageSection(page, 'effects');
    const category = page.locator('[data-vfx-category="drift-trail"]');
    await expect(category.locator('[data-skin]')).toHaveCount(6);
    const rainbow = category.locator('[data-skin="drift-trail-rainbow"]');
    const control = rainbow.locator('.garage-skin-preview-hitarea');
    await control.click();
    const preview = category.locator('[data-drift-preview]');
    await expect(preview).toHaveAttribute('data-drift-preview', 'drift-trail-rainbow');
    await preview.scrollIntoViewIfNeeded();
    await expect(preview).toHaveAttribute('data-live', 'true', { timeout: ciTimeout(18000) });
    await expect(preview).toHaveAttribute('data-motion', 'paused');
    await expect(preview.getByRole('button', { name: 'Replay · Live drift preview', exact: true })).toHaveCount(0);
    await expect(control).toHaveAttribute('aria-pressed', 'true');
    const loadout = page.locator('[data-loadout-category="drift-trail"]');
    await expect(loadout).toHaveAttribute('data-equipped-skin', 'drift-trail-basic');
    const img = rainbow.locator('.garage-vfx-art img');
    await img.scrollIntoViewIfNeeded();
    await expect(img).toHaveJSProperty('naturalWidth', 288);
    await rainbow.locator('.garage-skin-action').click();
    await expect(loadout).toHaveAttribute('data-equipped-skin', 'drift-trail-rainbow');
    await expect(loadout).toHaveAttribute('data-owned', 'false');

    await openGarageSection(page, 'cars');
    await page.locator('[data-car="crimson-gt"]').click();
    await openGarageSection(page, 'effects');
    await expect(loadout).toHaveAttribute('data-equipped-skin', 'drift-trail-rainbow');
    const arc = category.locator('[data-skin="drift-trail-arc"]');
    await arc.locator('.garage-skin-preview-hitarea').click();
    await expect(preview).toHaveAttribute('data-drift-preview', 'drift-trail-arc');
    await preview.scrollIntoViewIfNeeded();
    await expect(preview).toHaveAttribute('data-live', 'true', { timeout: ciTimeout(18000) });
    await expect(loadout).toHaveAttribute('data-equipped-skin', 'drift-trail-rainbow');
  });
}

test('Garage drift preview offers accessible pause, play and replay without equipping', async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await openGarage(page);
  await openGarageSection(page, 'effects');
  await page.locator('[data-skin="drift-trail-flame"] .garage-skin-preview-hitarea').click();
  const preview = page.locator('[data-drift-preview]');
  await preview.scrollIntoViewIfNeeded();
  const pause = preview.getByRole('button', { name: 'Pause · Live drift preview', exact: true });
  await expect(pause.locator('img[data-collectible-icon="pause"]')).toBeVisible();
  const { width, height } = await pause.boundingBox();
  expect(Math.round(Math.min(width, height))).toBeGreaterThanOrEqual(44);

  await pause.click();
  const play = preview.getByRole('button', { name: 'Play · Live drift preview', exact: true });
  await expect(play.locator('img[data-collectible-icon="play"]')).toBeVisible();
  await expect(preview).toHaveAttribute('data-motion', 'paused');
  await expect(play).toBeFocused();
  const settings = page.locator('[data-vfx="quality"]');
  for (const tier of ['ultra', 'low', 'medium', 'high']) {
    await settings.evaluate((control, value) => {
      control.value = value;
      control.dispatchEvent(new Event('input', { bubbles: true }));
    }, tier);
    await expect(preview).toHaveAttribute('data-quality', tier);
    await expect(preview).toHaveAttribute('data-motion', 'paused');
  }
  await play.press('Enter');
  await expect(pause.locator('img[data-collectible-icon="pause"]')).toBeVisible();
  await expect(preview).toHaveAttribute('data-motion', 'running');

  const canvas = await preview.locator('canvas').elementHandle();
  const loadout = page.locator('[data-loadout-category="drift-trail"]');
  await pause.click();
  await expect(preview).toHaveAttribute('data-motion', 'paused');
  const replay = preview.getByRole('button', { name: 'Replay · Live drift preview', exact: true });
  await expect(replay).toBeVisible();
  const hitArea = await replay.boundingBox();
  expect(Math.round(Math.min(hitArea.width, hitArea.height))).toBeGreaterThanOrEqual(44);
  await replay.focus();
  await replay.press('Enter');
  await expect(preview).toHaveAttribute('data-motion', 'running');
  await expect(replay).toBeFocused();
  expect(await preview.locator('canvas').evaluate((element, previous) => element === previous, canvas)).toBe(true);
  await expect(preview).toHaveAttribute('data-drift-preview', 'drift-trail-flame');
  await expect(loadout).toHaveAttribute('data-equipped-skin', 'drift-trail-basic');
  if (process.env.MOTORSPORT_VISUAL) await preview.screenshot({ path: info.outputPath('drift-preview-replay.png'), scale: 'css' });
});

for (const disableParallel of [false, true]) {
  test(`drift preview waits for linked shaders before first use ${disableParallel ? 'without parallel compilation' : 'with browser defaults'}`, async ({ page }) => {
    await page.addInitScript(disableParallel => {
      const prototype = WebGL2RenderingContext.prototype;
      const getProgramParameter = prototype.getProgramParameter;
      const getExtension = prototype.getExtension;
      if (disableParallel) prototype.getExtension = function (name) {
        return name === 'KHR_parallel_shader_compile' ? null : getExtension.call(this, name);
      };
      const getProgramInfoLog = prototype.getProgramInfoLog;
      const completed = new WeakSet();
      let checked = 0, pending = 0;
      // Observe both the extension's nonblocking result and the driver's synchronous fallback.
      const completion = 0x91b1;
      prototype.getProgramParameter = function (program, parameter) {
        const value = getProgramParameter.call(this, program, parameter);
        if ((parameter === completion || parameter === this.LINK_STATUS) && value === true) completed.add(program);
        return value;
      };
      prototype.getProgramInfoLog = function (program) {
        if (this.canvas.closest('[data-drift-preview]')) {
          checked++;
          if (!completed.has(program)) pending++;
        }
        return getProgramInfoLog.call(this, program);
      };
      window.driftProgramChecks = () => ({ checked, pending });
    }, disableParallel);
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await openGarage(page);
    await openGarageSection(page, 'effects');
    await page.locator('[data-skin="drift-trail-flame"] .garage-skin-preview-hitarea').click();
    const preview = page.locator('[data-drift-preview]');
    await preview.scrollIntoViewIfNeeded();
    await expect(preview).toHaveAttribute('data-live', 'true', { timeout: ciTimeout(18000) });
    await expect(preview).toHaveAttribute('data-car-model', /./, { timeout: ciTimeout(18000) });
    const checks = await page.evaluate(async () => {
      // Wait for the next paint after the production GLB replaces the procedural preview.
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return window.driftProgramChecks();
    });
    expect(checks.checked).toBeGreaterThan(0);
    expect(checks.pending).toBe(0);
  });
}
