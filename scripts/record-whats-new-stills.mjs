// Captures What's New stills from the real game (never a mock-up).
//   node scripts/record-whats-new-stills.mjs [results-cloud|ring-lanes|minimap-arrow|race-screen|garage-lighting
//     |garage-inspect|setting-toasts|lobby|race-stopwatch]
// Writes public/whats-new/{results-cloud,ring-lanes,minimap-arrow,race-screen,garage-lighting}/*.{en,zh-TW}.jpg and
// public/whats-new/{garage-inspect,setting-toasts,lobby,race-stopwatch}/*.{en,zh-TW}.webp (cwebp -q 85).
// Use `upcoming` for the bilingual showroom, Atlas and Results stills, or pass an individual theme from that set,
// such as riftfin-t2, cyan-widebody-gt, solar-vortex-gt, home-screen-install, race-instrument-deck or roadside-scenery.
import { execFileSync } from 'node:child_process';
import { mkdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { clickLobbyOption, openLobbyTracks } from '../tests/helpers/home-lobby.js';
import { openViewOptions } from '../tests/helpers/garage-browser.js';
import { vehicleStillClip } from './vehicle-still-framing.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const only = process.argv[2] ?? '';
const workshopCloseup = only === 'garage-inspection-workshop' && process.argv.includes('--workshop-closeup');
const LOCALES = [['en', 'en-US'], ['zh-TW', 'zh-TW']];
const HIDE_VERSION = '#whats-new-open { visibility: hidden !important; }';
const want = name => !only || only === name;

// The dev server defaults to the Garage `trial` build; players get `coming-soon`, so shoot that one.
process.env.GARAGE_VFX_RELEASE_MODE = 'coming-soon';
// Scan only the public entry's shared dependencies: a generic scan can discover disabled demo modules.
const server = await createServer({
  root, server: { host: '127.0.0.1', port: 0, watch: null, hmr: false },
  optimizeDeps: { noDiscovery: true, include: ['vue', 'three'] }, logLevel: 'error',
});
await server.listen();
const url = server.resolvedUrls.local[0];
const chrome = process.env.WHATS_NEW_CHROMIUM;
const browser = await chromium.launch({ ...(chrome ? { executablePath: chrome } : { channel: 'chrome' }), args: ['--enable-unsafe-swiftshader'] });

async function openPage({ locale, system, width, height, mobile, unlocked, car, deviceScaleFactor }) {
  const context = await browser.newContext({
    locale: system, viewport: { width, height }, hasTouch: mobile, isMobile: mobile, deviceScaleFactor,
  });
  await context.addInitScript(({ ids, car, locale }) => {
    sessionStorage.setItem('skyline-rush-startup-skip', '1');
    localStorage.setItem('skyline-rush-guide-seen', '1');
    localStorage.setItem('skyline-rush-opening-v1', '1');
    localStorage.setItem('skyline-rush-locale', locale);
    localStorage.setItem('skyline-rush-whats-new-seen-v1', '999.0.0');
    if (ids) localStorage.setItem('skyline-rush-unlocked', JSON.stringify(ids));
    if (car) localStorage.setItem('skyline-rush-car', JSON.stringify(car));
    if (car === 'riftfin-t2') {
      const tracks = ['coast', 'neon', 'canyon', 'aurora', 'spiral', 'taipei', 'tokyo', 'alpine'];
      localStorage.setItem('skyline-rush-stars', JSON.stringify(Object.fromEntries(tracks.map(id => [id, 3]))));
    }
  }, { ids: unlocked, car, locale: locale ?? (system === 'zh-TW' ? 'zh-TW' : 'en') });
  const page = await context.newPage();
  await page.route('**/src/main.js', async route => {
    const response = await route.fetch();
    const source = await response.text();
    const anchor = 'let race = createRace();';
    if (!source.includes(anchor)) throw new Error('Missing race anchor in main.js');
    await route.fulfill({
      response,
      body: source.replace(anchor, `${anchor} window.gameplay = { get race() { return race; } };`),
    });
  });
  await page.goto(url);
  await page.locator('body[data-phase="ready"] #start-button').waitFor({ timeout: 60000 });
  await page.waitForTimeout(700);
  if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
  await page.addStyleTag({ content: HIDE_VERSION });
  if (await page.locator('[data-wave3-wallet]').count()) throw new Error('Trial-only wallet chips are showing: the server is not on the coming-soon Garage build');
  return { context, page };
}

async function startRace(page) {
  await page.locator('#start-button').click();
  await page.locator('#countdown').waitFor({ state: 'hidden', timeout: 20000 });
}

async function shoot(page, path) {
  await mkdir(new URL('.', `file://${path}`).pathname, { recursive: true });
  await page.screenshot({ path, type: 'jpeg', quality: 90 });
  console.log(path);
}

// Screenshot PNG -> .webp at q85 (the format of the highlight images).
async function shootWebp(page, path, clip) {
  await mkdir(new URL('.', `file://${path}`).pathname, { recursive: true });
  const png = path.replace(/\.webp$/, '.png');
  await page.screenshot({ path: png, type: 'png', clip });
  execFileSync(process.env.WHATS_NEW_CWEBP ?? '/opt/homebrew/bin/cwebp', ['-quiet', '-q', '85', png, '-o', path]);
  await rm(png);
  console.log(path);
}

async function garageWorkshopClip(page) {
  const preview = page.locator('#garage-preview');
  const canvas = preview.locator('canvas#world');
  const angle = page.locator('#garage-angle-name');
  for (let i = 0; i < 5 && await angle.getAttribute('data-angle') !== 'cinematic'; i++) {
    await page.locator('#garage-angle-next').click();
  }
  if (await angle.getAttribute('data-angle') !== 'cinematic') throw new Error('Garage cinematic angle unavailable');
  // Use the real inspection camera and its live mesh bounds. Never move the DOM or stretch the car.
  for (let attempt = 0; attempt < 4; attempt++) {
    await canvas.scrollIntoViewIfNeeded();
    await page.locator('#garage-preview[data-car-bounds]').waitFor();
    const stage = await canvas.boundingBox();
    const bounds = JSON.parse(await preview.getAttribute('data-car-bounds'));
    const clip = stage && vehicleStillClip(stage, bounds);
    if (clip) {
      console.log('Workshop framing', JSON.stringify({ stage, bounds, clip }));
      return clip;
    }
    if (attempt < 3) {
      await page.locator('#garage-zoom-out').click();
      await page.waitForFunction(previous =>
        document.querySelector('#garage-preview').dataset.carBounds !== previous,
      JSON.stringify(bounds));
    }
  }
  throw new Error('The complete Workshop car could not fit with safety margin');
}

const announcementStills = {
  'riftfin-t2': [['', 1440, 900], ['portrait', 390, 844]],
  'cyan-widebody-gt': [['', 1440, 900], ['portrait', 390, 844]],
  'solar-vortex-gt': [['', 1440, 900], ['portrait', 390, 844]],
  'garage-inspection-workshop': [['', 1440, 900], ['portrait', 390, 844]],
  'track-poster-gallery': [['', 1440, 900], ['landscape', 844, 390], ['portrait', 390, 844]],
  'landscape-race-results': [['', 1440, 900], ['landscape', 844, 390]],
  'race-grid-loading': [['', 1440, 900], ['portrait', 390, 844]],
  'home-screen-install': [['', 1440, 900], ['portrait', 390, 844]],
  'race-instrument-deck': [['', 1440, 900], ['portrait', 390, 844]],
  'roadside-scenery': [['', 1440, 900]],
};

// Holds the throttle with the real key until the car is past `after` metres and has gone 2.5 s with no contact, no slowdown,
// no place change and no car alongside, so no contact notice or half-swapped standings row is in the picture.
async function driveUntilClear(page, after) {
  await startRace(page);
  await page.keyboard.down('ArrowUp');
  await page.waitForFunction(after => {
    const { player: p, traffic, rivals } = window.gameplay.race;
    const clear = [...traffic, ...rivals].every(c => Math.abs(c.distance - p.distance) > 9 || Math.abs(c.x - p.x) > 6);
    const place = rivals.filter(c => c.distance > p.distance).length;
    const last = window.calmRun, now = performance.now();
    const calm = clear && p.cooldown === 0 && p.speed > 30 && last?.place === place && p.speed > last.speed - 1;
    window.calmRun = { place, speed: p.speed, since: calm ? last.since : now };
    return p.distance > after && now - window.calmRun.since > 2500;
  }, after, { timeout: 120000, polling: 'raf' });
}

async function prepareAnnouncementStill(page, theme) {
  if (theme === 'track-poster-gallery') {
    await openLobbyTracks(page);
    const cities = page.locator('[data-track-filter="city"]');
    if (await cities.isVisible()) await cities.click();
    await page.locator('#track-chooser [data-track="neon"]').click();
    return;
  }
  if (theme === 'race-grid-loading') {
    // Hold the real scene-completion event long enough to capture the normal slow-load screen.
    await page.evaluate(() => {
      const dispatch = HTMLCanvasElement.prototype.dispatchEvent;
      HTMLCanvasElement.prototype.dispatchEvent = function (event) {
        if (this.id === 'world' && event.type === 'skyline:showcase-frame' && event.detail === 'tokyo') return true;
        return dispatch.call(this, event);
      };
    });
    await openLobbyTracks(page);
    await page.locator('#track-chooser [data-track="tokyo"]').click();
    await page.locator('#track-choose-confirm').click();
    await page.locator('#track-chooser').waitFor({ state: 'hidden' });
    await page.locator('#track-loading .track-loading-poster').waitFor();
    return;
  }
  if (theme === 'home-screen-install') {
    // The browser's own install offer is what opens this dialog; a fresh automated profile never receives one.
    await page.evaluate(() => {
      const offer = new Event('beforeinstallprompt', { cancelable: true });
      Object.defineProperties(offer, { prompt: { value: async () => {} }, userChoice: { value: new Promise(() => {}) } });
      window.dispatchEvent(offer);
    });
    await page.locator('#settings-button').click();
    await page.locator('[data-settings-section="display"]').click();
    await page.locator('#install-settings-button').click();
    await page.locator('#pwa-install-dialog[open]').waitFor();
    return;
  }
  if (theme === 'race-instrument-deck') return driveUntilClear(page, 300);
  if (theme === 'roadside-scenery') {
    await clickLobbyOption(page, '[data-track="canyon"]');
    return driveUntilClear(page, Number(process.env.WHATS_NEW_DISTANCE ?? 430));
  }
  if (theme === 'landscape-race-results') {
    await clickLobbyOption(page, '[data-race-mode="circuit"]');
    await startRace(page);
    await page.waitForFunction(() => window.gameplay.race.phase === 'racing');
    await page.evaluate(async () => {
      const { race } = window.gameplay;
      const { stepRace } = await import('/src/game.js');
      for (let i = 0; race.phase === 'racing' && i < 12000; i++) stepRace(race, { throttle: true }, .05);
      if (!race.result?.lapTimes?.length) throw new Error('Circuit run produced no lap times');
    });
    await page.locator('#again-button').waitFor({ timeout: 20000 });
    const reward = page.locator('#acquisition-reveal[open] .acquisition-continue');
    if (await reward.isVisible()) await reward.click();
    return;
  }
  await page.locator('#garage-button').click();
  // A points car cannot be equipped in this build: preview it, as a player does before buying.
  const solar = theme === 'solar-vortex-gt';
  if (solar) await page.locator('#garage-screen [data-car="solar-vortex-gt"]').click();
  await page.locator('#garage-studio-open').click();
  await openViewOptions(page);
  // Snap the doors and hardtop open: a still must not catch them mid-travel on a slow host.
  if (solar) await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.locator('#garage-doors').click();
  if (solar) await page.locator('#garage-roof').click();
  const view = page.locator('#garage-view-options-toggle[aria-expanded="true"]');
  if (await view.isVisible()) await view.click();
}

try {
  for (const [locale, system] of LOCALES) {
    for (const [theme, variants] of Object.entries(announcementStills)) {
      if (only !== theme && only !== 'upcoming') continue;
      // This still contains only the vehicle and stage, so both locales share one file per shape.
      if (workshopCloseup && locale !== 'en') continue;
      for (const [variant, width, height] of variants) {
        const car = theme === 'riftfin-t2' || theme === 'cyan-widebody-gt' ? theme : undefined;
        const { context, page } = await openPage({ locale, system, width, height, mobile: !!variant, car, deviceScaleFactor: 2,
          unlocked: ['coast', 'neon', 'canyon', 'aurora', 'spiral', 'tokyo', 'harbor-circuit'] });
        try {
          await prepareAnnouncementStill(page, theme);
          // A driving still is shot the moment the run is calm: another 1.4 s of full throttle can end in a crash.
          const driving = theme === 'race-instrument-deck' || theme === 'roadside-scenery';
          if (!driving) await page.waitForTimeout(theme === 'race-grid-loading' ? 220 : 1400);
          if (theme === 'race-grid-loading') await page.locator('#track-loading[data-state="in"] .track-loading-poster').waitFor();
          if (await page.locator('[data-wave3-wallet], #acquisition-reveal[open]').count()) throw new Error('Unexpected wallet or reward overlay');
          const workshop = workshopCloseup;
          // Solar is preview-only in this build: crop to the car, not the side panel that says so.
          const clip = workshop || theme === 'solar-vortex-gt' ? await garageWorkshopClip(page) : undefined;
          await shootWebp(page, `${root}public/whats-new/${theme}/${theme}${variant ? `.${variant}` : ''}${workshop ? '' : `.${locale}`}.webp`, clip);
        } finally {
          await context.close();
        }
      }
    }

    if (want('results-cloud')) {
      // 1440×900 so the cloud status line sits on-screen with the results headline.
      const { context, page } = await openPage({ locale, system, width: 1440, height: 900, mobile: false });
      await startRace(page);
      await page.evaluate(() => {
        const race = window.gameplay.race;
        race.elapsed = 80;
        Object.assign(race.player, { distance: race.length - 10, speed: 60 });
      });
      await page.locator('#again-button').waitFor({ timeout: 20000 });
      const cloud = page.locator('#result-cloud');
      await cloud.waitFor({ state: 'visible' });
      await cloud.scrollIntoViewIfNeeded();
      await page.waitForTimeout(900);
      await shoot(page, `${root}public/whats-new/results-cloud/results-cloud.${locale}.jpg`);
      await context.close();
    }

    if (want('garage-lighting')) {
      const { context, page } = await openPage({ locale, system, width: 1440, height: 900, mobile: false });
      await page.locator('#garage-button').click();
      await page.locator('#garage-wing').waitFor();
      await page.locator('#garage-lighting').click();
      await page.locator('#garage-lighting').waitFor({ state: 'visible' });
      await page.waitForFunction(() => document.querySelector('#garage-lighting')?.getAttribute('aria-pressed') === 'true');
      await page.addStyleTag({
        content: [
          '.garage-collection { display: none !important; }',
          '.garage-layout { grid-template-columns: 1fr !important; }',
          '#garage-studio-open { visibility: hidden !important; }',
          '#whats-new-open { visibility: hidden !important; }',
        ].join('\n'),
      });
      await page.waitForTimeout(1600);
      await shoot(page, `${root}public/whats-new/garage-lighting/garage-night.${locale}.jpg`);
      await context.close();
    }

    if (want('garage-inspect')) {
      const { context, page } = await openPage({ locale, system, width: 960, height: 600, mobile: false });
      await page.locator('#garage-button').click();
      await page.locator('#garage-studio-open').click();
      await page.locator('[data-garage-section="paints"]').click();
      await page.waitForFunction(() => document.querySelector('#garage-angle-name')?.getAttribute('data-angle') === 'side');
      await page.waitForTimeout(1600);
      await shootWebp(page, `${root}public/whats-new/garage-inspect/inspect.${locale}.webp`);
      await context.close();
    }

    if (want('setting-toasts')) {
      const { context, page } = await openPage({ locale, system, width: 960, height: 600, mobile: false });
      await page.keyboard.press('m');
      await page.waitForTimeout(500); // the toast lives 1.8 s; let its entry settle
      await shootWebp(page, `${root}public/whats-new/setting-toasts/toast.${locale}.webp`);
      await context.close();
    }

    if (want('lobby')) {
      // A returning player who has opened the first tracks, as the picture has always shown.
      const unlocked = ['coast', 'neon', 'canyon', 'aurora', 'spiral'];
      const { context, page } = await openPage({ locale, system, width: 960, height: 600, mobile: false, unlocked });
      await page.locator('#lobby-tracks-toggle').click();
      await page.locator('#track-chooser').waitFor({ state: 'visible' });
      await page.waitForTimeout(900);
      await shootWebp(page, `${root}public/whats-new/lobby/track-rail.${locale}.webp`);
      await context.close();
    }

    if (want('race-stopwatch')) {
      const { context, page } = await openPage({ locale, system, width: 960, height: 600, mobile: false });
      await startRace(page);
      await page.keyboard.down('ArrowUp');
      // Past 8 s, at speed, with no crash shield and no car alongside: the clock and HUD are all that fill the view.
      await page.waitForFunction(() => {
        const { elapsed, player: p, traffic, rivals } = window.gameplay.race;
        const clear = [...traffic, ...rivals].every(c => Math.abs(c.distance - p.distance) > 9 || Math.abs(c.x - p.x) > 6);
        return elapsed > 8 && p.speed > 30 && p.cooldown === 0 && clear;
      }, null, { timeout: 60000, polling: 'raf' });
      await shootWebp(page, `${root}public/whats-new/race-stopwatch/stopwatch.${locale}.webp`);
      await context.close();
    }

    if (want('ring-lanes') || want('minimap-arrow')) {
      const { context, page } = await openPage({ locale, system, width: 960, height: 600, mobile: false });
      await startRace(page);
      await page.keyboard.down('ArrowUp');
      await page.waitForFunction(() => {
        const race = window.gameplay.race;
        if (!race || race.phase !== 'racing') return false;
        const ahead = (race.rings ?? []).filter(r =>
          !r.hit && !('spin' in r) && r.radius > 3
          && r.distance > race.player.distance + 18
          && r.distance < race.player.distance + 85);
        if (ahead.length < 3) return false;
        const xs = ahead.map(r => r.x);
        return Math.min(...xs) <= -2.5 && Math.max(...xs) >= 2.5;
      }, null, { timeout: 50000 });
      await page.waitForTimeout(180);
      if (want('ring-lanes')) await shoot(page, `${root}public/whats-new/ring-lanes/ring-lanes.${locale}.jpg`);
      if (want('minimap-arrow')) await shoot(page, `${root}public/whats-new/minimap-arrow/minimap-arrow.${locale}.jpg`);
      await context.close();
    }

    if (want('race-screen')) {
      const { context, page } = await openPage({ locale, system, width: 390, height: 844, mobile: true });
      await startRace(page);
      await page.locator('[data-control="throttle"]').dispatchEvent('pointerdown', { pointerId: 1 });
      await page.waitForFunction(() => Number(document.querySelector('#speed')?.textContent) > 120, null, { timeout: 30000 });
      await page.waitForTimeout(600);
      await shoot(page, `${root}public/whats-new/race-screen/race-screen.${locale}.jpg`);
      await context.close();
    }
  }
} finally {
  await browser.close();
  await server.close();
}
