import { openGarageSection } from './helpers/garage-browser.js';
import { expect } from '@playwright/test';
import { captureHooks, test } from './helpers/gameplay-browser.js';
import { ciTimeout } from './helpers/ci.js';
import { selectLocale } from './helpers/locale-browser.js';

for (const [name, viewport, hasTouch, muted] of [
  ['desktop', { width:1440, height:900 }, false, false],
  ['phone', { width:390, height:844 }, true, false],
  ['muted landscape', { width:844, height:390 }, true, true],
]) {
  test.describe(name, () => {
    test.use({ viewport, hasTouch, keepAcquisitionOpen: true });
    test('real result and Garage actions schedule each confirmation once on SFX', async ({ page, gameplayURL }) => {
      await captureHooks(page);
      await page.route(/^https:\/\//, route => route.abort());
      await page.addInitScript(isMuted => {
        if (!location.origin.startsWith('http://')) return;
        // Audio coverage does not depend on render quality. Keep CPU-only runners responsive.
        localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality:'low', enabled:false }));
        localStorage.setItem('skyline-rush-music', 'off');
        localStorage.setItem('skyline-rush-sound', isMuted ? 'off' : 'on');
        window.feedbackNotes = [];
        const frequencies = new WeakMap();
        const setFrequency = AudioParam.prototype.setValueAtTime;
        AudioParam.prototype.setValueAtTime = function (value, time) {
          frequencies.set(this, value);
          return setFrequency.call(this, value, time);
        };
        const start = OscillatorNode.prototype.start;
        OscillatorNode.prototype.start = function (...args) {
          // In-race cues share these pitches (a cell pickup starts at 880 Hz) and fire for as long as a slow runner
          // leaves the race driving; confirmations play outside it. data-phase lags sound.update by a frame.
          if (this.type === 'sine' && !['countdown', 'racing'].includes(document.body.dataset.phase)) window.feedbackNotes.push(frequencies.get(this.frequency));
          return start.apply(this, args);
        };
      }, muted);
      await page.emulateMedia({ reducedMotion:'reduce' });
      await page.goto(gameplayURL, { waitUntil:'domcontentloaded' });
      const notes = hz => page.evaluate(frequency => window.feedbackNotes.filter(note => note === frequency).length, hz);
      await page.locator('#start-button').click();
      await page.evaluate(() => { window.gameplay.race.countdown = .01; });
      await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing', { timeout:ciTimeout(15000) });
      await page.evaluate(async () => {
        const { finishRace } = await import('/src/race-finish.js');
        const race = window.gameplay.race;
        race.elapsed = 80;
        Object.assign(race.player, { distance: race.length, speed: 60 });
        finishRace(race, race.length - 10, 1 / 60);
      });
      const reveal = page.locator('#acquisition-reveal');
      const continueReward = reveal.getByRole('button', { name: 'Continue' });
      await expect(page.locator('.wave3-demo-results--earned')).toBeVisible();
      await expect(page.locator('.wave3-demo-results--earned')).toContainText('Demo points');
      await expect(reveal).toBeVisible();
      await expect.poll(() => notes(294), { timeout:ciTimeout(5000) }).toBe(muted ? 0 : 1);
      expect(await notes(880)).toBe(0); // The reward modal supersedes the old result credit cue.
      await continueReward.click();
      await selectLocale(page, 'zh-TW');
      await expect(page.locator('.wave3-demo-results--earned')).toContainText('試玩點數');
      await selectLocale(page, 'en');
      expect(await notes(294)).toBe(muted ? 0 : 1);

      await page.locator('#choose-track').click();
      await page.locator('#garage-button').click();
      await openGarageSection(page, 'missions');
      const mission = page.locator('[data-mission-id="mission-race:daily"]');
      await mission.getByRole('button', { name:/claim demo reward/i }).click();
      await expect(mission).toHaveAttribute('data-mission-state', 'claimed');
      await expect(reveal).toBeVisible();
      await expect.poll(() => notes(880)).toBe(muted ? 0 : 1);
      await continueReward.click();

      await openGarageSection(page, 'store');
      const store = page.locator('[data-wave3-demo-store]');
      await store.locator('[data-demo-id="thruster-ion"]').click();
      // Compact checkout is a teleported dialog, outside the Store DOM.
      const checkout = name === 'phone' ? page.getByRole('dialog', { name: 'Cosmetic preview' }) : store;
      await checkout.getByRole('button', { name:'Demo redeem', exact:true }).click();
      const beforeRedeem = await notes(275);
      await checkout.getByRole('button', { name:'Confirm demo redeem' }).click();
      await expect(store.locator('[data-demo-id="thruster-ion"]')).toHaveAttribute('data-demo-status','demo-unlocked');
      await expect(reveal).toBeVisible();
      await expect.poll(() => notes(275)).toBe(beforeRedeem + (muted ? 0 : 1));
      await continueReward.click();
      await checkout.getByRole('button', { name:'Demo Collection' }).click();
      const collection = page.locator('[data-wave3-demo-collection]');
      const acquired = collection.locator('[data-demo-id="thruster-ion"]');
      await acquired.click();
      await expect(acquired).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('#garage-screen')).toHaveAttribute('data-page', 'home');
      await collection.getByRole('button', { name:'Equip demo preview' }).click();
      await expect.poll(() => notes(235)).toBe(muted ? 0 : 1);
    });
  });
}
