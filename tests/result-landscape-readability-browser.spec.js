import { expectResultScene } from './helpers/result-scene-browser.js';
import { test } from './helpers/gameplay-browser.js';
import { expect, settled, waitForWorldFrame } from './helpers/test.js';
import { selectLocale } from './helpers/locale-browser.js';
import { ciTimeout } from './helpers/ci.js';

for (const viewport of [{ width: 844, height: 390 }, { width: 568, height: 320 }]) {
  test.describe(`phone landscape result readability ${viewport.width}×${viewport.height}`, () => {
    test.use({ viewport, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    test('keeps the winner emblem over a clean timing row and reachable action rail', async ({ gameplayPage: page }, info) => {
      test.setTimeout(ciTimeout(55_000));
      await selectLocale(page, 'zh-TW');
      await waitForWorldFrame(page);
      await page.locator('#start-button').tap();
      await expect(page.locator('body')).toHaveAttribute('data-phase', 'countdown');
      await page.evaluate(() => { window.gameplay.race.countdown = .01; });
      await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing');
      await page.evaluate(() => {
        const race = window.gameplay.race;
        race.elapsed = 80;
        Object.assign(race.player, { distance: race.length - 10, speed: 60 });
      });
      await expect(page.locator('#overlay-title')).toHaveAttribute('data-outcome', 'victory');
      await settled(page.locator('#race-overlay .overlay-content'));
      await expectResultScene(page, 0.8);
      await expect(page.locator('.wave3-demo-results--earned')).toBeVisible();
      const measure = () => page.evaluate(() => {
        const panel = document.querySelector('#result-stats');
        const children = [...panel.children];
        const [, time, best, medal] = children.map(child => child.getBoundingClientRect());
        // A first place shows its rank once, as the laurel emblem above the timing row.
        const emblem = panel.querySelector('.desktop-result-winning-emblem').getBoundingClientRect();
        const noDividers = children.every(child => {
          const style = getComputedStyle(child);
          return ['borderBlockStartWidth', 'borderInlineEndWidth'].every(key => parseFloat(style[key]) === 0)
            && style.boxShadow === 'none';
        });
        const overlay = document.querySelector('#race-overlay');
        const action = overlay.querySelector('[data-primary-action]');
        const controls = [...overlay.querySelectorAll('button')].filter(button => {
          const rect = button.getBoundingClientRect();
          return rect.width && rect.height && getComputedStyle(button).visibility !== 'hidden';
        });
        const actionRect = action.getBoundingClientRect();
        const hit = button => {
          const r = button.getBoundingClientRect();
          return r.top >= 0 && r.bottom <= innerHeight + 1 && button.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
        };
        return {
          noDividers,
          sameTimingRow: time.top === best.top && time.right + 5 <= best.left && emblem.bottom <= time.top + 1,
          medalBeside: Math.abs(medal.top - time.top) < 2 && best.right + 5 <= medal.left,
          comfortableCopy: parseFloat(getComputedStyle(document.querySelector('#overlay-copy')).lineHeight) >= 16,
          primaryTarget: actionRect.height >= 44 && hit(action),
          secondaryTargets: controls.filter(button => button.closest('.overlay-buttons') || button.id === 'result-cloud-login' || button.matches('.wave3-demo-results__toggle')).every(button => button.getBoundingClientRect().height >= 44 && hit(button)),
          overflow: overlay.scrollWidth - overlay.clientWidth,
        };
      });
      if (process.env.OVERLAY_READABILITY_SHOTS) await page.screenshot({ path: `${process.env.OVERLAY_READABILITY_SHOTS}/results-${viewport.width}.png`, animations: 'disabled', scale: 'css' });
      console.log("READABILITY_GEOMETRY", JSON.stringify(await measure()));
      await expect.poll(measure).toEqual({ noDividers: true, sameTimingRow: true, medalBeside: true,
        comfortableCopy: true, primaryTarget: true, secondaryTargets: true, overflow: 0 });
      await page.locator('#again-button').tap();
      await expect(page.locator('body')).toHaveAttribute('data-phase', /countdown|racing/);
    });
  });
}
