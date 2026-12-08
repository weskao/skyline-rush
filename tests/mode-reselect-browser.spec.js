import { test } from './helpers/gameplay-browser.js';
import { expect } from './helpers/test.js';
import { clickLobbyOption } from './helpers/home-lobby.js';

test('selecting the already active Home mode keeps the live race object and rule preview', async ({ gameplayPage: page }) => {
  await clickLobbyOption(page, 'button[data-race-mode="custom"]');
  await expect(page.locator('#home-mode-preview')).toHaveAttribute('data-mode', 'custom');
  const rules = await page.locator('#mode-rules-summary').textContent();
  await page.evaluate(() => { window.__modeBefore = window.gameplay.race; });
  try {
    for (let i = 0; i < 3; i++) await clickLobbyOption(page, 'button[data-race-mode="custom"]');
    expect(await page.evaluate(() => window.__modeBefore === window.gameplay.race)).toBe(true);
    await expect(page.locator('#mode-rules-summary')).toHaveText(rules);
    await expect(page.locator('#world')).toBeVisible();
    await clickLobbyOption(page, 'button[data-race-mode="time"]');
    expect(await page.evaluate(() => window.__modeBefore === window.gameplay.race)).toBe(false);
    await expect(page.locator('#home-mode-preview')).toHaveAttribute('data-mode', 'time');
  } finally { await page.evaluate(() => { delete window.__modeBefore; }); }
});
