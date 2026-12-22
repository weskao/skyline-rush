import { expect } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import { test } from './helpers/gameplay-browser.js';
import { waitForHome, waitForWorldFrame, openGarage, settled } from './helpers/test.js';
import { openLobbyModes } from './helpers/home-lobby.js';
import { ciTimeout } from './helpers/ci.js';
import { evidenceLocales, evidenceSurfaces, evidenceViewports, modeGalleryGeometrySelectors } from './helpers/motorsport-visual-matrix.mjs';

test.skip(!process.env.MOTORSPORT_VISUAL, 'opt-in matched visual evidence');
const smoke = process.env.MOTORSPORT_VISUAL_SMOKE === '1';
const garageOnly = process.env.MOTORSPORT_VISUAL_GARAGE_ONLY === '1';
const modesOnly = process.env.MOTORSPORT_VISUAL_MODES_ONLY === '1';
const portraitResultsOnly = process.env.MOTORSPORT_VISUAL_PORTRAIT_RESULTS_ONLY === '1';
test.use({ video: process.env.MOTORSPORT_VISUAL_VIDEO === '1' && !smoke ? 'on' : 'off' });
const surfaces = {
  home: ['#intro', '.intro-actions', '#start-button', '#garage-button', '.lobby-race-heading', '#lobby-mode-options'],
  modes: ['#intro', ...modeGalleryGeometrySelectors, '#start-button'],
  tracks: ['#track-chooser', '.track-select', '.track-chooser-footer', '[data-track="coast"]', '#track-choose-confirm', '#track-choose-map'],
  garage: ['#garage-screen', '#garage-preview', '.garage-collection', '.garage-section-nav', '#garage-studio-open'],
  studio: ['#garage-screen', '#garage-preview', '.garage-collection', '.garage-preview-controls', '#garage-studio-back'],
  race: ['.speedometer', '.speed-number', '.speed-ticks', '.speed-ticks > i:first-of-type', '.speed-ticks > i:nth-of-type(12)', '.position-stat', '#race-clock', '.fuel-stat', '#nitro-meter', '#race-route-map'],
  countdown: ['#countdown', '#countdown-number', '#countdown-label', '.telemetry', '#touch-controls'],
  flight: ['.speedometer', '#flight-state', '#flight-instruction', '.altitude-stat', '.fuel-stat', '#race-route-map'],
  settings: ['#settings-panel', '#settings-audio', '#settings-language', '#settings-close'],
  'results-ordinary': ['.overlay-content', '.overlay-summary', '.overlay-actions', '#overlay-title', '#result-stats', '#again-button'],
  pause: ['.overlay-content', '.overlay-summary', '.overlay-actions', '#resume-button', '#again-button'],
  results: ['.overlay-content', '.overlay-summary', '.overlay-actions', '#overlay-title', '#result-stats', '#again-button', '#choose-track'],
};

async function capture(page, info, surface, records) {
  const metadata = await page.evaluate(({ selectors, isCountdown, isTracks }) => {
    const { camera, player, renderer } = window.gameScene;
    const { race } = window.gameplay;
    const bounds = (selector, checkVisibility = false) => {
      const el = document.querySelector(selector);
      if (!el || !el.getClientRects().length ||
          (checkVisibility && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true }))) return null;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return null;
      return { x: r.x / innerWidth, y: r.y / innerHeight, width: r.width / innerWidth, height: r.height / innerHeight };
    };
    const boxes = Object.fromEntries(selectors.map(selector => [selector, bounds(selector)]));
    const countdownInstruments = isCountdown && innerWidth === 844 && innerHeight === 390
      ? Object.fromEntries(['.speedometer', '.fuel-stat', '#race-route-map'].map(selector => [selector, bounds(selector, true)]))
      : undefined;
    const prestartMinimapBox = countdownInstruments && document.body.hasAttribute('data-race-prestart')
      ? bounds('#race-route-map') : undefined;
    const applied = isTracks ? document.querySelector('#track-chooser [data-track][aria-current="true"]') : null;
    const appliedTrackPoster = applied ? { id: applied.dataset.track, applied: true,
      selected: applied.getAttribute('aria-pressed') === 'true', composition: applied.parentElement.dataset.trackExpanded ?? null } : undefined;
    return { boxes, countdownInstruments, prestartMinimapBox, appliedTrackPoster, viewport: { width: innerWidth, height: innerHeight, dpr: devicePixelRatio },
      locale: document.documentElement.lang, quality: document.body.dataset.vfxQuality,
      phase: document.body.dataset.phase, track: race.trackId, mode: race.mode,
      carModel: player.children.find(part => part.userData.garageModel)?.userData.garageModel ?? null,
      camera: { position: camera.position.toArray(), quaternion: camera.quaternion.toArray(), fov: camera.fov },
      simulation: { elapsed: race.elapsed, distance: race.player.distance, speed: race.player.speed,
        altitude: race.player.altitude, countdown: race.countdown, position: race.result?.position ?? null },
      render: { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles } };
  }, { selectors: surfaces[surface], isCountdown: surface === 'countdown', isTracks: surface === 'tracks' });
  const { width, height } = metadata.viewport;
  const revision = process.env.GITHUB_SHA?.slice(0, 12) ?? 'local';
  const screenshot = `${surface}-${width}x${height}-${metadata.locale}-${revision}.png`;
  await page.screenshot({ path: info.outputPath(screenshot), animations: 'disabled', scale: 'css', timeout: ciTimeout(30_000) });
  records.push({ surface, screenshot, ...metadata });
}

