import { expect, test, gotoHome } from './helpers/test.js';
import { toggleSettingsSection } from './helpers/settings-browser.js';
import { clickLobbyOption } from './helpers/home-lobby.js';
import { ciTimeout } from './helpers/ci.js';

function overlap(a, b) {
  return a.x < b.x + b.width - 1 && a.x + a.width - 1 > b.x &&
    a.y < b.y + b.height - 1 && a.y + a.height - 1 > b.y;
}

for (const [width, height, touch, locale] of [[1440,900,false,'en'], [390,844,true,'zh-TW'], [844,390,true,'en'], [320,568,true,'zh-TW']]) {
  test.describe(`tutorial HUD ${width}×${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce' });
    test('the same gauge face keeps the live tutorial prompt and original hit targets clear', async ({ page }, info) => {
      test.setTimeout(ciTimeout(60_000));
      await page.addInitScript(locale => {
        localStorage.setItem('skyline-rush-locale', locale);
        localStorage.setItem('skyline-rush-music', 'off');
        localStorage.setItem('skyline-rush-auto', 'off');
      }, locale);
      await gotoHome(page);
      await toggleSettingsSection(page, 'driving');
      await page.locator('#tutorial-open')[touch ? 'tap' : 'click']();
      const coach = page.locator('#tutorial-coach');
      await expect(coach).toHaveAttribute('data-step', 'throttle');
      await expect(page.locator('#countdown')).toBeHidden();
      const gauge = page.locator('.speedometer');
      const rim = gauge.locator('.speed-reference-rim');
      const fuel = page.locator('.flight-telemetry');
      await expect(gauge.locator('#speed')).toHaveText(/^\d+$/);
      await expect(gauge.locator('#speed-needle')).toHaveCount(1);
      await expect(gauge.locator('.speed-ticks > i')).toHaveCount(24);
      await expect(rim).toHaveCSS('opacity', '1');
      await expect(fuel).toHaveCSS('background-image', /^radial-gradient/);
      await expect(fuel).toHaveCSS('box-shadow', 'none');
      await expect(page.locator('#fuel-meter')).toHaveAttribute('aria-valuenow', /\d+/);
      const [g, f, c, clock] = await Promise.all([gauge.boundingBox(), fuel.boundingBox(), coach.boundingBox(), page.locator('#race-clock').boundingBox()]);
      for (const box of [g, f]) {
        expect(overlap(box, c), `coach does not cover the instruments: ${JSON.stringify({ gauge: g, fuel: f, coach: c })}`).toBe(false);
        expect(box.x).toBeGreaterThanOrEqual(-1);
        expect(box.x + box.width).toBeLessThanOrEqual(width + 1);
      }
      if (clock) expect(overlap(clock, c), 'coach keeps the live clock readable').toBe(false);
      if (width <= 340) {
        const styleScore = page.locator('#style-score');
        await expect(styleScore).toBeVisible();
        const score = await styleScore.boundingBox();
        expect(overlap(score, c), 'coach keeps style points readable on the narrow phone').toBe(false);
        expect(score.x + score.width).toBeLessThanOrEqual(width);
      }
      if (process.env.MOTORSPORT_VISUAL) await page.screenshot({ path: info.outputPath('tutorial-reference-hud.png'), scale: 'css' });
      await page.emulateMedia({ forcedColors: 'active' });
      await expect(rim).toHaveCSS('opacity', '0');
      await expect(page.locator('#fuel-meter')).toBeVisible();
      await page.locator('#tutorial-skip-step')[touch ? 'tap' : 'click']();
      await expect(coach).toHaveAttribute('data-step', 'left');
      await page.locator('#tutorial-exit')[touch ? 'tap' : 'click']();
      await expect(page.locator('body')).not.toHaveAttribute('data-tutorial', /.+/);
    });
  });
}

test.describe('portrait Obstacle Run with the large touch buttons', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  test('keeps the instrument pair low and side by side with the map above it', async ({ page }, info) => {
    test.setTimeout(ciTimeout(70_000));
    await page.addInitScript(() => {
      localStorage.setItem('skyline-rush-locale', 'zh-TW');
      localStorage.setItem('skyline-rush-controls', JSON.stringify({ version: 1, mode: 'buttons', hand: 'right' }));
    });
    await gotoHome(page);
    await clickLobbyOption(page, 'button[data-race-mode="gauntlet"]', 'tap');
    await page.locator('#start-button').tap();
    await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing', { timeout: ciTimeout(30_000) });
    await expect(page.locator('#countdown')).toBeHidden();
    const [gauge, charge, map] = await Promise.all(['.speedometer', '.flight-telemetry', '#race-route-map'].map(sel => page.locator(sel).boundingBox()));
    expect(gauge.x + gauge.width + 3).toBeLessThanOrEqual(charge.x);
    expect(Math.min(gauge.y, charge.y)).toBeGreaterThan(844 * .57);
    expect(map.x).toBeGreaterThan(390 * .66);
    const controls = await page.locator('#touch-controls [data-control]:visible').evaluateAll(nodes => nodes.map(node => {
      const { x, y, width, height } = node.getBoundingClientRect();
      return { x, y, width, height };
    }));
    expect(controls.length).toBeGreaterThan(2);
    expect(controls.some(control => overlap(control, gauge) || overlap(control, charge))).toBe(false);
    await expect(page.locator('#fuel-meter')).toBeVisible();
    if (process.env.MOTORSPORT_VISUAL) await page.screenshot({ path: info.outputPath('obstacle-run-perimeter-hud.png'), scale: 'css' });
  });
});

test.describe('short landscape Hybrid instruments', () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  test('keeps the right map and live readings without extra instrument frames', async ({ page }, info) => {
    test.setTimeout(ciTimeout(70_000));
    await page.addInitScript(() => {
      localStorage.setItem('skyline-rush-locale', 'zh-TW');
      localStorage.setItem('skyline-rush-hud-mode', 'hybrid');
      localStorage.setItem('skyline-rush-controls', JSON.stringify({ version: 1, mode: 'buttons', hand: 'right' }));
    });
    await gotoHome(page);
    await page.locator('#start-button').tap();
    await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing', { timeout: ciTimeout(30_000) });
    await expect(page.locator('#countdown')).toBeHidden();
    const gauge = page.locator('.speedometer'), fuel = page.locator('.flight-telemetry'), map = page.locator('#race-route-map');
    await expect(gauge).toHaveCSS('box-shadow', 'none');
    await expect(fuel).toHaveCSS('border-top-color', 'rgba(0, 0, 0, 0)');
    await expect(fuel).toHaveCSS('box-shadow', 'none');
    await expect(page.locator('#fuel-meter')).toBeVisible();
    await expect(page.locator('#nitro-meter')).toBeVisible();
    await expect(page.locator('#speed')).toHaveText(/^\d+$/);
    const [mapBox, fuelBox, toolbarBox] = await Promise.all([map, fuel, page.locator('.toolbar')].map(el => el.boundingBox()));
    expect(mapBox.x).toBeGreaterThan(844 * .65);
    expect(overlap(mapBox, toolbarBox)).toBe(false);
    expect(fuelBox.y).toBeGreaterThanOrEqual(mapBox.y + mapBox.height);
    if (process.env.MOTORSPORT_VISUAL) await page.screenshot({ path: info.outputPath('hybrid-landscape-hud.png'), scale: 'css' });
  });
});

for (const [width, height, touch, steering, hud, segments] of [
  [1440, 900, false, 'buttons', 'hybrid'],
  [390, 844, true, 'slide', 'hybrid'],
  [390, 740, true, 'buttons', 'competitive'],
  [1024, 768, true, 'buttons', 'competitive'],
  [844, 390, true, 'buttons', 'competitive', [
    { left: 0, top: 0, width: 410, height: 390 },
    { left: 434, top: 0, width: 410, height: 390 },
  ]],
]) {
  test.describe(`flight telemetry ${width}×${height}${segments ? ' book fold' : ''}`, () => {
    test.use({ viewport: { width, height }, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce' });
    test('shows live altitude and charge with no outer frame', async ({ page }, info) => {
      test.setTimeout(ciTimeout(75_000));
      await page.addInitScript(({ steering, hud, segments }) => {
        localStorage.setItem('skyline-rush-locale', 'zh-TW');
        localStorage.setItem('skyline-rush-hud-mode', hud);
        localStorage.setItem('skyline-rush-controls', JSON.stringify({ version: 1, mode: steering, hand: 'right' }));
        if (segments) Object.defineProperty(window, 'viewport', { configurable: true, value: { segments } });
      }, { steering, hud, segments });
      await gotoHome(page);
      await page.locator('#start-button')[touch ? 'tap' : 'click']();
      await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing', { timeout: ciTimeout(30_000) });
      await expect(page.locator('#countdown')).toBeHidden();
      if (segments) await expect(page.locator('body')).toHaveAttribute('data-fold-axis', 'vertical');
      const telemetry = page.locator('.flight-telemetry');
      expect(await telemetry.evaluate(node => {
        const style = getComputedStyle(node);
        return ['top', 'right', 'bottom', 'left'].filter(side =>
          parseFloat(style.getPropertyValue(`border-${side}-width`)) > 0 &&
          style.getPropertyValue(`border-${side}-color`) !== 'rgba(0, 0, 0, 0)');
      }), 'no painted perimeter').toEqual([]);
      await expect(telemetry).toHaveCSS('box-shadow', 'none');
      await expect(telemetry).toHaveCSS('background-image', /^radial-gradient/);
      await expect(telemetry.locator('.altitude-stat strong')).toBeVisible();
      await expect(telemetry.locator('#fuel-meter')).toHaveAttribute('aria-valuenow', /^\d+/);
      await expect(telemetry.locator('#nitro-meter')).toBeVisible();
      const panel = await telemetry.boundingBox();
      expect(panel.x).toBeGreaterThanOrEqual(0);
      expect(panel.x + panel.width).toBeLessThanOrEqual(width + 1);
      expect(panel.y).toBeGreaterThanOrEqual(0);
      expect(panel.y + panel.height).toBeLessThanOrEqual(height + 1);
      if (process.env.MOTORSPORT_VISUAL) await page.screenshot({ path: info.outputPath('borderless-flight-rail.png'), scale: 'css' });
      await page.emulateMedia({ forcedColors: 'active' });
      await expect(telemetry.locator('#fuel-meter')).toBeVisible();
      await expect(telemetry.locator('#nitro-meter')).toBeVisible();
    });
  });
}
