import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

const stylesheet = name => readFileSync(new URL('../src/' + name, import.meta.url), 'utf8');
for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }, { width: 844, height: 390 }]) {
  test(`secondary navigation surfaces preserve the primary action at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setContent('<body data-phase="ready"><div id="app"><section class="intro" id="intro"><div class="intro-actions"><button id="start-button" class="primary-button">START RACE</button><button class="text-button history-button">Progress</button><button class="text-button practice-button">Practice</button></div></section><section class="race-overlay"><div class="overlay-buttons"><button id="again-button" class="text-button" data-primary-action>Race again</button><div class="result-links"><button id="choose-track" class="text-button">Choose track</button></div></div></section></div></body>');
    await page.addStyleTag({ content: stylesheet('style.css') + '\n' + stylesheet('race-lobby.css') });
    const progress = page.locator('.history-button'), practice = page.locator('.practice-button');
    for (const button of [progress, practice]) {
      await expect(button).toHaveCSS('backdrop-filter', 'none');
      await expect(button).toHaveCSS('background-image', 'linear-gradient(160deg, rgb(27, 48, 68), rgb(16, 33, 50))');
    }
    await page.locator('body').evaluate(body => { body.dataset.phase = 'finished'; });
    if (viewport.width >= 761 && viewport.height >= 501) {
      await expect(page.locator('#choose-track')).toHaveCSS('background-color', 'rgb(16, 35, 55)');
      await expect(page.locator('#choose-track')).toHaveCSS('border-radius', '6px');
      await expect(page.locator('#again-button')).not.toHaveCSS('background-color', 'rgb(16, 35, 55)');
    }
  });
}
