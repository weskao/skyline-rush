import { expect, gotoHome, settled, test } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';
import { openLobbyModes } from './helpers/home-lobby.js';

test.use({ viewport: { width: 1366, height: 850 }, reducedMotion: 'no-preference' });
test('the active mode gets one clipped ignition and sweep without moving the cards', async ({ page }) => {
  test.setTimeout(ciTimeout(60_000));
  await page.addInitScript(() => {
    const context = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
      return kind.startsWith('webgl') ? null : context.call(this, kind, ...args);
    };
    localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'low', comfortable: false }));
  });
  await gotoHome(page);
  await openLobbyModes(page);
  const pageModes = page.locator('#lobby-mode-options');
  const card = mode => pageModes.locator(`button[data-race-mode="${mode}"]`);
  const animations = button => button.evaluate(el => ['::before', '::after'].map(pseudo => {
    const s = getComputedStyle(el, pseudo);
    return [s.animationName, s.animationIterationCount, s.clipPath];
  }));
  const endless = card('endless');
  const rect = button => button.evaluate(el => el.getBoundingClientRect().toJSON());
  // Measure the selected-state effect after its parent gallery has slid in.
  await settled(endless);
  const before = await rect(endless);
  await endless.click();
  await expect(endless).toHaveAttribute('aria-pressed', 'true');
  const [rim, face] = await animations(endless);
  expect(rim).toEqual(['mode-rim-ignition', '1', expect.stringContaining('polygon')]);
  expect(face).toEqual(['mode-face-slipstream', '1', expect.stringContaining('polygon')]);
  expect(await rect(endless)).toEqual(before);
  expect((await animations(card('classic'))).map(row => row[0])).toEqual(['none', 'none']);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await card('classic').click();
  await expect(card('classic')).toHaveAttribute('aria-pressed', 'true');
  expect((await animations(card('classic'))).map(row => row[0])).toEqual(['none', 'none']);
  await page.emulateMedia({ reducedMotion: 'no-preference', forcedColors: 'active' });
  await endless.click();
  expect((await animations(endless)).map(row => row[0])).toEqual(['none', 'none']);
  await expect(endless).toHaveCSS('border-top-style', 'double');
});
