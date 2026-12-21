import { test, expect, gotoHome, waitForRaceRunning } from './helpers/test.js';

for (const [width,height,touch] of [[1440,900,false],[390,844,true],[844,390,true],[320,568,true]]) {
  test.describe(`navigation ${width}x${height}`, () => {
    test.use({ viewport:{width,height},hasTouch:touch,isMobile:touch });
    test('local map is clipped, player fixed below centre, full map remains selectable', async ({page}) => {
      await page.addInitScript(() => {
        localStorage.setItem('skyline-rush-minimap-scope','nearby');
        localStorage.setItem('skyline-rush-music','off');
      });
      await gotoHome(page);
      await page.locator('#start-button').click();
      await waitForRaceRunning(page);
      const map=page.locator('#race-route-map > svg');
      await expect(map).toHaveAttribute('data-minimap-scope','nearby');
      await expect(map).toHaveAttribute('viewBox','0 0 112 112');
      await expect(map.locator('.route-nearby')).toBeVisible();
      await expect(map.locator('.route-navigation-road')).toBeVisible();
      await expect(map.locator('.route-navigation-travelled')).toHaveCount(1);
      const colors=await map.evaluate(root=>({local:getComputedStyle(root.querySelector('.route-navigation-travelled')).stroke,full:getComputedStyle(root.querySelector('.route-travelled')).stroke}));
      expect(colors.local).toBe(colors.full);
      await expect(map.locator(':scope > .route-overview-line')).toBeHidden();
      await expect(map.locator('[data-racer="YOU"]')).toHaveAttribute('cy','76.00');
      await expect(map.locator('.route-player-pointer')).toHaveAttribute('transform','translate(56.00 76.00) rotate(0)');
      await expect(map).toHaveCSS('overflow','hidden');
      const box=await map.boundingBox();
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x+box.width).toBeLessThanOrEqual(width+1);
      await page.evaluate(()=>{document.body.dataset.minimapScope='full';});
      await expect(map).toHaveAttribute('data-minimap-scope','full');
      await expect(map.locator('.route-nearby')).toBeHidden();
      await expect(map.locator(':scope > .route-overview-line')).toBeVisible();
    });
  });
}
