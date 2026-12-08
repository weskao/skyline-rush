import { expect } from '@playwright/test';
import { clickLobbyOption } from './home-lobby.js';
import { ciTimeout } from './ci.js';

// Shared by the Tokyo rail specs: start the real Tokyo race on a tier and seat the car at a station.

/** `quality` pins a graphics tier; without it the suite's Low start applies (the lightweight scene: fallback deck). */
export async function raceTokyo(page, quality) {
  await page.evaluate(tier => {
    localStorage.setItem('skyline-rush-unlocked', JSON.stringify(['tokyo']));
    if (tier) localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: tier, preset: 'cinematic', enabled: true }));
  }, quality);
  await page.reload();
  if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
  await clickLobbyOption(page, '[data-track="tokyo"]');
  await page.locator('#start-button').click();
  await expect(page.locator('#race-status')).not.toHaveText('READY', { timeout: ciTimeout(15_000) });
  await expect(page.locator('#countdown')).toBeHidden({ timeout: ciTimeout(30_000) }); // High holds the grid while the kit loads
  await page.evaluate(() => { const { race } = window.gameplay; race.traffic = []; race.pickups = []; race.rings = []; });
}

/** Puts the car in `state` and re-applies only `keep` each frame, so everything else stays the simulation's. */
export const hold = (page, state, keep = ['distance', 'x', 'speed']) => page.evaluate(({ state, keep }) => {
  cancelAnimationFrame(window.deckPin);
  const { race } = window.gameplay;
  Object.assign(race.player, { tokyoShortcut: undefined, verticalSpeed: 0, ...state });
  const pin = () => { if (race.phase === 'racing') for (const key of keep) race.player[key] = state[key]; window.deckPin = requestAnimationFrame(pin); };
  pin();
}, { state, keep });
export const frames = (page, count) => page.evaluate(async n => { for (let i = 0; i < n; i++) await new Promise(requestAnimationFrame); }, count);
