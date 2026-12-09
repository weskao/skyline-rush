import { expect, gotoHome, test } from './helpers/test.js';
import { openSettingsSection } from './helpers/settings-browser.js';

const views = [
  { width: 480, height: 270, touch: true, locale: 'zh-TW' },
  { width: 320, height: 568, touch: true, locale: 'en-US' },
  { width: 390, height: 844, touch: true, locale: 'zh-TW' },
  { width: 820, height: 1180, touch: true, locale: 'en-US' },
  { width: 1440, height: 900, touch: false, locale: 'en-US' },
  { width: 844, height: 390, touch: true, locale: 'zh-TW', fold: true },
];

for (const { width, height, touch, locale, fold } of views) {
  test.describe(`${width}×${height}${fold ? ' book fold' : ''}`, () => {
    test.use({ viewport: { width, height }, hasTouch: touch, isMobile: touch, locale, reducedMotion: 'reduce' });

    test('read and operate individual settings without covering the modal actions', async ({ page }, info) => {
      if (fold) await page.addInitScript(() => Object.defineProperty(window, 'viewport', {
        value: { segments: [
          { left: 0, top: 0, width: 410, height: 390 },
          { left: 434, top: 0, width: 410, height: 390 },
        ] },
      }));
      await gotoHome(page);
      const dialog = page.locator('#settings-panel');
      const pane = dialog.locator('.settings-content');
      const close = dialog.locator('#settings-close');
      const done = dialog.locator('.settings-done');
      const fit = async control => {
        const [part, frame] = await Promise.all([control.boundingBox(), pane.boundingBox()]);
        expect(part.x).toBeGreaterThanOrEqual(frame.x - 1);
        expect(part.x + part.width).toBeLessThanOrEqual(frame.x + frame.width + 1);
        expect(part.y).toBeGreaterThanOrEqual(frame.y - 1);
        expect(part.y + part.height, `${control} ${JSON.stringify({ part, frame })}`).toBeLessThanOrEqual(frame.y + frame.height + 1);
      };
      await openSettingsSection(page, 'audio');
      // Keep the single English category word intact on the narrow four-tab rail.
      if (width === 320 && locale === 'en-US') {
        const languageTab = dialog.getByRole('button', { name: 'Language', exact: true });
        await expect(languageTab).toBeVisible();
        const label = languageTab.locator('span').last();
        const lineCount = () => label.evaluate(el => {
          const range = document.createRange();
          range.selectNodeContents(el);
          return range.getClientRects().length;
        });
        expect(await lineCount()).toBe(1);
        // Leave room for a wider system font, not just the CI runner's font.
        await label.evaluate(el => { el.style.letterSpacing = '.10em'; });
        expect(await lineCount()).toBe(1);
        const labelFits = await label.evaluate(el => {
          const range = document.createRange();
          range.selectNodeContents(el);
          const text = range.getBoundingClientRect();
          const button = el.closest('button').getBoundingClientRect();
          return text.left - button.left >= 2 && button.right - text.right >= 2;
        });
        expect(labelFits, 'wider Language text remains padded inside its button').toBe(true);
        await label.evaluate(el => { el.style.removeProperty('letter-spacing'); });
        const tabs = await dialog.locator('.settings-sections > button').all();
        expect(tabs).toHaveLength(4);
        for (const tab of tabs) {
          const { width: hitWidth, height: hitHeight } = await tab.boundingBox();
          expect(Math.min(hitWidth, hitHeight)).toBeGreaterThanOrEqual(44);
        }
      }
      const music = dialog.locator('[data-audio="music"]');
      const volume = music.locator('+ input[type=range]');
      await fit(music);
      await fit(volume);
      expect((await volume.boundingBox()).height).toBeGreaterThanOrEqual(44);
      if (process.env.SETTINGS_INTERIOR_SHOTS) await page.screenshot({
        path: info.outputPath('audio.png'), animations: 'disabled', scale: 'css',
      });
      const enabled = await music.getAttribute('aria-checked');
      await music.click();
      await expect(music).toHaveAttribute('aria-checked', enabled === 'true' ? 'false' : 'true');
      await music.click();
      await expect(music).toHaveAttribute('aria-checked', enabled);
      await volume.focus();
      await page.keyboard.press('Home');
      await expect(volume).toHaveValue('0');
      await page.keyboard.press('End');
      await expect(volume).toHaveValue('100');

      await openSettingsSection(page, 'driving');
      const assist = dialog.locator('#assist-button');
      await fit(assist);
      const spacing = await assist.evaluate(button => {
        const box = button.getBoundingClientRect();
        const visible = [...button.children].filter(child => child.getClientRects().length);
        const rects = visible.map(child => child.getBoundingClientRect());
        const contentTop = Math.min(...rects.map(rect => rect.top));
        const contentBottom = Math.max(...rects.map(rect => rect.bottom));
        return [box.height, contentTop - box.top, box.bottom - contentBottom,
          Number.parseFloat(getComputedStyle(button).marginBlockEnd)];
      });
      expect(spacing[0]).toBeGreaterThanOrEqual(44);
      expect(spacing[1]).toBeGreaterThanOrEqual(8);
      expect(spacing[2]).toBeGreaterThanOrEqual(8);
      expect(spacing[3]).toBe(0);
      if (process.env.SETTINGS_INTERIOR_SHOTS) await page.screenshot({
        path: info.outputPath('driving-assist.png'), animations: 'disabled', scale: 'css',
      });
      const auto = await assist.getAttribute('aria-pressed');
      await assist.click();
      await expect(assist).toHaveAttribute('aria-pressed', auto === 'true' ? 'false' : 'true');
      await assist.click();
      await expect(assist).toHaveAttribute('aria-pressed', auto);
      await dialog.locator('#ghost-enabled').check();
      await expect(dialog.locator('#ghost-enabled')).toBeChecked();
      await dialog.locator('[data-controls="mode"][value="buttons"]').check({ force: true });
      await expect(dialog.locator('[data-controls="mode"][value="buttons"]')).toBeChecked();

      await openSettingsSection(page, 'display');
      await expect(dialog.locator('.settings-option-group h4')).toHaveCount(4);
      const fps = dialog.locator('#target-fps + .custom-select > button');
      const originalActions = [await close.boundingBox(), await done.boundingBox()];
      await fps.click();
      const choices = dialog.getByRole('listbox');
      await expect(choices).toBeVisible();
      const [menu, reading] = await Promise.all([choices.boundingBox(), pane.boundingBox()]);
      expect(menu.x).toBeGreaterThanOrEqual(reading.x);
      expect(menu.x + menu.width).toBeLessThanOrEqual(reading.x + reading.width + 1);
      expect(menu.y).toBeGreaterThanOrEqual(reading.y);
      expect(menu.y + menu.height).toBeLessThanOrEqual(reading.y + reading.height + 1);
      expect(await close.boundingBox()).toEqual(originalActions[0]);
      expect(await done.boundingBox()).toEqual(originalActions[1]);
      if (process.env.SETTINGS_INTERIOR_SHOTS) await page.screenshot({
        path: info.outputPath('fps-options.png'), animations: 'disabled', scale: 'css',
      });
      await fps.press('End');
      await expect(choices.getByRole('option').last()).toBeInViewport();
      await fps.press('Escape');
      await expect(choices).toBeHidden();
      await expect(fps).toBeFocused();
      const fine = dialog.locator('.vfx-tuning');
      await fine.locator('summary').click();
      await expect(fine).toHaveAttribute('open', '');
      await expect(fine.locator('input[type=range]').first()).toBeInViewport({ ratio: .5 });
      await expect(fine.locator('summary')).toBeFocused();

      await openSettingsSection(page, 'language');
      const language = dialog.locator('#locale-select + .custom-select > button');
      await language.click();
      const target = locale === 'zh-TW' ? 'en' : 'zh-TW';
      await choices.getByRole('option', { name: target === 'en' ? 'English' : '繁體中文' }).click();
      await expect(dialog.locator('#locale-select')).toHaveValue(target);
      await expect(dialog.locator('#settings-title')).toHaveText(target === 'en' ? 'Game settings' : '遊戲設定');
      await expect(choices).toBeHidden();
      await expect(dialog).toBeVisible();
      expect(await pane.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
      await done.click();
      await expect(page.locator('#settings-button')).toBeFocused();
    });
  });
}

for (const viewport of [{ width: 844, height: 390 }, { width: 480, height: 270 }]) {
  test.describe(`${viewport.width}×${viewport.height} selected Settings label`, () => {
    test.use({ viewport, hasTouch: true, isMobile: true, locale: 'en-US', reducedMotion: 'reduce' });

    test('the active tab has padded text and leaves the input and modal actions reachable', async ({ page }) => {
      await gotoHome(page);
      await openSettingsSection(page, 'audio');
      const dialog = page.locator('#settings-panel');
      const close = dialog.locator('#settings-close');
      const done = dialog.locator('.settings-done');
      const actionRects = await Promise.all([close.boundingBox(), done.boundingBox()]);
      for (const name of ['Driving controls', 'Display & HUD', 'Audio', 'Language']) {
        const tab = dialog.getByRole('button', { name, exact: true }).and(dialog.locator('[data-settings-section]'));
        await tab.press('Enter');
        await expect(tab).toHaveAttribute('aria-pressed', 'true');
        await expect(tab).toBeFocused();
        await expect(dialog.getByRole('heading', { name, exact: true })).toBeInViewport();
        const labelFit = await tab.locator('.settings-tab-label').evaluate(label => {
          const tab = label.closest('button').getBoundingClientRect();
          const range = document.createRange();
          range.selectNodeContents(label);
          const text = range.getBoundingClientRect();
          return getComputedStyle(label).clipPath === 'none' &&
            tab.width >= 44 && tab.height >= 44 && text.width > 1 &&
            (label.textContent.includes(' ') || range.getClientRects().length === 1) &&
            text.left >= tab.left + 2 && text.right <= tab.right - 2 &&
            text.top >= tab.top + 2 && text.bottom <= tab.bottom - 2;
        });
        expect(labelFit, `${name} is readable inside the active button`).toBe(true);
        expect(await Promise.all([close.boundingBox(), done.boundingBox()])).toEqual(actionRects);
      }
      await openSettingsSection(page, 'audio');
      const music = dialog.locator('[data-audio="music"]');
      const volume = music.locator('+ input[type=range]');
      await expect(music).toBeInViewport({ ratio: 1 });
      await expect(volume).toBeInViewport({ ratio: 1 });
      const previous = await music.getAttribute('aria-checked');
      await music.click();
      await expect(music).toHaveAttribute('aria-checked', previous === 'true' ? 'false' : 'true');
      await done.click();
      await expect(page.locator('#settings-button')).toBeFocused();
    });
  });
}
