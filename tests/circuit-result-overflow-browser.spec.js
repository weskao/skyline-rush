import { captureHooks, test } from './helpers/gameplay-browser.js';
import { expect, settled, waitForWorldFrame } from './helpers/test.js';
import { clickLobbyOption } from './helpers/home-lobby.js';
import { selectLocale } from './helpers/locale-browser.js';
import { ciTimeout } from './helpers/ci.js';
import { circuitResultBounds } from './helpers/circuit-result-bounds.js';

const scenarios = [
  { name: 'desktop', locale: 'zh-TW', laps: 3, sizes: [[1440, 900], [1280, 768], [1920, 1080]] },
  { name: 'touch', locale: 'en', laps: 5, sizes: [[390, 844], [320, 568], [568, 320], [844, 390], [820, 1180], [1180, 820]] },
  {
    name: 'tabletop fold', locale: 'zh-TW', laps: 5, axis: 'horizontal', sizes: [[884, 720]], segments: [
      { left: 0, top: 0, width: 884, height: 350 }, { left: 0, top: 370, width: 884, height: 350 },
    ],
  },
  {
    name: 'book fold', locale: 'en', laps: 3, axis: 'vertical', sizes: [[844, 390]], segments: [
      { left: 0, top: 0, width: 410, height: 390 }, { left: 434, top: 0, width: 410, height: 390 },
    ],
  },
];

for (const { name, locale, laps, sizes, axis, segments } of scenarios) test.describe('Circuit timing · ' + name, () => {
  test.use({
    viewport: { width: sizes[0][0], height: sizes[0][1] }, hasTouch: name !== 'desktop',
    isMobile: name !== 'desktop', reducedMotion: 'reduce',
  });
  test('keeps each full clock inside its cell and the real retry reachable', async ({ page, gameplayURL }) => {
    test.setTimeout(ciTimeout(95_000));
    if (segments) await page.addInitScript(segments => Object.defineProperty(window, 'viewport', { value: { segments } }), segments);
    await captureHooks(page);
    await page.goto(gameplayURL);
    if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
    await selectLocale(page, locale);
    await clickLobbyOption(page, 'button[data-race-mode="circuit"]');
    await expect(page.locator('#intro')).toHaveAttribute('data-lobby-track', 'harbor-circuit');
    await page.locator('#circuit-rules > summary').click();
    await page.locator('#circuit-laps + .custom-select').getByRole('combobox').click();
    await page.locator('#circuit-laps + .custom-select').getByRole('option', { name: String(laps), exact: true }).click();
    await waitForWorldFrame(page);
    await page.locator('#start-button').click();
    await expect(page.locator('body')).toHaveAttribute('data-phase', /countdown|racing/);
    await page.evaluate(() => { window.gameplay.race.countdown = .01; });
    await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing');
    const longRun = name === 'touch';
    const completed = await page.evaluate(async longRun => {
      const { race } = window.gameplay;
      const { stepRace } = await import('/src/game.js');
      // A valid long run has a three-digit minute field. Preserve all digits.
      if (longRun) race.elapsed = 6000;
      // Drive all real gates synchronously; do not insert result markup or patch layout.
      for (let i = 0; race.phase === 'racing' && i < 12_000; i++) stepRace(race, { throttle: true }, .05);
      return race.circuit.player.completed;
    }, longRun);
    expect(completed).toBe(laps);
    await expect(page.locator('body')).toHaveAttribute('data-phase', 'finished');
    await expect(page.locator('#overlay-title')).toHaveText(locale === 'en' ? 'Circuit complete' : '環道賽完成');
    if (axis) await expect(page.locator('body')).toHaveAttribute('data-fold-axis', axis);
    await settled(page.locator('#race-overlay .overlay-content'));
    await expect(page.locator('.wave3-demo-results--earned')).toBeVisible();
    const initial = await circuitResultBounds(page);
    expect(initial.clocks).toHaveLength(laps + 3);
    if (longRun) expect(initial.clocks[0]).toMatch(/^1\d{2}:\d{2}\.\d{2}$/);
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      await page.evaluate(() => document.fonts.ready);
      await expect.poll(async () => (await circuitResultBounds(page)).overflowing,
        { message: `${width}×${height}: timing text stays within its own cell on a single line` }).toEqual([]);
      const { clocks, horizontalOverflow } = await circuitResultBounds(page);
      expect(clocks).toEqual(initial.clocks);
      expect(horizontalOverflow).toBeLessThanOrEqual(1);
    }
    const retry = page.locator('#again-button');
    await retry.scrollIntoViewIfNeeded();
    await expect(retry).toBeInViewport();
    expect((await retry.boundingBox()).height).toBeGreaterThanOrEqual(44);
    await retry.click();
    await expect(page.locator('body')).toHaveAttribute('data-phase', /countdown|racing/);
    expect(await page.evaluate(() => window.gameplay.race.config.laps)).toBe(laps);
  });
});
