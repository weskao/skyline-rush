import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { test, expect, gotoHome } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';

// Real WebGL frames of the interactive menu moves, mid-move and settled, in every layout family.
// Opt-in evidence (CAPTURE_MENU=1): frames go to artifacts/cinematics/menu/, which is not committed.
const OUT = resolve('artifacts/cinematics/menu');
const LAYOUTS = [
  { name: 'desktop-16x9', width: 1600, height: 900 },
  { name: 'phone-portrait', width: 390, height: 844, touch: true },
  { name: 'phone-landscape', width: 844, height: 390, touch: true },
  { name: 'tablet', width: 820, height: 1180, touch: true },
  { name: 'fold-book', width: 844, height: 390, touch: true,
    segments: [{ left: 0, top: 0, width: 410, height: 390 }, { left: 434, top: 0, width: 410, height: 390 }] },
  { name: 'fold-tabletop', width: 720, height: 800, touch: true,
    segments: [{ left: 0, top: 0, width: 720, height: 388 }, { left: 0, top: 412, width: 720, height: 388 }] },
];

test.skip(!process.env.CAPTURE_MENU, 'capture run only (CAPTURE_MENU=1)');
test.use({ lowGraphics: false });

for (const layout of LAYOUTS) test.describe(layout.name, () => {
  test.use({ viewport: { width: layout.width, height: layout.height }, hasTouch: !!layout.touch });
  test(`menu moves keep the car in the active pane: ${layout.name}`, async ({ page }) => {
    test.setTimeout(ciTimeout(180_000));
    await page.addInitScript(segments => {
      localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'medium', enabled: true, comfortable: false }));
      if (!segments) return;
      Object.defineProperty(window, 'viewport', { configurable: true, value: undefined });
      Object.defineProperty(window, 'getWindowSegments', { configurable: true, value: () => segments });
    }, layout.segments ?? null);
    mkdirSync(OUT, { recursive: true });
    const shot = name => page.screenshot({ path: `${OUT}/${layout.name}-${name}.png` });
    const canvas = page.locator('#world');
    await gotoHome(page);
    await expect(canvas).not.toHaveAttribute('data-frame-loading', /.*/, { timeout: ciTimeout(45_000) });
    if (layout.segments) await expect(page.locator('body')).toHaveAttribute('data-fold-axis', /.+/);
    await shot('01-home');

    const garage = page.locator('#garage-screen'), preview = page.locator('#garage-preview');
    await page.locator('#garage-button').click();
    await page.waitForTimeout(240);
    await shot('02-garage-mid');
    await expect(garage).toBeVisible();
    await expect.poll(() => preview.getAttribute('data-car-in-frame'), { timeout: ciTimeout(20_000) }).toBe('true');
    await shot('03-garage-settled');

    await garage.locator('#garage-studio-open').click();
    await expect(garage).toHaveAttribute('data-page', 'studio');
    await garage.locator('[data-garage-section=effects]').click();
    await page.waitForTimeout(900);
    await shot('04-effects-rear');
    const drift = garage.locator('.garage-skin-card[data-skin^="drift-trail"] .garage-skin-preview-hitarea:not(:disabled)').first();
    if (await drift.count()) {
      await drift.scrollIntoViewIfNeeded();
      await drift.click();
      await page.waitForTimeout(240);
      await shot('05-effects-lowside-mid');
      await page.waitForTimeout(700);
      await expect.poll(() => preview.getAttribute('data-car-in-frame'), { timeout: ciTimeout(20_000) }).toBe('true');
      await shot('06-effects-lowside');
    } else test.info().annotations.push({ type: 'skipped', description: 'no previewable drift trail card' });
    await garage.locator('#garage-studio-back').click();
    await page.locator('#garage-close').click();
    await page.waitForTimeout(220);
    await shot('07-home-return-mid');
    await expect(garage).toBeHidden();
    await page.waitForTimeout(700);
    await shot('08-home-return-settled');
  });
});
