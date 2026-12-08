import { expect, gotoHome, test } from './helpers/test.js';

test.use({
  viewport: { width: 743, height: 340 },
  isMobile: true,
  hasTouch: true,
  locale: 'en-US',
  reducedMotion: 'reduce',
});

// Rendering a 3D race is unrelated to the layout and asset fallback under test.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const context = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type.startsWith('webgl') ? null : context.call(this, type, ...args);
    };
  });
});

const settingsNames = ['Driving controls', 'Display & HUD', 'Audio', 'Language'];
const progressNames = ['History', 'Daily challenge', 'Medals', 'Cloud save'];

async function expectFallbacks(nav, role, names, loaded) {
  const glyphs = [];
  for (const name of names) {
    const control = nav.getByRole(role, { name, exact: true });
    const art = control.locator('[data-art-icon]');
    const image = art.locator('img');
    const glyph = art.locator('.motorsport-art-fallback');
    await expect(control).toBeVisible();
    await expect(art).toHaveAttribute('aria-hidden', 'true');
    await expect(image).toHaveAttribute('data-loaded', String(loaded));
    await expect(image).toHaveCSS('visibility', 'hidden');
    await expect(glyph).not.toHaveText('');
    await expect(glyph).toBeVisible();
    glyphs.push(await glyph.textContent());
  }
  expect(new Set(glyphs).size).toBe(names.length);
}

test('short-landscape Settings and Progress have distinct fallback glyphs when raster requests fail', async ({ page }) => {
  await page.route(/\/motorsport-icons\/(driving|display|audio|language|history|daily|trophy|cloud)@3x\.webp(?:\?|$)/, route => route.abort());
  await gotoHome(page);
  await page.locator('#settings-button').tap();
  const settings = page.locator('.settings-sections');
  // The shorter screen must still expose the active translated label and fallback glyphs.
  await settings.getByRole('button', { name: 'Driving controls', exact: true }).tap();
  const selected = settings.locator('button[aria-pressed="true"]');
  const selectedLabel = selected.locator('.settings-tab-label');
  await expect(selectedLabel).toHaveText('Driving controls');
  await expect(selectedLabel).toHaveCSS('clip-path', 'none');
  await expect(selectedLabel).toBeInViewport({ ratio: 1 });
  await expectFallbacks(settings, 'button', settingsNames, false);
  const language = settings.getByRole('button', { name: 'Language', exact: true });
  const tabGlyph = language.locator('.motorsport-art-fallback');
  await expect(tabGlyph).toHaveText('◎');
  await language.tap();
  await expect(selectedLabel).toHaveText('Language');
  await expect(selectedLabel).toHaveCSS('clip-path', 'none');
  await expect(selectedLabel).toBeInViewport({ ratio: 1 });
  await expect(page.locator('#settings-language .motorsport-art-fallback')).toHaveText('◎');
  await settings.getByRole('button', { name: 'Audio', exact: true }).tap();
  await expect(page.locator('#settings-audio')).toBeVisible();
  await page.locator('#settings-close').tap();

  await page.locator('#intro .history-button').tap();
  const progress = page.locator('#history-tabs');
  await expectFallbacks(progress, 'tab', progressNames, false);
  await progress.getByRole('tab', { name: 'Cloud save', exact: true }).tap();
  await expect(page.locator('#history-panel-cloud')).toBeVisible();
});

test('short-landscape forced colors use readable glyphs even when the 3× art decoded', async ({ page }) => {
  await gotoHome(page);
  await page.locator('#settings-button').tap();
  const settings = page.locator('.settings-sections');
  const normalArt = settings.getByRole('button', { name: 'Driving controls', exact: true }).locator('img');
  await expect(normalArt).toHaveCSS('visibility', 'visible');
  expect(await normalArt.evaluate(img => [img.naturalWidth, img.naturalHeight, img.offsetWidth])).toEqual([72, 72, 24]);
  await expect(settings.locator('.motorsport-art-fallback').first()).toHaveCSS('visibility', 'hidden');

  await page.emulateMedia({ forcedColors: 'active' });
  await expectFallbacks(settings, 'button', settingsNames, true);
  await page.locator('#settings-close').tap();

  await page.locator('#intro .history-button').tap();
  const progress = page.locator('#history-tabs');
  await expectFallbacks(progress, 'tab', progressNames, true);
  const first = progress.getByRole('tab', { name: 'History', exact: true });
  await first.focus();
  await page.keyboard.press('ArrowRight');
  await expect(progress.getByRole('tab', { name: 'Daily challenge', exact: true })).toBeFocused();
  await expect(page.locator('#history-panel-daily')).toBeVisible();
});

for (const [name, width, height, locale] of [
  ['desktop', 1440, 900, 'en-US'],
  ['narrow phone', 320, 568, 'zh-TW'],
  ['short landscape', 743, 340, 'en-US'],
]) {
  test.describe(name, () => {
    test.use({ viewport: { width, height }, isMobile: name !== 'desktop', hasTouch: name !== 'desktop', locale });

    test('Done stays reachable outside the scroller and preserves the live setting', async ({ page }) => {
      await gotoHome(page);
      const gear = page.locator('#settings-button');
      const dialog = page.locator('#settings-panel');
      const activate = element => element[name === 'desktop' ? 'click' : 'tap']();
      await activate(gear);
      await activate(dialog.locator('[data-settings-section="display"]'));
      const done = dialog.getByRole('button', { name: locale === 'zh-TW' ? '完成' : 'Done', exact: true });
      await expect(done).toBeInViewport({ ratio: .99 });
      const reader = dialog.locator('.settings-content');
      const before = await done.boundingBox();
      expect(before.height).toBeGreaterThanOrEqual(44);
      expect((await reader.boundingBox()).y + (await reader.boundingBox()).height).toBeLessThan(before.y);
      await reader.evaluate(el => { el.scrollTop = el.scrollHeight; });
      expect(await done.boundingBox()).toEqual(before);

      await activate(dialog.locator('[data-settings-section="audio"]'));
      await expect(dialog.locator('#settings-audio')).toBeVisible();
      const sfx = dialog.locator('[data-audio="sfx"]');
      const started = await sfx.getAttribute('aria-checked');
      const changed = started === 'true' ? 'false' : 'true';
      await activate(sfx);
      await expect(sfx).toHaveAttribute('aria-checked', changed);
      await activate(done);
      await expect(dialog).toBeHidden();
      await expect(gear).toBeFocused();
      await activate(gear);
      await expect(sfx).toHaveAttribute('aria-checked', changed);
    });
  });
}
