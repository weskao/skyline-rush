import { test } from './helpers/gameplay-browser.js';
import { expect, waitForHome } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';
import { resizeTo } from './helpers/viewport.js';

for (const locale of ['en', 'zh-TW']) {
  test.describe(`roomy phone portrait progress ${locale}`, () => {
    test.use({ viewport: { width: 390, height: 844 }, locale: locale === 'en' ? 'en-US' : locale,
      hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    test.beforeEach(async ({ page }) => {
      await page.addInitScript(lang => {
        localStorage.setItem('skyline-rush-locale', lang);
        localStorage.setItem('skyline-rush-auto', 'off');
        localStorage.setItem('skyline-rush-controls', JSON.stringify({ version:1, mode:'buttons', hand:'left', size:'M' }));
      }, locale);
    });

    test('the real course percentage sits below rank without covering the map, road or controls', async ({ gameplayPage: page }, info) => {
      test.setTimeout(ciTimeout(85_000));
      await waitForHome(page);
      const shelf = page.locator('#landscape-race-progress');
      await expect(shelf).toBeHidden();
      await page.locator('#start-button').tap();
      await expect(page.locator('body')).toHaveAttribute('data-phase','racing',{ timeout:ciTimeout(25_000) });
      await expect(page.locator('#countdown')).toBeHidden();
      await expect(shelf).toBeVisible();
      await expect(shelf.locator('span')).toHaveText(locale === 'en' ? 'Race progress' : '比賽進度');
      await page.evaluate(() => {
        const race = window.gameplay.race;
        race.player.distance = race.length * .42;
      });
      await expect.poll(() => shelf.evaluate(el => {
        const value = el.querySelector('progress').value;
        return value >= 42 && value <= 45 && el.querySelector('output').textContent === `${value}%`;
      })).toBe(true);
      for (const [width,height,top] of [[390,844,0], [390,844,59], [360,800,59], [430,932,59]]) {
        await resizeTo(page,width,height,{top,bottom:top ? 34 : 0,left:0,right:0});
        const [bar,rank,map,roadSensor] = await Promise.all([shelf.boundingBox(), page.locator('.position-stat').boundingBox(),
          page.locator('#race-route-map').boundingBox(), page.locator('.speedometer').boundingBox()]);
        expect(bar.y-rank.y-rank.height).toBeGreaterThanOrEqual(4);
        expect(bar.x+bar.width).toBeLessThan(Math.min(map.x-6,width*.49));
        expect(bar.y+bar.height).toBeLessThan(Math.min(roadSensor.y, height*.29+top));
        await expect(page.locator('#race-route-map #distance')).toBeVisible();
        const pedals = await page.locator('#touch-controls [data-control="throttle"]').boundingBox();
        expect(pedals.y).toBeGreaterThan(bar.y+bar.height);
      }
      if (process.env.MOTORSPORT_VISUAL) {
        await page.screenshot({ path:info.outputPath(`portrait-progress-seeded-${locale}.png`),scale:'css' });
      }
      await page.emulateMedia({forcedColors:'active'});
      await expect(shelf).toBeHidden();
      await page.emulateMedia({forcedColors:'none'});
      await expect(shelf).toBeVisible();
      await resizeTo(page,344,882,{top:59,bottom:34,left:0,right:0});
      await expect(shelf).toBeHidden();
      await expect(page.locator('#race-route-map #distance')).toBeVisible();
    });
  });
}
