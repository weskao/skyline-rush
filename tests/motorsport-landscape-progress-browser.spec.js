import { ciTimeout } from './helpers/ci.js';
import { test } from './helpers/gameplay-browser.js';
import { expect, waitForHome } from './helpers/test.js';

test.use({ viewport:{ width:844, height:390 }, hasTouch:true, isMobile:true, reducedMotion:'reduce' });
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    // Competitive retains its circular radar. Hybrid uses the wide color layout.
    localStorage.setItem('skyline-rush-hud-mode', 'competitive');
    localStorage.setItem('skyline-rush-controls', JSON.stringify({ version:1, mode:'buttons', hand:'right' }));
    localStorage.setItem('skyline-rush-locale', 'zh-TW');
  });
});

test('roomy phone landscape shows the real course percentage without covering the toolbar', async ({ gameplayPage:page }, info) => {
  test.setTimeout(ciTimeout(90_000));
  await waitForHome(page);
  await page.locator('#start-button').tap();
  await expect(page.locator('body')).toHaveAttribute('data-phase','racing',{timeout:ciTimeout(25_000)});
  await expect(page.locator('#countdown')).toBeHidden();
  const map = page.locator('#race-route-map');
  await expect(map).toHaveAttribute('data-reference-dock','right');
  const shelf = page.locator('#landscape-race-progress');
  await expect(shelf).toBeVisible();
  await expect(shelf).toContainText('比賽進度');
  await page.evaluate(() => {
    const race = window.gameplay.race;
    race.player.distance = race.length * .42;
  });
  await expect.poll(() => shelf.evaluate(node => {
    const pct = node.querySelector('progress').value;
    const label = node.querySelector('output').textContent;
    return pct >= 42 && pct <= 45 && label === pct + '%';
  })).toBe(true);
  const [bar, toolbar, timer] = await Promise.all([shelf.boundingBox(), page.locator('.toolbar').boundingBox(), page.locator('#race-clock').boundingBox()]);
  expect(bar.y).toBeLessThan(27);
  expect(bar.x).toBeGreaterThan(80);
  expect(toolbar.x - (bar.x+bar.width)).toBeGreaterThan(6);
  expect(timer.x + timer.width).toBeLessThan(bar.x);
  await expect(map.locator('#distance')).toBeVisible();
  if (process.env.MOTORSPORT_VISUAL) await page.screenshot({path:info.outputPath('landscape-actual-progress.png'),scale:'css'});
  await page.setViewportSize({width:740,height:360});
  await expect(shelf).toBeHidden();
  await expect(map.locator('#distance')).toBeVisible();
});
