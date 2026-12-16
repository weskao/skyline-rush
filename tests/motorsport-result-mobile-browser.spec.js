import { test } from './helpers/gameplay-browser.js';
import { expect, settled, waitForHome, waitForWorldFrame } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';

for (const viewport of [{ width: 390, height: 844 }, { width: 844, height: 390 }]) {
  test.describe(`Motorsport pause and results ${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport, hasTouch: true, reducedMotion: 'reduce' });

    test('the mobile podium uses real state and retains reachable actions', async ({ gameplayPage: page }, info) => {
      test.setTimeout(ciTimeout(120_000));
      const body = page.locator('body');
      const overlay = page.locator('#race-overlay');
      const title = page.locator('#overlay-title');
      const stats = page.locator('#result-stats');
      const resume = page.locator('#resume-button');
      const again = page.locator('#again-button');
      const next = page.locator('#next-button');
      const pause = page.locator('#pause-button');
      const finish = async (rivalsFirst = false) => {
        await page.evaluate(last => {
          const race = window.gameplay.race;
          race.elapsed = 80;
          Object.assign(race.player, { distance: race.length - 10, speed: 60 });
          if (last) for (const rival of race.rivals) rival.finishTime = 1;
        }, rivalsFirst);
        await expect(body).toHaveAttribute('data-phase', 'finished');
        await settled(overlay.locator('.overlay-content'));
      };
      const canTap = async locator => {
        await expect(locator).toBeInViewport({ ratio: 1 });
        await expect.poll(() => locator.evaluate(button => {
          const box = button.getBoundingClientRect();
          return box.height >= 44 && box.width >= 44 &&
            button.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
        })).toBe(true);
      };
      const start = async () => {
        if (await body.getAttribute('data-phase') === 'ready') await page.locator('#start-button').tap();
        await expect(body).toHaveAttribute('data-phase', /countdown|racing/);
        await page.evaluate(() => { window.gameplay.race.countdown = .01; });
        await expect(body).toHaveAttribute('data-phase', 'racing');
      };
      await waitForHome(page);
      await waitForWorldFrame(page);
      await start();
      await pause.tap();
      await expect(resume).toBeFocused();
      await settled(overlay.locator('.overlay-content'));
      await canTap(resume);
      await resume.tap();
      await expect(body).toHaveAttribute('data-phase', 'racing');
      await finish();
      await expect(title).toHaveAttribute('data-outcome', 'victory');
      await expect(stats).toHaveCSS('display', 'grid');
      const accent = stats.locator(':scope > div').first();
      await expect(accent.locator('strong')).toHaveCSS('color', 'rgb(255, 208, 123)');
      const landscape = viewport.width > viewport.height;
      const gold = await accent.evaluate(card => getComputedStyle(card).borderBlockStartColor);
      if (landscape) {
        // The landscape panel deliberately flattens individual cards.
        await expect(accent).toHaveCSS('box-shadow', 'none');
        await expect(accent.locator('strong')).toHaveText(/^1\s*\/\s*8$/);
        await expect(stats.locator('.result-trophy-art')).toBeVisible();
      }
      await expect(next).toBeFocused();
      await canTap(next);
      await canTap(again);
      await page.screenshot({ path: info.outputPath('victory.png'), scale: 'css' });
      await again.tap();
      await start();
      await finish(true);
      await expect(title).toHaveAttribute('data-outcome', 'complete');
      await expect(stats).toHaveCSS('display', 'grid');
      if (landscape) {
        await expect(accent).toHaveCSS('box-shadow', 'none');
        await expect(accent.locator('strong')).toHaveCSS('color', 'rgb(212, 247, 255)');
        await expect(accent.locator('strong')).toHaveText(/^[2-8]\s*\/\s*8$/);
      } else {
        await expect(accent).not.toHaveCSS('border-block-start-color', gold);
      }
      await expect(stats.locator('.result-trophy-art')).toHaveCount(0);
      // The earlier win unlocked Neon; an ordinary finish does not revoke that progress.
      await expect(next).toBeFocused();
      await canTap(again);
      await page.screenshot({ path: info.outputPath('finish.png'), scale: 'css' });
      await again.tap();
      await expect(body).toHaveAttribute('data-phase', /countdown|racing/);
    });
  });
}
