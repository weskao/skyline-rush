import { expect, gotoHome, test } from './helpers/test.js';
import { openSettingsSection } from './helpers/settings-browser.js';

const cases = [
  { name: 'extra narrow landscape', viewport: { width: 480, height: 270 }, touch: true, compact: true },
  { name: 'short touch landscape', viewport: { width: 568, height: 270 }, touch: true, compact: true },
  { name: 'notched landscape', viewport: { width: 874, height: 419 }, touch: true, compact: true,
    safe: { top: 8, right: 48, bottom: 20, left: 12 } },
  { name: 'short desktop window', viewport: { width: 1280, height: 330 }, compact: true },
  { name: 'narrow phone portrait', viewport: { width: 320, height: 568 }, touch: true },
  { name: 'tablet', viewport: { width: 820, height: 1180 }, touch: true },
  { name: 'desktop', viewport: { width: 1440, height: 900 } },
  { name: 'book fold', viewport: { width: 844, height: 390 }, touch: true,
    pane: { left: 434, top: 0, width: 410, height: 390 },
    otherPane: { left: 0, top: 0, width: 410, height: 390 } },
  { name: 'tabletop fold', viewport: { width: 600, height: 900 }, touch: true, compact: true,
    pane: { left: 0, top: 0, width: 600, height: 390 },
    otherPane: { left: 0, top: 420, width: 600, height: 480 } },
];

for (const { name, viewport, touch = false, safe, pane, otherPane, compact } of cases) {
  test.describe(name, () => {
    test.use({ viewport, hasTouch: touch, isMobile: touch, locale: touch ? 'zh-TW' : 'en-US', reducedMotion: 'reduce' });
    test('fits Settings to the active screen and keeps controls independently scrollable', async ({ page }) => {
      if (pane) {
        await page.addInitScript(segments => Object.defineProperty(window, 'viewport', { value: { segments } }),
          [pane, otherPane].sort((a, b) => a.left - b.left || a.top - b.top));
      }
      await gotoHome(page);
      if (safe) await page.evaluate(insets => {
        for (const [side, inset] of Object.entries(insets)) document.body.style.setProperty('--safe-' + side, inset + 'px');
      }, safe);
      await openSettingsSection(page, 'display');
      const dialog = page.locator('#settings-panel');
      const content = dialog.locator('.settings-content');
      const close = dialog.locator('#settings-close');
      const done = dialog.locator('.settings-done');
      const box = await dialog.boundingBox();
      const contentBox = await content.boundingBox();
      const frame = pane ?? { left: 0, top: 0, ...viewport };
      expect(box.x).toBeGreaterThanOrEqual(frame.left + (safe?.left ?? 0) - 1);
      expect(box.y).toBeGreaterThanOrEqual(frame.top + (safe?.top ?? 0) - 1);
      expect(box.x + box.width).toBeLessThanOrEqual(frame.left + frame.width - (safe?.right ?? 0) + 1);
      expect(box.y + box.height).toBeLessThanOrEqual(frame.top + frame.height - (safe?.bottom ?? 0) + 1);
      // The shortest viewports and narrow fold panes still reserve about half
      // their usable modal height for settings, after the pinned controls.
      const minReadingShare = viewport.height < 300 || (pane && pane.width < 480) ? .48 : .57;
      expect(contentBox.height).toBeGreaterThanOrEqual(box.height * minReadingShare);
      expect(await content.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
      if (compact) {
        const nav = await dialog.locator('.settings-sections').boundingBox();
        expect(nav.x + nav.width).toBeLessThanOrEqual(contentBox.x + 1);
      }
      const actions = [close, done, ...await dialog.locator('[data-settings-section]').all()];
      for (const action of actions) {
        await expect(action).toBeInViewport({ ratio: .999 });
        const target = await action.boundingBox();
        expect(target.width).toBeGreaterThanOrEqual(43.9);
        expect(target.height).toBeGreaterThanOrEqual(43.9);
      }
      const initialActionBoxes = [await close.boundingBox(), await done.boundingBox()];
      const reset = dialog.locator('#vfx-reset');
      await reset.scrollIntoViewIfNeeded();
      await expect(reset).toBeInViewport({ ratio: .99 });
      expect(await close.boundingBox()).toEqual(initialActionBoxes[0]);
      expect(await done.boundingBox()).toEqual(initialActionBoxes[1]);
      expect(await content.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
      await openSettingsSection(page, 'audio');
      expect(await content.evaluate(el => el.scrollTop)).toBe(0);
      await expect(dialog.locator('#mute-all')).toBeVisible();
      await done.click();
      await expect(dialog).toBeHidden();
      await expect(page.locator('#settings-button')).toBeFocused();
    });
  });
}
