import { test, expect } from './helpers/test.js';
import { readFileSync } from 'node:fs';

// Mount the actual stylesheet in isolation. This is a CSS state regression,
// not a claim that the live game or a physical GPU was profiled.
test('charge colours and steady warning and full meters avoid loops while retaining tutorial rewards', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.setContent('<body data-phase="paused" class="low-charge"><footer class="telemetry"><span class="boost-status" data-state="charging">RECHARGING</span><span class="boost-status" data-state="empty">EMPTY</span><div id="nitro-meter" class="nitro-meter is-max"><span class="nitro-segment"><i></i></span></div><div id="fuel-meter" class="fuel-track"><i></i></div></footer></body>');
  await page.addStyleTag({ content: readFileSync(new URL('../src/style.css', import.meta.url), 'utf8') });
  await page.addStyleTag({ content: readFileSync(new URL('../src/race-energy-finish.css', import.meta.url), 'utf8') });
  await expect(page.locator('[data-state="charging"]')).toHaveCSS('color', 'rgb(185, 217, 234)');
  await expect(page.locator('[data-state="empty"]')).toHaveCSS('color', 'rgb(255, 170, 163)');
  const values = await page.evaluate(() => {
    const body = document.body, meter = document.querySelector('#nitro-meter');
    const css = (selector, property) => getComputedStyle(document.querySelector(selector))[property];
    const result = [css('#nitro-meter', 'animationName'), css('.fuel-track i', 'animationName')];
    meter.className = 'nitro-meter is-low';
    result.push(css('.nitro-segment i', 'animationName'));
    body.dataset.phase = 'racing';
    result.push(css('.fuel-track i', 'animationName'), css('.nitro-segment i', 'animationName'));
    meter.className = 'nitro-meter is-max';
    result.push(css('#nitro-meter', 'animationName'));
    body.dataset.phase = 'paused'; body.dataset.tutorialReward = 'nitro';
    result.push(css('#nitro-meter', 'animationName'));
    return result;
  });
  expect(values).toEqual(['none', 'none', 'none',
    'none', 'none', 'none', 'reward-meter']);
});
