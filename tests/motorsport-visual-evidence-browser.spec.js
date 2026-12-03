import { expect } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import { test } from './helpers/gameplay-browser.js';
import { waitForHome, waitForWorldFrame, openGarage, settled } from './helpers/test.js';
import { openLobbyModes } from './helpers/home-lobby.js';
import { ciTimeout } from './helpers/ci.js';

test.skip(!process.env.MOTORSPORT_VISUAL, 'opt-in matched visual evidence');
test.use({ video: process.env.MOTORSPORT_VISUAL ? 'on' : 'off' });
const sizes = [{ width: 1440, height: 900 }, { width: 390, height: 844 }, { width: 844, height: 390 }];
const surfaces = {
  home: ['#intro', '.intro-actions', '#start-button', '#garage-button', '.lobby-race-heading', '#lobby-mode-options'],
  modes: ['#intro', '#lobby-mode-options', '[data-race-mode="classic"]', '[data-race-mode="custom"]', '#start-button'],
  tracks: ['#track-chooser', '.track-select', '.track-chooser-footer', '[data-track="coast"]', '#track-choose-confirm', '#track-choose-map'],
  garage: ['#garage-screen', '#garage-preview', '.garage-collection', '.garage-section-nav', '#garage-studio-open'],
  studio: ['#garage-screen', '#garage-preview', '.garage-collection', '.garage-preview-controls', '#garage-studio-back'],
  race: ['.speedometer', '.speed-number', '.speed-ticks', '.speed-ticks > i:first-of-type', '.speed-ticks > i:nth-of-type(12)', '.position-stat', '#race-clock', '.fuel-stat', '#nitro-meter', '#race-route-map'],
  pause: ['.overlay-content', '.overlay-summary', '.overlay-actions', '#resume-button', '#again-button'],
  results: ['.overlay-content', '.overlay-summary', '.overlay-actions', '#overlay-title', '#result-stats', '#again-button', '#choose-track'],
};

async function capture(page, info, surface, records) {
  const metadata = await page.evaluate(selectors => {
    const { camera, player, renderer } = window.gameScene;
    const { race } = window.gameplay;
    const boxes = Object.fromEntries(selectors.map(selector => {
      const el = document.querySelector(selector);
      if (!el || !el.getClientRects().length) return [selector, null];
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return [selector, null];
      return [selector, { x: r.x / innerWidth, y: r.y / innerHeight, width: r.width / innerWidth, height: r.height / innerHeight }];
    }));
    return { boxes, viewport: { width: innerWidth, height: innerHeight, dpr: devicePixelRatio },
      locale: document.documentElement.lang, quality: document.body.dataset.vfxQuality,
      phase: document.body.dataset.phase, track: race.trackId, mode: race.mode,
      carModel: player.children.find(part => part.userData.garageModel)?.userData.garageModel ?? null,
      camera: { position: camera.position.toArray(), quaternion: camera.quaternion.toArray(), fov: camera.fov },
      simulation: { elapsed: race.elapsed, distance: race.player.distance, speed: race.player.speed },
      render: { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles } };
  }, surfaces[surface]);
  const screenshot = surface + '.png';
  await page.screenshot({ path: info.outputPath(screenshot), animations: 'disabled', scale: 'css', timeout: ciTimeout(30_000) });
  records.push({ surface, screenshot, ...metadata });
}

for (const viewport of sizes) for (const locale of ['en', 'zh-TW']) {
  test.describe(`visual ${viewport.width}x${viewport.height} ${locale}`, () => {
    test.use({ viewport, hasTouch: viewport.width < 1000, isMobile: viewport.width < 1000, deviceScaleFactor: 1, gameplaySearch: '?seed=12345' });
    test.beforeEach(async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.addInitScript(locale => {
        localStorage.setItem('skyline-rush-locale', locale);
        localStorage.setItem('skyline-rush-car', JSON.stringify('roadster'));
        localStorage.setItem('skyline-rush-unlocked', '["coast","neon"]');
        localStorage.setItem('skyline-rush-music', 'off');
        localStorage.setItem('skyline-rush-sound', 'off');
      }, locale);
    });
    test('capture actual game surfaces and normalized geometry', async ({ gameplayPage: page }, info) => {
      test.setTimeout(ciTimeout(180_000));
      const records = [];
      try {
        await waitForHome(page);
        await waitForWorldFrame(page);
        await page.evaluate(() => document.fonts.ready);
        await expect(page.locator('html')).toHaveAttribute('lang', locale);
        await capture(page, info, 'home', records);
        await openLobbyModes(page);
        await capture(page, info, 'modes', records);
        const mode = page.locator('#lobby-modes-toggle');
        if (await mode.isVisible() && await mode.getAttribute('aria-expanded') === 'true') await mode.click();
        await page.locator('#lobby-tracks-toggle').click();
        await settled(page.locator('#track-chooser'));
        await capture(page, info, 'tracks', records);
        await page.locator('#track-choose-close').click();
        await expect(page.locator('#track-chooser')).toBeHidden();
        await openGarage(page);
        await settled(page.locator('#garage-screen'));
        await capture(page, info, 'garage', records);
        await page.locator('#garage-studio-open').click();
        await expect(page.locator('#garage-preview')).toHaveAttribute('data-car-in-frame', 'true');
        await capture(page, info, 'studio', records);
        await page.locator('#garage-studio-back').click();
        await page.locator('#garage-close').click();
        await expect(page.locator('#garage-screen')).toBeHidden();
        await waitForWorldFrame(page);
        await page.locator('#start-button').click();
        await expect(page.locator('body')).toHaveAttribute('data-phase', 'countdown', { timeout: ciTimeout(60_000) });
        await page.evaluate(() => { window.gameplay.race.countdown = .01; });
        await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing', { timeout: ciTimeout(60_000) });
        await capture(page, info, 'race', records);
        await page.locator('#pause-button').click();
        await settled(page.locator('.overlay-content'));
        await capture(page, info, 'pause', records);
        await page.locator('#resume-button').click();
        await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing');
        await page.evaluate(() => {
          const race = window.gameplay.race;
          race.elapsed = 80;
          Object.assign(race.player, { distance: race.length - 10, speed: 60 });
        });
        await expect(page.locator('body')).toHaveAttribute('data-phase', 'finished', { timeout: ciTimeout(60_000) });
        await settled(page.locator('.overlay-content'));
        await capture(page, info, 'results', records);
        await page.locator('#choose-track').click();
        await waitForHome(page);
      } finally {
        writeFileSync(info.outputPath('visual-records.json'), JSON.stringify({ sha: process.env.GITHUB_SHA ?? 'local', viewport, locale, records }, null, 2));
      }
      expect(records).toHaveLength(Object.keys(surfaces).length);
    });
  });
}
