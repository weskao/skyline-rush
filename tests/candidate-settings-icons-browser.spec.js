import { expect, gotoHome, test } from './helpers/test.js';
import { expectNativeActionArt } from './helpers/native-action-art.js';
import { openSettingsSection } from './helpers/settings-browser.js';

test.beforeEach(async ({ page }) => {
  // These actions only depend on the DOM. Use the real game's non-WebGL fallback.
  await page.addInitScript(() => {
    const canvasContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type.startsWith('webgl') ? null : canvasContext.call(this, type, ...args);
    };
  });
});

for (const [width, height] of [[1440, 900], [390, 844], [844, 390]]) {
  test.describe(`${width}×${height}`, () => {
    const phone = width < 1000;
    test.use({ viewport: { width, height }, hasTouch: phone, isMobile: phone, reducedMotion: 'reduce',
      locale: phone ? 'zh-TW' : 'en-US' });
    test('the native 3× layout artwork leaves the editor reachable', async ({ page }, info) => {
      await gotoHome(page);
      await openSettingsSection(page, 'driving');
      const edit = page.locator('#layout-edit');
      const label = phone ? '編輯觸控配置' : 'Edit touch layout';
      await expect(edit).toHaveAccessibleName(label);
      await expectNativeActionArt(edit, 'touch-layout', 24);
      if (process.env.MOTORSPORT_VISUAL) await page.screenshot({ path: info.outputPath('layout-icon.png'), scale: 'css' });

      await page.emulateMedia({ forcedColors: 'active' });
      await expect(edit.locator('[data-art-icon]')).toBeHidden();
      await expect(edit).toHaveAccessibleName(label);
      await edit[phone ? 'tap' : 'click']();
      await expect(page.locator('#layout-toolbar')).toBeVisible();
      await expect(page.locator('#settings-panel')).toBeHidden();
    });
  });
}

test('an unavailable layout icon collapses so the label and keyboard action still work', async ({ page }) => {
  await page.route(url => url.pathname.endsWith('/motorsport-icons/touch-layout@3x.webp'), route => route.abort());
  await gotoHome(page);
  await openSettingsSection(page, 'driving');
  const edit = page.getByRole('button', { name: 'Edit touch layout', exact: true });
  await expect(edit.locator('[data-art-icon] img')).toHaveAttribute('data-loaded', 'false');
  await expect(edit.locator('[data-art-icon]')).toBeHidden();
  await edit.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#layout-toolbar')).toBeVisible();
});
