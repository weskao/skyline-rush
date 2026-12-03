import { expect } from '@playwright/test';
import { test } from './helpers/gameplay-browser.js';
import { selectLocale } from './helpers/locale-browser.js';
import { settled } from './helpers/test.js';

// Teleports the running race over the line; rivalsFirst finishes every rival ahead (last place).
async function finishRace(page, { rivalsFirst = false, racing = 'RACING' } = {}) {
  await page.locator('#start-button').click();
  await expect(page.locator('#race-status')).toHaveText(racing);
  await page.evaluate(rivalsFirst => {
    const race = window.gameplay.race;
    race.elapsed = 80;
    Object.assign(race.player, { distance: race.length - 10, speed: 60 });
    if (rivalsFirst) for (const rival of race.rivals) rival.finishTime = 1;
  }, rivalsFirst);
  await expect(page.locator('#race-overlay')).toBeVisible();
}
const loseContext = page => page.evaluate(() => {
  window.lostContext = document.querySelector('#world').getContext('webgl2').getExtension('WEBGL_lose_context');
  window.lostContext.loseContext();
});

for (const [name, viewport, hasTouch] of [
  ['desktop', { width: 1440, height: 900 }, false],
  ['phone', { width: 390, height: 844 }, true],
  // Landscape splits results into summary | actions (tests/overlay-landscape-fit-browser.spec.js checks no scrolling).
  ['phone landscape', { width: 844, height: 390 }, true],
]) test.describe(`result actions ${name}`, () => {
  test.use({ viewport, hasTouch });

  test('podium metrics align above the placement badge', async ({ gameplayPage: page }, testInfo) => {
    await selectLocale(page, 'zh-TW');
    await finishRace(page, { racing: '比賽中' });
    const stats = page.locator('#result-stats');
    await expect(stats).toContainText('完賽名次徽章（僅展示）');
    await settled(page.locator('.overlay-content'));
    await settled(stats.locator('.result-trophy-art'));
    if (process.env.RESULT_STATS_SHOTS) {
      await page.screenshot({ path: testInfo.outputPath(`${process.env.RESULT_STATS_SHOTS}.png`) });
    }
    const [rank, time, best, badge] = await stats.locator(':scope > div').evaluateAll(nodes => nodes.map(node => {
      const { top, bottom, width } = node.getBoundingClientRect();
      return { top, bottom, width, fits: node.scrollWidth <= node.clientWidth };
    }));
    expect(rank.top).toBe(time.top);
    expect(rank.top).toBe(best.top);
    expect(rank.width).toBeCloseTo(time.width, 0);
    expect(rank.width).toBeCloseTo(best.width, 0);
    expect(badge.top).toBeGreaterThanOrEqual(rank.bottom);
    expect([rank, time, best, badge].every(stat => stat.fits)).toBe(true);
    const trophy = await stats.locator('.result-trophy-art').boundingBox();
    const medal = await stats.getByText('金牌', { exact: true }).boundingBox();
    expect(medal.x).toBeGreaterThan(trophy.x + trophy.width);
    await page.locator('#next-button').click({ trial: true });
  });

  // WebGL context handling does not depend on the viewport: one phone run each.
  if (name === 'phone') test('a restored graphics context clears the warning so results stay usable', async ({ gameplayPage: page }) => {
    await finishRace(page);
    await loseContext(page);
    await expect(page.locator('#error-message')).toBeVisible();
    await page.evaluate(() => window.lostContext.restoreContext());
    await expect(page.locator('#error-message')).toBeHidden();
    await page.locator('#again-button').click();
    await expect(page.locator('#race-status')).toHaveText('COUNTDOWN');
  });

  if (name === 'phone') test('race again reloads while the graphics context stays lost', async ({ gameplayPage: page }) => {
    await finishRace(page);
    await loseContext(page);
    await expect(page.locator('#error-message')).toBeVisible();
    await Promise.all([page.waitForEvent('load'), page.locator('#again-button').click()]);
    await expect(page.locator('body')).toHaveAttribute('data-phase', 'ready');
    await expect(page.locator('#error-message')).toBeHidden();
  });

  test('finished race brand returns to the lobby without reloading', async ({ gameplayPage: page }) => {
    await finishRace(page, { rivalsFirst: true });
    const labels = page.locator('#result-stats > div > span');
    expect(await labels.count()).toBeGreaterThan(0);
    for (const label of await labels.all()) await expect(label).toHaveCSS('font-size', '10px');
    const origin = await page.evaluate(() => performance.timeOrigin);
    await page.locator('.brand').click();
    await expect(page.locator('body')).toHaveAttribute('data-phase', 'ready');
    await expect(page.locator('#intro')).toBeVisible();
    await expect(page.locator('#race-overlay')).toBeHidden();
    expect(await page.evaluate(() => performance.timeOrigin)).toBe(origin);
  });

  test('Driving Controls stays enabled and clickable on finished results', async ({ gameplayPage: page }) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await finishRace(page);
    await page.locator('#settings-button').click();
    const dialog = page.locator('#settings-panel');
    const driving = dialog.locator('#controls-button');
    await expect(dialog).toBeVisible();
    await expect(driving).toBeEnabled();
    await driving.click();
    await expect(driving).toHaveAttribute('aria-pressed', 'true');
    await expect(dialog.locator('#controls-panel')).toBeVisible();
    await dialog.locator('[data-settings-section="audio"]').click();
    await expect(dialog.locator('#mute-all')).toBeVisible();
    await driving.click();
    await expect(dialog.locator('#controls-panel')).toBeVisible();
    await page.locator('#settings-close').click();
    await expect(dialog).toBeHidden();
    await expect(page.locator('#race-overlay')).toBeVisible();
    await page.locator('#again-button').click();
    await expect(page.locator('body')).toHaveAttribute('data-phase', /countdown|racing/);
    expect(errors).toEqual([]);
  });

  test('Race again is a full touch target on pause and results', async ({ gameplayPage: page }) => {
    test.skip(!hasTouch, 'mouse layouts keep the compact link');
    await page.locator('#start-button').click();
    await expect(page.locator('#race-status')).toHaveText('RACING');
    await page.locator('#pause-button').click();
    await settled(page.locator('.overlay-content'));
    await expect(page.locator('#again-button')).toBeVisible();
    expect((await page.locator('#again-button').boundingBox()).height).toBeGreaterThanOrEqual(44);
    await page.locator('#resume-button').click();
    await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing');
    await page.evaluate(() => { const race = window.gameplay.race; race.elapsed = 80; Object.assign(race.player, { distance: race.length - 10, speed: 60 }); });
    await expect(page.locator('body')).toHaveAttribute('data-phase', 'finished');
    await expect(page.locator('#race-overlay')).toBeVisible();
    await settled(page.locator('.overlay-content'));
    await expect(page.locator('#again-button')).toBeVisible();
    expect((await page.locator('#again-button').boundingBox()).height).toBeGreaterThanOrEqual(44);
    await page.locator('#again-button').click();
    await expect(page.locator('body')).toHaveAttribute('data-phase', /countdown|racing/);
  });

  // Podium NEXT is viewport-independent; its unlock/hidden logic lives in race-results.test.js.
  if (name === 'phone') test('a podium finish offers NEXT straight into the newly unlocked track', async ({ gameplayPage: page }) => {
    await finishRace(page);
    const trophy = page.locator('#result-stats .result-trophy-art');
    await expect(trophy).toBeVisible();
    await expect(trophy).toHaveAttribute('src', /trophy-gold@3x\.webp$/);
    await expect(trophy).toHaveJSProperty('naturalWidth', 288);
    await expect(trophy).toHaveJSProperty('naturalHeight', 288);
    await expect(trophy).toHaveAttribute('width', '96');
    await expect(trophy).toHaveAttribute('height', '96');
    // The .52s reward-podium-reveal scales the art in; judge its settled 1x size, not a mid-animation frame.
    await expect.poll(async () => (await trophy.boundingBox()).width).toBe(96);
    await expect(page.locator('#result-stats')).toContainText('Placement badge (display only)');
    const next = page.locator('#next-button');
    await expect(next).toBeVisible();
    await expect(next).toContainText('Neon Downtown');
    await next.click();
    await expect(page.locator('#race-status')).toHaveText('COUNTDOWN');
    await expect.poll(() => page.evaluate(() => window.gameplay.race.trackId)).toBe('neon');
    await expect(page.locator('.route-heading')).toHaveText('NEON DOWNTOWN');
    await expect(page.locator('#race-overlay')).toBeHidden();
  });

  // The hidden-NEXT DOM binding is identical in every viewport; landscape also asserts the stacked results.
  if (name === 'phone landscape') test('NEXT stays hidden when the next track is still locked', async ({ gameplayPage: page }) => {
    await finishRace(page, { rivalsFirst: true });
    // Last place of the default grid (eight racers since 43241657); a bare '4' also matched the race time.
    const last = await page.evaluate(() => window.gameplay.race.rivals.length + 1); // settled: the grid is fixed at the start
    expect(last).toBeGreaterThan(3);
    await expect(page.locator('#result-stats')).toContainText(`POSITION${last} / ${last}`);
    await expect(page.locator('#result-stats .result-trophy-art')).toHaveCount(0);
    await expect(page.locator('#next-button')).toBeHidden();
  });
});

// CPU-only renderers can take longer than 250 ms per frame; such frames must still advance the race to its results.
test('a race still reaches its results when every frame is slow', async ({ gameplayPage: page }) => {
  await page.locator('#start-button').click();
  await expect(page.locator('#race-status')).toHaveText('RACING');
  await page.evaluate(() => {
    const raf = window.requestAnimationFrame.bind(window);
    // One 300 ms stall per frame, shared by every rAF callback in it (the results credit roll runs its own loop).
    let stalledFrame;
    window.requestAnimationFrame = callback => raf(time => { if (time !== stalledFrame) { stalledFrame = time; const end = performance.now() + 300; while (performance.now() < end); } callback(time); });
    const race = window.gameplay.race;
    race.elapsed = 80;
    Object.assign(race.player, { distance: race.length - 10, speed: 60 });
  });
  await expect(page.locator('#race-overlay')).toBeVisible();
});
