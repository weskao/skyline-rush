import { expect, gotoHome, settled, test } from './helpers/test.js';
import { openLobbyModes } from './helpers/home-lobby.js';

const viewports = [
  { name: 'narrow portrait', viewport: { width: 320, height: 568 } },
  { name: 'short landscape', viewport: { width: 568, height: 320 } },
  { name: 'a book fold', viewport: { width: 844, height: 390 }, segments: [
    { left: 0, top: 0, width: 410, height: 390 }, { left: 434, top: 0, width: 410, height: 390 },
  ] },
];

async function assertUncovered(control) {
  await expect(control).toBeInViewport({ ratio: .98 });
  expect(await control.evaluate(node => {
    const r = node.getBoundingClientRect();
    return node.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
  })).toBe(true);
}

async function readBackdrop(screen) {
  return screen.evaluate(async node => {
    const art = getComputedStyle(node, '::before');
    const src = art.backgroundImage.match(/url\("([^"]+)"\)/)?.[1];
    if (!src) return null;
    const img = new Image();
    img.src = src;
    await img.decode();
    return { src, width: img.naturalWidth, displayWidth: parseFloat(art.width), hitTest: art.pointerEvents };
  });
}

for (const { name, viewport, segments } of viewports) {
  test.describe(name, () => {
    test.use({ viewport, hasTouch: true, isMobile: true, reducedMotion: 'reduce', locale: 'zh-TW' });
    test('reuses artwork without covering the track status or mode controls', async ({ page }, info) => {
      await page.addInitScript(segments => {
        const context = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
          return kind.startsWith('webgl') ? null : context.call(this, kind, ...args);
        };
        if (segments) Object.defineProperty(window, 'viewport', { configurable: true, value: { segments } });
      }, segments);
      await gotoHome(page);
      await page.locator('#lobby-tracks-toggle').tap();
      const atlas = page.locator('#track-chooser');
      await settled(atlas);
      const art = await readBackdrop(atlas);
      expect(art, 'Atlas phone art decodes').not.toBeNull();
      expect(art.width).toBeGreaterThanOrEqual(art.displayWidth * 3);
      expect(art.hitTest).toBe('none');
      for (const id of ['track-chooser-title', 'track-choose-close', 'track-choose-confirm', 'track-choose-selection', 'track-choose-state']) {
        await assertUncovered(atlas.locator('#' + id));
      }
      if (process.env.MOTORSPORT_VISUAL) await page.screenshot({ path: info.outputPath('atlas-with-mobile-art.png'), scale: 'css' });
      await atlas.locator('#track-choose-close').tap();
      await openLobbyModes(page, 'tap');

      const mode = page.locator('#lobby-mode-options');
      await expect(mode.locator('#mode-gallery-description')).not.toBeEmpty();
      expect((await readBackdrop(mode)).src).toEqual(art.src);
      for (const id of ['mode-gallery-title', 'mode-gallery-back', 'mode-gallery-done', 'mode-gallery-description']) {
        await assertUncovered(mode.locator('#' + id));
      }
      if (process.env.MOTORSPORT_VISUAL) await page.screenshot({ path: info.outputPath('mode-with-mobile-art.png'), scale: 'css' });
      const advanced = mode.locator('button[data-race-mode="custom"]');
      await advanced.tap();
      const rules = mode.locator('#race-mode-rules summary');
      await rules.scrollIntoViewIfNeeded();
      await assertUncovered(rules);
      await rules.tap();
      await expect(mode.locator('#race-mode-rules')).toHaveAttribute('open', '');
      await assertUncovered(mode.locator('#mode-gallery-done'));

      await page.emulateMedia({ forcedColors: 'active' });
      await expect.poll(() => readBackdrop(mode)).toBeNull();
    });
  });
}

test.describe('art fallback', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  test('controls keep working after backdrop download failure', async ({ page }) => {
    await page.route(/\/assets\/race-setup-mobile.*\.webp(?:\?|$)/, route => route.abort());
    await page.addInitScript(() => {
      const context = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
        return kind.startsWith('webgl') ? null : context.call(this, kind, ...args);
      };
    });
    await gotoHome(page);
    await page.locator('#lobby-tracks-toggle').tap();
    const atlas = page.locator('#track-chooser');
    await settled(atlas);
    await expect(readBackdrop(atlas)).rejects.toThrow();
    await assertUncovered(atlas.locator('#track-choose-confirm'));
    await atlas.locator('#track-choose-close').tap();
    await openLobbyModes(page, 'tap');
    const mode = page.locator('#lobby-mode-options');
    await assertUncovered(mode.locator('#mode-gallery-description'));
    await mode.locator('#mode-gallery-done').tap();
    await expect(mode).toBeHidden();
  });
});
