import { expect, gotoHome, test } from './helpers/test.js';
import { clickLobbyOption } from './helpers/home-lobby.js';

for (const [name, viewport, touch, muted] of [
  ['desktop keyboard and pointer', { width:1440, height:900 }, false, false],
  ['phone taps', { width:390, height:844 }, true, false],
  ['muted landscape', { width:844, height:390 }, true, true],
]) {
  test.describe(name, () => {
    test.use({ viewport, hasTouch: touch });
    test('plays each menu action once and keeps the existing mode selection sound', async ({ page }) => {
      await page.route(/^https:\/\//, route => route.abort());
      await page.addInitScript(muted => {
        // The production non-WebGL fallback keeps the DOM and real audio engine active.
        const getContext = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
          return kind.startsWith('webgl') ? null : getContext.call(this, kind, ...args);
        };
        localStorage.setItem('skyline-rush-music', 'off');
        localStorage.setItem('skyline-rush-sound', muted ? 'off' : 'on');
        window.menuNotes = [];
        const frequencies = new WeakMap(), set = AudioParam.prototype.setValueAtTime;
        AudioParam.prototype.setValueAtTime = function (value, time) {
          frequencies.set(this, value);
          return set.call(this, value, time);
        };
        const start = OscillatorNode.prototype.start;
        OscillatorNode.prototype.start = function (...args) {
          const frequency = frequencies.get(this.frequency);
          if ((this.type === 'triangle' && [620, 765, 945, 508].includes(frequency)) ||
              (this.type === 'sine' && frequency === 720)) window.menuNotes.push(frequency);
          return start.apply(this, args);
        };
      }, muted);
      await page.emulateMedia({ reducedMotion:'reduce' });
      await gotoHome(page);
      const activate = (selector) => page.locator(selector)[touch ? 'tap' : 'click']();
      const toggle = page.locator('#lobby-modes-toggle');
      if (touch) await toggle.tap(); else await toggle.press('Space');
      await expect(toggle).toHaveAttribute('aria-expanded', 'true');

      const mode = 'button[data-race-mode="custom"]';
      await clickLobbyOption(page, mode, touch ? 'tap' : 'click');
      await expect(page.locator(mode)).toHaveAttribute('aria-pressed', 'true');
      await clickLobbyOption(page, mode, touch ? 'tap' : 'click');
      await activate('#mode-gallery-back');
      await expect(toggle).toHaveAttribute('aria-expanded', 'false');
      await activate('#lobby-modes-toggle');
      await activate('#mode-gallery-done');
      await expect(toggle).toHaveAttribute('aria-expanded', 'false');
      await expect.poll(() => page.evaluate(() => window.menuNotes)).toEqual(muted ? [] : [620, 720, 765, 508, 620, 945]);
    });
  });
}
