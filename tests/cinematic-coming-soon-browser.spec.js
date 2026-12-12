import { expect } from '@playwright/test';
import { test } from './helpers/gameplay-browser.js';
import { clickLobbyOption, openLobbyTracks } from './helpers/home-lobby.js';
import { ciTimeout } from './helpers/ci.js';
import { RACE_TRACKS } from '../src/race-tracks.ts';
import { UPCOMING_TRACKS } from '../src/upcoming-tracks.ts';
import { NOTES_SEEN_KEY } from '../src/release-notes.ts';

const dune = Object.keys(UPCOMING_TRACKS)[0];
const duneSelector = `[data-upcoming-track="${dune}"]`;
test.use({ startupSeen: false, cinematicSeen: true, lowGraphics: false, viewport: { width: 1000, height: 680 } });

test.beforeEach(async ({ page, gameplayURL }) => {
  await page.addInitScript(({ stars, dune, notesKey }) => {
    localStorage.setItem('skyline-rush-stars', JSON.stringify(stars));
    localStorage.setItem('skyline-rush-unlocked', JSON.stringify(['coast', dune]));
    localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'medium', enabled: true, comfortable: false }));
    localStorage.setItem('skyline-rush-music', 'off');
    localStorage.setItem(notesKey, '999.0.0');
  }, { dune, notesKey: NOTES_SEEN_KEY, stars: Object.fromEntries(Object.keys(RACE_TRACKS).map(id => [id, 3])) });
  await page.goto(gameplayURL);
  await page.getByRole('button', { name: 'Enter game', exact: true }).click({ timeout: ciTimeout(45_000) });
});

test('keyboard skip returns focus to an enabled Coming Soon lobby control', async ({ page }) => {
  test.setTimeout(ciTimeout(135_000));
  await clickLobbyOption(page, duneSelector);
  const start = page.locator('#start-button'), tracks = page.locator('#lobby-tracks-toggle');
  await expect(start).toBeDisabled();
  await expect(tracks).toBeEnabled();
  await page.locator('#settings-button').click();
  await page.locator('[data-settings-section=display]').click();
  // Deliver the native Settings close notification after the film has already restored focus.
  // A slow frame can let the real Escape run before this queued close event.
  await page.locator('#settings-panel').evaluate(dialog => {
    dialog.addEventListener('close', event => {
      event.stopImmediatePropagation();
      dialog.setAttribute('data-test-close-queued', '');
    }, { capture: true, once: true });
  });
  await page.getByRole('button', { name: 'Replay opening', exact: true }).click();
  const film = page.locator('#cinematic-opening[open]');
  await expect(film).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(film).toHaveCount(0);
  await expect(start).toBeDisabled();
  await expect(page.locator('body')).toHaveAttribute('data-phase', 'ready');
  const settings = page.locator('#settings-panel');
  await expect(settings).toHaveAttribute('data-test-close-queued', '');
  await expect(tracks).toBeFocused();
  await settings.evaluate(dialog => { dialog.dispatchEvent(new Event('close')); });
  await expect(tracks).toBeFocused();
});

test('the live camera responds to confirmed Coming Soon selections, not a cancelled choice', async ({ page }) => {
  test.setTimeout(ciTimeout(135_000));
  const canvas = page.locator('#world'), chooser = page.locator('#track-chooser');
  const card = chooser.locator(duneSelector).first();
  await expect(canvas).not.toHaveAttribute('data-frame-loading', /.*/, { timeout: ciTimeout(45_000) });
  await canvas.evaluate(el => {
    window.comingSoonFrames = [];
    el.addEventListener('skyline:showcase-frame', event => {
      window.comingSoonFrames.push({ track: event.detail, move: el.dataset.cinematicNavigation ?? null });
    });
  });
  const seen = () => page.evaluate(() => window.comingSoonFrames);
  await openLobbyTracks(page);
  await card.hover();
  await card.focus();
  await card.click();
  await chooser.locator('#track-choose-close').click();
  await expect(chooser).toBeHidden();
  const cancelled = await seen();
  expect(cancelled.some(frame => frame.track !== 'coast' || frame.move === 'track')).toBe(false);

  await clickLobbyOption(page, duneSelector);
  await expect.poll(seen, { timeout: ciTimeout(40_000) }).toContainEqual({ track: dune, move: 'track' });
  await expect(page.locator('#start-button')).toBeDisabled();
  const afterDune = (await seen()).length;

  await clickLobbyOption(page, '[data-track="coast"]');
  await expect.poll(async () => (await seen()).slice(afterDune), { timeout: ciTimeout(40_000) }).toContainEqual({ track: 'coast', move: 'track' });
  await expect(page.locator('#start-button')).toBeEnabled();
});
