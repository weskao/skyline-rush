import { test } from './helpers/gameplay-browser.js';
import { expect } from '@playwright/test';
import { ciTimeout } from './helpers/ci.js';

test('rank label refreshes when a solo field changes to a rival field at the same position', async ({ gameplayPage: page }) => {
  test.setTimeout(ciTimeout(90000));
  await page.locator('#start-button').click();
  await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing', { timeout: ciTimeout(60000) });
  await page.evaluate(() => {
    const race = window.gameplay.race;
    window.__rankRivals = race.rivals;
    race.rivals = [];
  });
  await expect(page.locator('#position')).toHaveText('—');
  await page.evaluate(() => {
    const race = window.gameplay.race;
    race.rivals = window.__rankRivals;
    race.player.distance = Math.max(...race.rivals.map(r => r.distance)) + 10;
    delete window.__rankRivals;
  });
  await expect(page.locator('#position')).toHaveText('01');
});
