// Captures the pre-race grid film (shots 16-19) and the finish film (shots 20-21) from the real game,
// with the film clock pinned at each authored beat. Evidence only: nothing here ships.
//   node scripts/capture-race-films.mjs [grid|finish|all|departure] [track,track] [layout,layout] [outDir]
// Tracks default to coast,tokyo,neon,alpine; layouts to desktop,portrait,landscape,tablet,fold-book,fold-tabletop.
// Writes artifacts/cinematics/race/<track>/<layout>-<film>-<ms>.png. PLAYWRIGHT_PORT picks the dev-server port.
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { clickLobbyOption } from '../tests/helpers/home-lobby.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const [film = 'all', trackArg = 'coast,tokyo,neon,alpine', layoutArg = '', outArg = 'artifacts/cinematics/race'] = process.argv.slice(2);
const out = new URL(outArg.endsWith('/') ? outArg : `${outArg}/`, new URL('../', import.meta.url));
const LAYOUTS = {
  desktop: { width: 1600, height: 900 },
  portrait: { width: 390, height: 844, touch: true },
  landscape: { width: 844, height: 390, touch: true },
  tablet: { width: 820, height: 1180, touch: true },
  'fold-book': { width: 900, height: 700, touch: true,
    segments: [{ left: 0, top: 0, width: 438, height: 700 }, { left: 462, top: 0, width: 438, height: 700 }] },
  'fold-tabletop': { width: 620, height: 840, touch: true,
    segments: [{ left: 0, top: 0, width: 620, height: 408 }, { left: 0, top: 432, width: 620, height: 408 }] },
};
const layouts = layoutArg ? layoutArg.split(',') : Object.keys(LAYOUTS);
// departure: Home, then shot 16 from the Home camera through its departure (900 ms) to just before the light dip.
const DEPARTURE_MS = [0, 150, 300, 450, 600, 750, 900, 1040];
const GRID_MS = [0, 500, 1040, 1100, 1450, 1840, 1900, 2050, 2175, 2300, 2490, 2600, 2750, 2900, 2990];
const FINISH_MS = [0, 120, 240, 460, 675, 1000, 1340, 1700, 2100, 2600, 3100, 3490];
// FINISH_PLACE=2 files the player behind the field (level hero); the default lets the race decide, normally first.
const place = Number(process.env.FINISH_PLACE) || 0, finishName = place > 1 ? 'finish-p2' : 'finish';

// Pin the two presentation clocks. They never touch the race clock, so the pinned frame is the shipped frame.
const PINS = {
  'race-prelude.ts': [
    [/return filmMs;/, 'return window.raceFilmPin ?? filmMs;'],
    [/if \(filmMs >= sequenceMs \|\| wallMs >= maxWallMs\)/, 'if (window.raceFilmPin == null && (filmMs >= sequenceMs || wallMs >= maxWallMs))'],
  ],
  'presentation.ts': [
    [/cinematic\.showFinishSkip\?\.\(state\.finishCameraMs !== null\);/,
      'if (window.finishFilmPin != null && completed && finishMode === "cinematic") { finish = window.finishFilmPin / 1000; state.results = false; state.finishCameraMs = window.finishFilmPin; state.finishBackdropMs = null; state.count = 0; }\n$&'],
  ],
  'main.js': [[/let race = createRace\(\);/, '$& window.gameplay = { get race() { return race; } };']],
};

