import { clickLobbyOption } from './helpers/home-lobby.js';
import { toggleSettingsSection } from './helpers/settings-browser.js';
import { openGarageSection } from './helpers/garage-browser.js';
import { test, expect } from './helpers/test.js';
import { dailyChallenge } from '../src/game.js';
import { recordTrackId, roadRecordLayout } from '../src/record-layout.ts';
import { selectLocale } from './helpers/locale-browser.js';

const dismissMusicPrompt = async page => {
  await page.waitForTimeout(700);
  if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
};
// Seeds storage on the first load only, so a reload proves what the page itself saved.
const seed = (page, data) => page.addInitScript(data => {
  if (sessionStorage.getItem('seeded')) return;
  const today = new Date();
  const id = [today.getFullYear(), today.getMonth() + 1, today.getDate()].map(n => String(n).padStart(2, '0')).join('-');
  for (const [key, value] of Object.entries(data)) localStorage.setItem(key, JSON.stringify(value).replaceAll('TODAY', id));
  sessionStorage.setItem('seeded', '1');
}, data);
// A straight synthetic coast run: 50 s at 10 Hz.
const ghost = { time: 50, samples: Array.from({ length: 501 }, (_, k) => [k * 10, 2.5, 0]) };

test('owned paints equip and persist; locked paints stay preview only', async ({ page }) => {
  await seed(page, {
    'skyline-rush-stars': { coast: 3 },
    'skyline-rush-vfx': { quality: 'low', enabled: true },
  });
  await page.addInitScript(() => localStorage.setItem('skyline-rush-music', 'off'));
  await page.goto('/');
  await page.getByRole('button', { name: 'Garage', exact: true }).click();
  await openGarageSection(page, 'paints');
  const status = page.locator('#garage-status');
  const equip = page.getByRole('button', { name: 'Equip finish' });
  await expect(status).toContainText('Pearl · equipped');
  await expect(equip).toBeDisabled();
  const aurora = page.locator('[data-paint="aurora"]');
  await aurora.click();
  await expect(aurora).toHaveAttribute('data-state', 'owned');
  await expect(status).toContainText('Previewing Aurora · equip to save');
  await expect(equip).toBeEnabled();
  await equip.click();
  await expect(status).toContainText('Aurora · equipped');
  await expect(equip).toBeDisabled();
  await page.locator('[data-paint="glacier"]').click();
  await expect(status).toContainText('Preview only · unlocks at 6 stars');
  await expect(equip).toBeDisabled();
  await page.getByRole('button', { name: 'Close garage' }).click();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('skyline-rush-paint')))).toBe('aurora');
  await page.reload();
  await page.getByRole('button', { name: 'Garage', exact: true }).click();
  await openGarageSection(page, 'paints');
  await expect(aurora).toHaveAttribute('aria-pressed', 'true');
  await expect(aurora).toHaveAttribute('data-state', 'equipped');
  await expect(status).toContainText('Aurora · equipped');
});

test('History shows awarded medals and today’s daily board; the daily run starts with its modifier', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const today = dailyDateFor('gold-rings');
  const challenge = dailyChallenge(today);
  await page.clock.setFixedTime(today);
  await seed(page, {
    'skyline-rush-medals': { 'first-win': '2026-10-01T10:00:00.000Z', bogus: '2026-10-01T10:00:00.000Z' },
    'skyline-rush-daily': [{ ...challenge, layout: roadRecordLayout(challenge.track), time: 64.2, position: 2, score: 900, date: today.toISOString() },
      { id: '<img src=x onerror=alert(1)>', track: 'coast', modifier: 'gold-rings', time: 1, position: 1, score: 1, date: 'x' }],
  });
  await page.goto('/');
  await dismissMusicPrompt(page);
  await page.locator('.history-button').click();
  await page.locator('#history-tab-medals').click();
  await expect(page.locator('#history-panel-medals')).toBeVisible();
  await expect(page.locator('[data-medal="first-win"]')).toContainText('Awarded');
  await expect(page.locator('[data-medal="first-win"]')).toHaveClass(/is-awarded/);
  await expect(page.locator('[data-medal="clean-run"]')).toContainText('Not awarded');
  await expect(page.locator('#achievement-status')).toContainText('1 of 4 medals awarded');
  const rail = page.locator('#history-panel-medals progress');
  await expect(rail).toHaveAccessibleName('1 of 4 medals awarded.');
  await expect(rail).toHaveJSProperty('max', 4);
  await expect(rail).toHaveJSProperty('value', 1);
  await page.locator('#history-tab-daily').click();
  await expect(page.locator('#history-panel-daily')).toBeVisible();
  await expect(page.locator('#daily-status')).toContainText(/Today:.*Gold rings only/i);
  await expect(page.locator('#daily-board')).toContainText('01:04.20');
  await expect(page.locator('#daily-board img')).toHaveCount(0);
  await page.locator('#history-screen #daily-start').click();
  await expect(page.getByRole('dialog', { name: 'Progress', exact: true })).toBeHidden();
  await expect(page.locator('#race-status')).toHaveText(/COUNTDOWN|RACING/);
  await expect(page.locator('.overlay-route')).toContainText('DAILY');
  expect(errors).toEqual([]);
});

