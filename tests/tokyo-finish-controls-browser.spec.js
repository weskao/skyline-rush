import { waitForRaceRunning } from './helpers/test.js';
import { clickLobbyOption } from './helpers/home-lobby.js';
import { expect } from '@playwright/test';
import { test } from './helpers/gameplay-browser.js';
import { selectLocale } from './helpers/locale-browser.js';
import { waitForRaceRunning } from './helpers/test.js';
import { RACE_TRACKS, ROAD_LIMIT } from '../src/game.js';

const trackIds = Object.keys(RACE_TRACKS);
const tokyoIndex = trackIds.indexOf('tokyo');

async function collidedTokyoFinish(page) {
  await page.evaluate(unlocked => {
    localStorage.setItem('skyline-rush-unlocked', JSON.stringify(unlocked));
    localStorage.setItem('skyline-rush-guide-seen', '1');
  }, trackIds.slice(0, tokyoIndex + 1));
  await page.reload();
  if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
  await clickLobbyOption(page, '[data-track="tokyo"]');
  await page.locator('#start-button').click();
  await waitForRaceRunning(page);
  // Exercise actual simulation impacts before the results UI is shown.
  // Repeat only after pulling clear, so each is a new contact.
  for (let i = 0; i < 2; i++) {
    await page.keyboard.down('ArrowRight');
    try {
      await expect.poll(() => page.evaluate(() => window.gameplay.race.player.steering)).toBeGreaterThanOrEqual(.9);
      const before = await page.evaluate(({ distance, limit }) => {
        const { player } = window.gameplay.race;
        player.effects.shield = 0;
        Object.assign(player, {
          distance, speed: 70, x: limit + .1, steering: 1,
          railContactSide: 0, cooldown: 0, altitude: 0, verticalSpeed: 0, flyBuffer: 0,
        });
        return player.collisions;
      }, { distance: 900 + i * 300, limit: ROAD_LIMIT });
      await expect.poll(() => page.evaluate(() => {
        const { player } = window.gameplay.race;
        return { collisions: player.collisions, kind: player.impact?.kind };
      })).toEqual({ collisions: before + 1, kind: 'barrier' });
    } finally {
      await page.keyboard.up('ArrowRight');
    }
  }
  await page.evaluate(() => {
    const race = window.gameplay.race;
    race.elapsed = 90;
    Object.assign(race.player, { distance: race.length - 8, speed: 70, steering: 0, x: 2.5 });
    race.rivals.forEach(r => { r.finishTime = null; r.distance = Math.min(r.distance, race.length - 100); });
  });
  await expect(page.locator('#race-overlay')).toBeVisible();
  await expect(page.locator('body')).toHaveAttribute('data-phase', 'finished');
}

for (const [name, viewport, hasTouch] of [
  ['desktop', { width: 1440, height: 900 }, false],
  ['phone', { width: 390, height: 844 }, true],
]) {
  test.describe(`Tokyo finish controls ${name}`, () => {
    test.use({ viewport, hasTouch });

    test('collisions do not block camera, language, and next-track actions at the finish', async ({ gameplayPage: page }, testInfo) => {
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await collidedTokyoFinish(page);
      await expect(page.locator('#next-button')).toBeVisible();
      const camera = page.locator('#camera-button');
      const wasPressed = await camera.getAttribute('aria-pressed');
      await camera.click();
      await expect(camera).toHaveAttribute('aria-pressed', wasPressed === 'true' ? 'false' : 'true');
      await selectLocale(page, 'zh-TW');
      await expect(page.locator('#next-button')).toContainText('下一');
      await page.screenshot({ path: testInfo.outputPath('tokyo-finish-controls.png') });
      await page.locator('#next-button').click();
      await expect(page.locator('body')).toHaveAttribute('data-phase', 'countdown');
      expect(errors).toEqual([]);
    });

    // iOS WebKit never reports the release of a touch whose target lost its box (display: none), and while that
    // finger counts as down no later tap synthesizes a click: the results buttons went dead until a reload.
    test('touch controls hide by visibility at the finish so a held finger can still release', async ({ gameplayPage: page }) => {
      test.skip(!hasTouch, 'touch controls only lay out on touch viewports');
      await collidedTokyoFinish(page);
      const touchControls = page.locator('#touch-controls');
      await expect(touchControls).toBeHidden();
      await expect(touchControls).toHaveAttribute('hidden', '');
      expect(await touchControls.evaluate(element => { const { display, visibility } = getComputedStyle(element); return { display, visibility }; }))
        .toEqual({ display: 'grid', visibility: 'hidden' });
      const gas = page.locator('#touch-controls [data-control="throttle"]');
      const box = await gas.evaluate(element => { const { left, top, width, height } = element.getBoundingClientRect(); return { x: left + width / 2, y: top + height / 2 }; });
      expect(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('#touch-controls'), box)).toBeNull();
    });

    test('race again still responds after collisions and a completed Tokyo race', async ({ gameplayPage: page }) => {
      await collidedTokyoFinish(page);
      await page.locator('#again-button').click();
      await expect(page.locator('body')).toHaveAttribute('data-phase', 'countdown');
      await expect(page.locator('#race-overlay')).toBeHidden();
    });
  });
}
