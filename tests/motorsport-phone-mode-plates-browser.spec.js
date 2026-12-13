import { ciTimeout } from './helpers/ci.js';
import { openLobbyModes } from './helpers/home-lobby.js';
import { expect, gotoHome, test } from './helpers/test.js';

const heading = '#lobby-mode-options > .mode-gallery-heading';
const featured = ['classic', 'endless', 'elimination'];

async function plate(button) {
  return button.evaluate(tile => {
    const native = getComputedStyle(tile);
    const rim = getComputedStyle(tile, '::before');
    const face = getComputedStyle(tile, '::after');
    return {
      nativeClip: native.clipPath,
      border: native.borderTopColor,
      rim: rim.backgroundImage,
      face: face.backgroundImage,
      faceInset: face.inset,
      decorationOnly: rim.pointerEvents === 'none' && face.pointerEvents === 'none',
      faceCut: face.clipPath,
    };
  });
}

for (const [name, width, height, locale] of [
  ['portrait', 390, 844, 'zh-TW'],
  ['short landscape', 568, 320, 'en'],
]) {
  test.describe(name, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    test('touch lead plates expose mode and selection without changing hit targets', async ({ page }, info) => {
      test.setTimeout(ciTimeout(60_000));
      await page.addInitScript(value => localStorage.setItem('skyline-rush-locale', value), locale);
      await gotoHome(page);
      const opener = page.locator('#lobby-modes-toggle');
      const start = page.locator('#start-button');
      const startBefore = await start.boundingBox();
      await openLobbyModes(page, 'tap');
      const cards = featured.map(id => page.locator(`#lobby-mode-options button[data-race-mode="${id}"]`));
      for (const card of cards) {
        const draw = await plate(card);
        expect(draw).toMatchObject({ nativeClip: 'none', border: 'rgba(0, 0, 0, 0)', decorationOnly: true,
          faceCut: expect.stringMatching(/^polygon/), face: expect.stringMatching(/^linear-gradient/) });
        const rect = await card.boundingBox();
        expect(Math.min(rect.width, rect.height)).toBeGreaterThanOrEqual(43.98);
        expect(await card.evaluate(tile => {
          const label = tile.lastElementChild.getBoundingClientRect();
          const rect = tile.getBoundingClientRect();
          return label.width > 0 && label.left >= rect.left && label.right <= rect.right &&
            label.top >= rect.top && label.bottom <= rect.bottom;
        })).toBe(true);
      }
      const faces = await Promise.all(cards.map(async card => (await plate(card)).face));
      expect(new Set(faces).size).toBe(3);
      const selected = await plate(cards[0]);
      const idle = await plate(cards[1]);
      expect(selected.faceInset).not.toBe(idle.faceInset);
      await cards[1].tap();
      await expect(cards[1]).toHaveAttribute('aria-pressed', 'true');
      await expect(cards[0]).toHaveAttribute('aria-pressed', 'false');
      expect((await plate(cards[1])).rim).toBe(selected.rim);
      expect((await plate(cards[1])).faceInset).toBe(selected.faceInset);
      await expect(page.locator(heading).locator('h2')).toBeInViewport({ ratio: 1 });
      if (process.env.MOTORSPORT_VISUAL) await page.screenshot({ path: info.outputPath('phone-mode-plates.png'), scale: 'css' });
      await page.emulateMedia({ forcedColors: 'active' });
      expect((await plate(cards[1])).faceCut).toBe('none');
      await expect(cards[1]).toHaveAttribute('aria-pressed', 'true');
      await page.emulateMedia({ forcedColors: 'none' });
      await page.locator('#mode-gallery-done').tap();
      await expect(opener).toBeFocused();
      expect(await start.boundingBox()).toEqual(startBefore);
    });
  });
}
