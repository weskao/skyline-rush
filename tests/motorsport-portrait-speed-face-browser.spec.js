import { test } from './helpers/gameplay-browser.js';
import { expect, waitForHome } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';

test.use({ viewport: { width: 390, height: 844 }, locale: 'en-US', isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('skyline-rush-auto', 'off');
    localStorage.setItem('skyline-rush-controls', JSON.stringify({ version: 1, mode: 'buttons', hand: 'left', size: 'M' }));
  });
});

test('the portrait gauge uses broad live segments and keeps the road and controls clear', async ({ gameplayPage:page }, info) => {
  test.setTimeout(ciTimeout(85_000));
  await waitForHome(page);
  await page.locator('#start-button').tap();
  await expect(page.locator('body')).toHaveAttribute('data-phase','racing');
  await expect(page.locator('#countdown')).toBeHidden();
  const dial = page.locator('.telemetry > .speedometer');
  await expect(dial.locator('.speed-reference-rim')).toHaveCSS('opacity', '1');
  await expect(dial.locator('#speed')).toHaveCSS('font-style', 'italic');
  const ticks = dial.locator('.speed-ticks > i');
  await expect(ticks).toHaveCount(24);
  const read = () => dial.evaluate(el => {
    const parts = [...el.querySelectorAll('.speed-ticks > i')];
    const style = index => getComputedStyle(parts[index]);
    const unit = el.querySelector('.speed-number > span').getBoundingClientRect();
    const number = el.querySelector('#speed').getBoundingClientRect();
    return {
      tickWidth:parseFloat(style(0).width), tickHeight:parseFloat(style(0).height),
      unitBelow:unit.y >= number.bottom - 2,
      inactiveOpacity:Number(style(23).opacity),
      active:parts.filter(node => node.classList.contains('active')).length,
    };
  });
  const face = await read();
  expect(face.tickWidth).toBeGreaterThanOrEqual(5);
  expect(face.tickHeight).toBeGreaterThanOrEqual(10);
  expect(face.unitBelow).toBe(true);
  expect(face.inactiveOpacity).toBeLessThan(.6);
  const [speed, charge, controls, route] = await Promise.all([
    dial.boundingBox(), page.locator('.flight-telemetry').boundingBox(),
    page.locator('#touch-controls [data-control="boost"]').boundingBox(), page.locator('#race-route-map').boundingBox(),
  ]);
  // The portrait color cockpit moves charge to the upper right, so the low-left
  // speedometer and the right-side energy rail leave the road and pedals open.
  expect(charge.y).toBeGreaterThanOrEqual(route.y + route.height + 5);
  expect(charge.x + charge.width).toBeCloseTo(route.x + route.width, 0);
  expect(speed.x + speed.width / 2).toBeLessThan(charge.x + charge.width / 2);
  expect(charge.y + charge.height).toBeLessThan(speed.y);
  expect(speed.y + speed.height).toBeLessThan(controls.y);
  // Seed a realistic racing speed below the throttle-only cap. The gauge
  // still reads the real player's speed state, not a mocked HUD value.
  await page.evaluate(() => { window.gameplay.race.player.speed = 74; });
  await expect.poll(async () => (await read()).active).toBeGreaterThan(face.active);
  if (process.env.MOTORSPORT_VISUAL) {
    await dial.screenshot({ path: info.outputPath('matched-dial.png'), scale: 'css' });
    await page.screenshot({ path:info.outputPath('portrait-analog-gauge.png'),scale:'css' });
  }
  await page.emulateMedia({forcedColors:'active'});
  await expect(dial.locator('.speed-reference-rim')).toHaveCSS('opacity', '0');
  await expect.poll(async () => (await read()).tickWidth).toBeLessThan(face.tickWidth);
});