for (const viewport of evidenceViewports) for (const locale of evidenceLocales) {
  test.describe(`visual ${viewport.width}x${viewport.height} ${locale}`, () => {
    test.use({ viewport, hasTouch: viewport.width < 1000, isMobile: viewport.width < 1000, deviceScaleFactor: smoke ? .25 : 1, gameplaySearch: '?seed=12345' });
    test.beforeEach(async ({ page }) => {
      // Hold only pre-race time in this visual fixture: a slow first WebGL frame can consume the entire
      // first numeral. The normal warmup, race state and HUD all still render through the real game.
      await page.route(url => url.pathname === '/src/frame-pacing.ts', async route => {
        const response = await route.fetch();
        const source = await response.text();
        const anchor = 'race.countdown = Math.max(0, race.countdown - elapsed);';
        if (source.split(anchor).length !== 2) throw new Error('Missing or repeated countdown capture anchor');
        await route.fulfill({ response, body: source.replace(anchor,
          'if (!globalThis.__motorsportCaptureCountdown) ' + anchor) });
      });
      await page.addInitScript(() => { window.__motorsportCaptureCountdown = true; });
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
      // Both 1920×1080 captures reached race results but used the full 12-minute CI budget.
      test.setTimeout(ciTimeout(viewport.width === 1920 ? 360_000 : 240_000));
      const records = [];
      try {
        await waitForHome(page);
        // Full native-resolution software WebGL can still be warming up after the ordinary UI
        // assertion budget expires. Require the same real frame, never a placeholder screenshot.
        await expect(page.locator('#world'), 'the native-resolution Home frame is presented')
          .not.toHaveAttribute('data-frame-loading', /.*/, { timeout: ciTimeout(30_000) });
        await page.evaluate(() => document.fonts.ready);
        await expect(page.locator('html')).toHaveAttribute('lang', locale);
        if (garageOnly) {
          await expect.poll(() => page.evaluate(() => window.gameScene.player.children
            .find(part => part.userData.garageModel)?.userData.garageModel)).toBe('roadster2');
          await openGarage(page);
          await expect(page.locator('#garage-preview')).toHaveAttribute('data-car-in-frame', 'true');
          await capture(page, info, 'garage', records);
          return;
        }
        if (modesOnly) {
          await openLobbyModes(page);
          await capture(page, info, 'modes', records);
          return;
        }
        if (!portraitResultsOnly) {
          await capture(page, info, 'home', records);
          await page.locator('#settings-button').click();
          await settled(page.locator('#settings-panel'));
          await capture(page, info, 'settings', records);
          await page.locator('#settings-close').click();
          await expect(page.locator('#settings-panel')).toBeHidden();
          await openLobbyModes(page);
          await capture(page, info, 'modes', records);
          const mode = page.locator('#lobby-modes-toggle');
          if (await mode.getAttribute('aria-expanded') === 'true') {
            // The compact gallery hides its Home opener and Track row while open.
            // Older revisions can still close the inline picker using its toggle.
            const back = page.locator('#mode-gallery-back');
            if (await back.isVisible()) await back.click();
            else await mode.click();
            await expect(mode).toHaveAttribute('aria-expanded', 'false');
          }
          await page.locator('#lobby-tracks-toggle').click();
          await settled(page.locator('#track-chooser'));
          // Image load can finish before the browser decodes the native posters for painting.
          await expect.poll(() => page.locator('#track-chooser :is(.track-preview img, #track-choose-art[src])').evaluateAll(async images => {
            const list = document.querySelector('#track-chooser .track-select').getBoundingClientRect();
            const visible = images.filter(image => {
              const box = image.getBoundingClientRect();
              return box.width > 0 && box.height > 0 && (image.id === 'track-choose-art'
                || (box.bottom > list.top && box.top < list.bottom && box.right > list.left && box.left < list.right));
            });
            if (!visible.length || visible.some(image => !image.complete || !image.naturalWidth)) return false;
            await Promise.all(visible.map(image => image.decode()));
            await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
            return true;
          }), { timeout: ciTimeout(20_000), message: 'The visible authored track artwork is ready to paint' }).toBe(true);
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
        }
        await page.locator('#start-button').click();
        await expect(page.locator('body')).toHaveAttribute('data-phase', 'countdown', { timeout: ciTimeout(60_000) });
        await expect(page.locator('#countdown')).toBeVisible();
        await expect(page.locator('#countdown-number')).toHaveText('3');
        if (!portraitResultsOnly) {
          await capture(page, info, 'countdown', records);
          expect(records.at(-1).simulation.countdown).toBe(3);
        }
        await page.evaluate(() => {
          window.__motorsportCaptureCountdown = false;
          window.gameplay.race.countdown = .01;
        });
        await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing', { timeout: ciTimeout(60_000) });
        // Early racing still shows GO. Compare the unobstructed HUD separately from the countdown.
        await expect(page.locator('#countdown')).toBeHidden({ timeout: ciTimeout(30_000) });
        if (!portraitResultsOnly) {
          await expect(page.locator('#race-route-map')).toBeVisible();
          await capture(page, info, 'race', records);
          await page.evaluate(() => { window.gameplay.race.player.speed = 60; });
          await page.keyboard.down('Space');
          try {
            // Software WebGL can spend seconds per frame while physics advances at most 50 ms.
            const altitude = await page.evaluate(async () => {
              const { race } = window.gameplay;
              const deadline = race.elapsed + 3;
              while (race.phase === 'racing' && race.player.altitude <= 3 && race.elapsed < deadline) {
                await new Promise(requestAnimationFrame);
              }
              return race.player.altitude;
            });
            expect(altitude, 'FLY clears 3 m within three simulation seconds').toBeGreaterThan(3);
            await capture(page, info, 'flight', records);
          } finally { await page.keyboard.up('Space'); }
          await page.locator('#pause-button').click();
          await settled(page.locator('.overlay-content'));
          await capture(page, info, 'pause', records);
          await page.locator('#resume-button').click();
          await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing');
        }
        await page.evaluate(() => {
          const race = window.gameplay.race;
          race.elapsed = 80;
          Object.assign(race.player, { distance: race.length - 10, speed: 60 });
        });
        await expect(page.locator('body')).toHaveAttribute('data-phase', 'finished', { timeout: ciTimeout(60_000) });
        // Give the real Continue handler and native history pop a separate wait at full resolution.
        const reveal = page.locator('#acquisition-reveal');
        await expect(reveal).toBeHidden({ timeout: ciTimeout(30_000) });
        await settled(page.locator('.overlay-content'));
        expect(await page.evaluate(() => window.gameplay.race.result.position)).toBe(1);
        await capture(page, info, 'results', records);
        // Use the same race and real Retry action for a comparable non-winning finish.
        await page.locator('#again-button').click();
        await expect(page.locator('body')).toHaveAttribute('data-phase', /^(countdown|racing)$/, { timeout: ciTimeout(60_000) });
        await page.evaluate(() => { window.gameplay.race.countdown = .01; });
        await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing', { timeout: ciTimeout(60_000) });
        await page.evaluate(() => {
          const race = window.gameplay.race;
          race.elapsed = 83;
          for (const rival of race.rivals) rival.finishTime = 1;
          Object.assign(race.player, { distance: race.length - 10, speed: 60 });
        });
        await expect(page.locator('body')).toHaveAttribute('data-phase', 'finished', { timeout: ciTimeout(60_000) });
        await expect(reveal).toBeHidden({ timeout: ciTimeout(30_000) });
        await settled(page.locator('.overlay-content'));
        expect(await page.evaluate(() => window.gameplay.race.result.position)).toBeGreaterThan(1);
        await capture(page, info, 'results-ordinary', records);
      } finally {
        writeFileSync(info.outputPath('visual-records.json'), JSON.stringify({ sha: process.env.GITHUB_SHA ?? 'local', viewport, locale, records }, null, 2));
      }
      const expected = portraitResultsOnly ? ['results', 'results-ordinary'] : evidenceSurfaces;
      expect(records.map(record => record.surface).sort()).toEqual([...expected].sort());
    });
  });
}
