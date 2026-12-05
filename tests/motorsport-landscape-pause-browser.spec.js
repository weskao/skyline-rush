import { expect, gotoHome, settled, test, waitForWorldFrame } from './helpers/test.js';

async function minimumLabelInset(control, label = null) {
  return control.evaluate((button, label) => {
    const box = button.getBoundingClientRect();
    const walker = document.createTreeWalker(label ? button.querySelector(label) : button, NodeFilter.SHOW_TEXT);
    const insets = [];
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (!node.textContent.trim() || node.parentElement.closest('[aria-hidden="true"], svg')) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const r of range.getClientRects()) {
        if (r.width > 0) insets.push([Math.min(r.left - box.left, box.right - r.right), Math.min(r.top - box.top, box.bottom - r.bottom)]);
      }
    }
    return { inline: Math.min(...insets.map(pair => pair[0]), insets.length ? Infinity : -1),
      block: Math.min(...insets.map(pair => pair[1]), insets.length ? Infinity : -1) };
  }, label);
}

for (const [width, height, locale] of [[844, 390, 'zh-TW'], [740, 360, 'en'], [320, 568, 'zh-TW'], [320, 568, 'en'], [390, 844, 'en'], [1440, 900, 'en']]) {
  test.describe(`Action label clearance ${width}×${height} ${locale}`, () => {
    const touch = width < 1000;
    const activate = touch ? 'tap' : 'click';
    test.use({ viewport: { width, height }, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce' });
    test('keeps visible labels clear of edges and preserves race navigation', async ({ page }) => {
      await page.addInitScript(value => {
        localStorage.setItem('skyline-rush-locale', value);
        localStorage.setItem('skyline-rush-music', 'off');
      }, locale);
      await gotoHome(page);
      await waitForWorldFrame(page);
      await expect(page.locator('html')).toHaveAttribute('lang', locale);
      await page.locator('#lobby-tracks-toggle')[activate]();
      const atlas = page.locator('#track-chooser');
      await settled(atlas);
      const card = atlas.locator('button.track-card-select[data-track="coast"]');
      expect((await minimumLabelInset(card, 'strong')).inline, 'track card title inset').toBeGreaterThanOrEqual(touch ? 10 : 12);
      const confirm = await minimumLabelInset(atlas.locator('#track-choose-confirm'), 'span:first-child');
      expect(confirm.inline, 'track confirmation inline inset').toBeGreaterThanOrEqual(touch ? 9 : 12);
      expect(confirm.block, 'track confirmation block inset').toBeGreaterThanOrEqual(5);
      await atlas.locator('#track-choose-close')[activate]();
      await expect(atlas).toBeHidden();
      await page.locator('#start-button')[activate]();
      await page.locator('#pause-button')[activate]();
      await expect(page.locator('body')).toHaveAttribute('data-phase', 'paused');
      const overlay = page.locator('#race-overlay');
      await settled(overlay);
      const touchControls = page.locator('#touch-controls');
      if (touch) {
        await expect(touchControls).toHaveAttribute('hidden', '');
        const art = touchControls.locator('.touch-actions .motorsport-art-icon > img[data-loaded="true"]');
        await expect(art).toHaveCount(3);
        for (const icon of await art.all()) await expect(icon).toHaveCSS('visibility', 'hidden', { timeout: 2000 });
      }
      for (const id of ['resume-button', 'again-button', 'pause-leave', 'pause-route-map']) {
        const control = overlay.locator('#' + id);
        await expect(control).toBeVisible();
        expect(await control.evaluate(button => {
          const box = button.getBoundingClientRect();
          const target = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
          return box.width >= 44 && box.height >= 44 && !!target && button.contains(target);
        }), id).toBe(true);
        const inset = await minimumLabelInset(control);
        expect(inset.inline, `${id} inline label inset`).toBeGreaterThanOrEqual(touch ? 9 : 12);
        expect(inset.block, `${id} block label inset`).toBeGreaterThanOrEqual(5);
      }
      const restart = overlay.locator('#again-button');
      const lines = await restart.locator('[data-i18n="result.again"]').evaluate(label => {
        const range = document.createRange();
        range.selectNodeContents(label);
        return new Set([...range.getClientRects()].map(rect => Math.round(rect.top))).size;
      });
      expect(lines, 'restart must not wrap into isolated characters').toBeLessThanOrEqual(locale === 'zh-TW' ? 1 : 2);
      await overlay.locator('#pause-route-map')[activate]();
      const preview = page.locator('#route-map-preview');
      await settled(preview);
      await preview.locator('.route-preview-close')[activate]();
      await expect(preview).toBeHidden();
      await expect(overlay.locator('#pause-route-map')).toBeFocused();
      await overlay.locator('#pause-leave')[activate]();
      const leave = page.locator('#leave-screen');
      await settled(leave);
      for (const id of ['leave-keep', 'leave-end', 'leave-home']) {
        const inset = await minimumLabelInset(leave.locator('#' + id));
        expect(inset.inline, `${id} inline label inset`).toBeGreaterThanOrEqual(touch ? 9 : 12);
        expect(inset.block, `${id} block label inset`).toBeGreaterThanOrEqual(5);
      }
      await leave.locator('#leave-close')[activate]();
      await expect(leave).toBeHidden();
      await overlay.locator('#resume-button')[activate]();
      await expect(page.locator('body')).toHaveAttribute('data-phase', /^(countdown|racing)$/);
      if (touch) await expect(touchControls.locator('.touch-fly img[data-loaded="true"]')).toBeVisible();
    });
  });
}