test('a valid saved ghost is offered and its preference persists; a tampered ghost is ignored', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  // Coast and Neon ghosts live under their current layout record ids (src/record-layout.ts).
  await seed(page, { 'skyline-rush-ghosts': { [recordTrackId('coast')]: ghost, [recordTrackId('neon')]: { ...ghost, samples: ghost.samples.slice(0, 10) } } });
  await page.goto('/');
  await dismissMusicPrompt(page);
  await toggleSettingsSection(page, 'driving');
  const toggle = page.getByRole('checkbox', { name: 'Show best-run ghost' });
  await expect(toggle).toBeEnabled();
  await expect(toggle).not.toBeChecked();
  await expect(page.locator('#ghost-status')).toContainText('00:50.00');
  await toggle.check();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('skyline-rush-controls')).ghost)).toBe(true);
  await toggle.uncheck();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('skyline-rush-controls')).ghost)).toBe(false);
  await toggle.check();
  await toggleSettingsSection(page, 'driving');
  await page.evaluate(() => localStorage.setItem('skyline-rush-unlocked', '["coast","neon"]'));
  await page.reload();
  await dismissMusicPrompt(page);
  await clickLobbyOption(page, '[data-track="neon"]');
  await toggleSettingsSection(page, 'driving');
  await expect(page.locator('#ghost-status')).toContainText('No best-run replay');
  await toggleSettingsSection(page, 'driving');
  await clickLobbyOption(page, '[data-track="coast"]');
  await page.locator('#start-button').click();
  await expect(page.locator('#race-status')).toHaveText('RACING');
  expect(errors).toEqual([]);
});

// Coast is always unlocked (loadUnlocks): the no-flight case starts a normal race after leaving the daily, and a
// catalog change once moved its date onto locked Alpine Rail Pass, leaving START RACE on LOCKED.
const dailyDateFor = modifier => {
  for (let i = 0; i < 365; i++) {
    const date = new Date(2026, 9, 1 + i, 12);
    const daily = dailyChallenge(date);
    if (daily.modifier === modifier && daily.track === 'coast') return date;
  }
  throw Error('Daily challenge fixture missing ' + modifier);
};

for (const [modifier, label] of [['no-flight', 'No flight'], ['double-traffic', 'Double traffic'], ['gold-rings', 'Gold rings only']]) {
  test('daily ' + modifier + ' keeps the FLY control and HUD consistent', async ({ page }) => {
    await page.clock.install({ time: dailyDateFor(modifier) });
    await page.goto('/');
    await dismissMusicPrompt(page);
    await expect(page.locator('#daily-card-route')).toContainText(label);
    await page.locator('#daily-card-start').click();
    const fly = page.locator('#touch-controls [data-control="fly"]');
    if (modifier === 'no-flight') {
      await expect(fly).toBeDisabled();
      await expect(fly).toHaveAttribute('aria-label', 'Flight disabled in this daily challenge');
      await expect(page.locator('#flight-state')).toHaveText('FLIGHT DISABLED');
      await expect(page.locator('#flight-instruction')).toHaveText('Daily challenge rule: FLY is unavailable');
      await expect(page.locator('#flight-budget')).toHaveText('—');
      await page.keyboard.down('Space');
      await expect(fly).toHaveAttribute('aria-pressed', 'false');
      await page.keyboard.up('Space');
      await page.keyboard.press('Backspace');
      await expect(fly).toBeDisabled();
      await expect(page.locator('#flight-instruction')).toHaveText('Daily challenge rule: FLY is unavailable');
      await page.locator('.brand').click();
      await page.locator('#leave-end').click();
      await expect(fly).toBeEnabled();
      await page.locator('#start-button').click();
      await expect(fly).toBeEnabled();
      await expect(page.locator('#flight-instruction')).not.toContainText('FLY is unavailable');
    } else {
      await expect(fly).toBeEnabled();
      await expect(page.locator('#flight-state')).not.toHaveText('FLIGHT DISABLED');
      await expect(page.locator('#flight-instruction')).not.toContainText('FLY is unavailable');
    }
  });
}

test.describe('daily no-flight on touch', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test('disabled touch FLY communicates restriction in both languages', async ({ page }) => {
    await page.clock.install({ time: dailyDateFor('no-flight') });
    await page.goto('/');
    await dismissMusicPrompt(page);
    await page.locator('#daily-card-start').click();
    const fly = page.locator('#touch-controls [data-control="fly"]');
    await expect(fly).toBeVisible();
    await expect(fly).toBeDisabled();
    await expect(fly.locator('.touch-fly-lock')).toBeVisible();
    await expect(page.locator('#flight-state')).toHaveText('FLIGHT DISABLED');
    // The language picker is hidden while racing; a player switches from the pause screen.
    await page.locator('#pause-button').click();
    await selectLocale(page, 'zh-TW');
    await expect(fly).toHaveAttribute('aria-label', '本日挑戰禁止飛行');
    await expect(page.locator('#flight-state')).toHaveText('禁止飛行');
    await expect(page.locator('#flight-instruction')).toHaveText('每日挑戰規則：無法使用 FLY');
    await expect(fly).toBeDisabled();
  });
});
