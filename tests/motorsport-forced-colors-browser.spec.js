import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

test('system high contrast preserves independent mode, track and Garage selection indicators', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' });
  await page.setContent('<main><div class="intro"><div class="race-mode-tabs"><button id="mode-off" aria-pressed="false">Classic</button><button id="mode-on" aria-pressed="true">Custom</button></div></div><div class="track-chooser"><div class="track-select"><button id="track-off" class="track-card-select">Coast</button><button id="track-current" class="track-card-select" aria-current="true">Neon</button><button id="track-on" class="track-card-select" aria-pressed="true">Alpine<span class="track-selection-mark" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m5 12 4 4 10-10"/></svg></span></button></div></div><section id="garage-screen"><div class="garage-layout" data-demo-store><div class="garage-section-nav"><button id="garage-off" class="garage-hud-tab" aria-pressed="false">Paint</button><button id="garage-on" class="garage-hud-tab" aria-pressed="true">Effects</button></div></div></section></main>');
  for (const path of ['style.css', 'race-lobby.css', 'track-chooser.css', 'garage-section-layout.css', 'garage-hud-tab.css']) {
    await page.addStyleTag({ content: readFileSync(new URL('../src/' + path, import.meta.url), 'utf8') });
  }
  const result = await page.evaluate(() => {
    const css = id => getComputedStyle(document.getElementById(id));
    const mark = getComputedStyle(document.querySelector('#track-on > .track-selection-mark'));
    return {
      mode: css('mode-on').borderColor !== css('mode-off').borderColor,
      current: css('track-current').borderStyle === 'dashed',
      selected: css('track-on').borderColor !== css('track-off').borderColor,
      mark: mark.display === 'grid' && mark.forcedColorAdjust === 'none' && mark.backgroundColor !== css('track-on').backgroundColor,
      garage: css('garage-on').borderColor !== css('garage-off').borderColor,
    };
  });
  expect(result).toEqual({ mode: true, current: true, selected: true, mark: true, garage: true });
});