const server = await createServer({ root, server: { host: '127.0.0.1', port: Number(process.env.PLAYWRIGHT_PORT) || 0 }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
const frames = (page, count = 4) => page.evaluate(async n => { for (let i = 0; i < n; i++) await new Promise(requestAnimationFrame); }, count);

async function openRace(track, layoutName) {
  const layout = LAYOUTS[layoutName];
  const context = await browser.newContext({ locale: 'en-US', viewport: { width: layout.width, height: layout.height }, hasTouch: !!layout.touch });
  await context.addInitScript(({ segments, track }) => {
    sessionStorage.setItem('skyline-rush-startup-skip', '1');
    for (const [key, value] of [['skyline-rush-opening-v1', '1'], ['skyline-rush-guide-seen', '1'], ['skyline-rush-whats-new-seen-v1', '999.0.0'],
      ['skyline-rush-music', 'off'], ['skyline-rush-unlocked', JSON.stringify([track])],
      ['skyline-rush-vfx', JSON.stringify({ quality: 'high', enabled: true, comfortable: false })]]) {
      if (localStorage.getItem(key) === null) localStorage.setItem(key, value);
    }
    if (segments) Object.defineProperty(window, 'viewport', { configurable: true, value: { segments } });
  }, { segments: layout.segments, track });
  const page = await context.newPage();
  for (const [file, edits] of Object.entries(PINS)) await page.route(u => u.pathname === `/src/${file}`, async route => {
    const response = await route.fetch();
    let source = await response.text();
    for (const [anchor, replacement] of edits) {
      if (!anchor.test(source)) throw new Error(`Capture anchor lost in ${file}: ${anchor}`);
      source = source.replace(anchor, replacement);
    }
    await route.fulfill({ response, body: source });
  });
  page.on('pageerror', error => console.error(`[${track}/${layoutName}] ${error.message}`));
  await page.goto(url);
  await page.locator('#start-button').waitFor({ state: 'attached' });
  if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
  if (track !== 'coast') await clickLobbyOption(page, `[data-track="${track}"]`);
  return { page, context };
}

async function shoot(page, track, layoutName, name, settle = 4) {
  await frames(page, settle);
  const dir = new URL(`${track}/`, out);
  await mkdir(dir, { recursive: true });
  await page.screenshot({ path: fileURLToPath(new URL(`${layoutName}-${name}.png`, dir)) });
}

async function capture(track, layoutName) {
  const { page, context } = await openRace(track, layoutName);
  try {
    const grid = film !== 'finish', departure = film === 'departure';
    if (departure) {
      await page.locator('#world:not([data-frame-loading])').waitFor({ timeout: 60_000 });
      await shoot(page, track, layoutName, 'home', 30);
    }
    await page.evaluate(pin => { window.raceFilmPin = pin; }, grid ? 0 : null);
    await page.locator('#start-button').click();
    if (grid) {
      await page.locator('body[data-race-prelude]').waitFor({ timeout: 60_000 });
      for (const ms of departure ? DEPARTURE_MS : GRID_MS) {
        await page.evaluate(pin => { window.raceFilmPin = pin; }, ms);
        await shoot(page, track, layoutName, `${departure ? 'departure' : 'grid'}-${String(ms).padStart(4, '0')}`);
      }
      if (departure) return;
      await page.evaluate(() => { window.raceFilmPin = null; });
      await page.locator('body:not([data-race-prelude])').waitFor();
      await shoot(page, track, layoutName, 'grid-handoff-live');
    }
    if (film === 'grid') return;
    await page.locator('body[data-phase="countdown"], body[data-phase="racing"]').first().waitFor({ timeout: 60_000 });
    if (!grid) await page.locator('#skip-race-prelude').click({ timeout: 5_000 }).catch(() => {});
    await page.evaluate(() => { window.gameplay.race.countdown = .01; });
    await page.locator('body[data-phase="racing"]').waitFor({ timeout: 60_000 });
    // Cross the real line at speed with NITRO burning, as a player would; the engine still writes the result.
    await page.evaluate(async behind => {
      const race = window.gameplay.race;
      race.traffic = [];
      if (behind) for (const rival of race.rivals.slice(0, behind)) rival.finishTime = 1e-3; // before any real finish time
      window.finishFilmPin = 0;
      Object.assign(race.player, { distance: race.length - 60, speed: 70, x: 0, nitro: 3, nitroTime: 2.5 });
      if (race.course) return;
      while (race.phase === 'racing') await new Promise(requestAnimationFrame);
    }, Math.max(0, place - 1));
    await page.locator('body[data-phase="finished"]').waitFor({ timeout: 60_000 });
    await shoot(page, track, layoutName, 'finish-live-before');
    for (const ms of FINISH_MS) {
      await page.evaluate(pin => { window.finishFilmPin = pin; }, ms);
      await shoot(page, track, layoutName, `${finishName}-${String(ms).padStart(4, "0")}`);
    }
    await page.evaluate(() => { window.finishFilmPin = null; });
    await page.locator('#race-overlay').waitFor({ state: 'visible', timeout: 30_000 });
    await page.waitForTimeout(1600);
    await shoot(page, track, layoutName, `${finishName}-results`);
  } finally { await context.close(); }
}

let failed = 0;
try {
  for (const track of trackArg.split(',')) for (const layoutName of layouts) {
    if (!LAYOUTS[layoutName]) throw new Error(`Unknown layout ${layoutName}`);
    try { await capture(track, layoutName); console.log(`ok ${track} ${layoutName}`); }
    catch (error) { failed++; console.error(`FAILED ${track} ${layoutName}: ${error.message.split('\n')[0]}`); }
  }
} finally {
  await browser.close();
  await server.close();
}
process.exitCode = failed ? 1 : 0;
