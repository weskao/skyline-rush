import { clickLobbyOption, openLobbyTracks } from './helpers/home-lobby.js';
import { selectLocale } from './helpers/locale-browser.js';
import { test, expect, gotoHome, settled, waitForWorldFrame } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';
import { resizeTo } from './helpers/viewport.js';
import { RACE_TRACKS } from '../src/game.js';
import { UPCOMING_TRACKS } from '../src/upcoming-tracks.ts';
import { brightness } from './helpers/frame-brightness.js';
const ids = Object.keys(RACE_TRACKS);
const upcomingIds = Object.keys(UPCOMING_TRACKS);
const newIds = ['taipei', 'tokyo', 'alpine', 'coastal', 'cosmic'];
const classicIds = ids.filter(id => !newIds.includes(id));
const seed = page => page.addInitScript(ids => {
  localStorage.setItem('skyline-rush-unlocked', JSON.stringify(ids));
  localStorage.setItem('skyline-rush-music', 'off');
}, ids);
test('classic track cards render native 3× teasers at gallery and compact sizes', async ({ page }) => {
  await seed(page);
  const artwork = page.locator('[data-track] .track-preview.upcoming-thumb img');
  const posterRequests = [];
  page.on('request', request => {
    if (new URL(request.url()).pathname.includes('/track-posters/')) posterRequests.push(request.url());
  });
  for (const { width, height, portraitArtwork } of [
    { width: 1440, height: 900, portraitArtwork: true }, { width: 1920, height: 1080, portraitArtwork: true },
    { width: 430, height: 932, portraitArtwork: false }, { width: 844, height: 390, portraitArtwork: false },
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    posterRequests.length = 0;
    await openLobbyTracks(page);
    await settled(page.locator('#track-chooser'));
    await expect(artwork).toHaveCount(ids.length);
    const rendered = await artwork.evaluateAll(images => Promise.all(images.map(async image => {
      // Decode cards outside the scroll viewport as well as the first visible screen.
      image.loading = 'eager';
      await image.decode();
      const { width, height } = image.getBoundingClientRect();
      return {
        url: new URL(image.currentSrc).pathname.split('/').pop(), fallback: new URL(image.src).pathname.split('/').pop(),
        natural: [image.naturalWidth, image.naturalHeight], width, height,
        fit: getComputedStyle(image).objectFit,
      };
    })));
    for (const [i, id] of ids.entries()) {
      const image = rendered[i];
      const context = `${width}×${height} ${id} teaser ${image.width}×${image.height}`;
      expect(image.fallback, context).toBe(`${id}.jpg`);
      expect(image.url, context).toBe(portraitArtwork ? `${id}@3x.webp` : `${id}.jpg`);
      expect(image.fit, context).toBe('cover');
      if (portraitArtwork) {
        expect(image.natural[0], context).toBeGreaterThanOrEqual(900);
        expect(image.natural[1], context).toBeGreaterThanOrEqual(1440);
      } else expect(image.natural, context).toEqual([1136, 410]);
      expect(image.width, context).toBeGreaterThan(0);
      expect(image.height, context).toBeGreaterThan(0);
      expect(Math.min(image.natural[0] / image.width, image.natural[1] / image.height), context).toBeGreaterThanOrEqual(3);
    }
    if (!portraitArtwork) expect(posterRequests, `${width}×${height} no desktop poster requests`).toEqual([]);
  }
});

test('a wide unfolded display switches posters without stretching art across a hinge', async ({ page }) => {
  await seed(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.addInitScript(() => {
    const segments = [{ left: 0, top: 0, width: 620, height: 900 }, { left: 660, top: 0, width: 620, height: 900 }];
    Object.defineProperty(window, 'viewport', { configurable: true, value: undefined });
    Object.defineProperty(window, 'getWindowSegments', { configurable: true, value: () => segments });
  });
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-fold-axis', 'vertical');
  await openLobbyTracks(page);
  const artwork = page.locator('[data-track="coast"] .track-preview img');
  const source = () => artwork.evaluate(image => image.currentSrc.split('/').pop());
  await expect.poll(source).toBe('coast.jpg');
  await page.evaluate(() => {
    Reflect.deleteProperty(window, 'getWindowSegments');
    window.dispatchEvent(new Event('resize'));
  });
  await expect(page.locator('body')).not.toHaveAttribute('data-fold-axis', 'vertical');
  await expect.poll(source).toBe('coast@3x.webp');
});

test('a missing desktop poster keeps that track panorama and the native selection usable', async ({ page }) => {
  await seed(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.route('**/track-posters/coast@3x.webp', route => route.fulfill({ status: 404 }));
  await page.goto('/');
  await openLobbyTracks(page);
  const artwork = page.locator('[data-track="coast"] .track-preview img');
  await expect.poll(() => artwork.evaluate(image => [image.currentSrc.split('/').pop(), image.naturalWidth])).toEqual(['coast.jpg', 1136]);
  await expect(page.locator('[data-track="coast"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#track-choose-confirm')).toBeEnabled();
});
test('all home route previews and bilingual names are available without exposing classic shortcuts', async ({ page }) => {
  await seed(page);
  await page.goto('/');
  // The home screen includes the classic catalog AND gated CourseGraph previews. Graph maps legitimately
  // contain multiple ground/flight edges; only classic maps promise a single non-secret centreline.
  const classicMaps = page.locator('[data-track] .track-route-map');
  await expect(page.locator('[data-track]')).toHaveCount(ids.length);
  await expect(page.locator('[data-upcoming-track]')).toHaveCount(upcomingIds.length);
  await expect(page.locator('#lobby-track-options .track-route-map svg')).toHaveCount(ids.length + upcomingIds.length);
  await expect(page.locator('#lobby-hero-map svg')).toHaveCount(1);
  await expect(classicMaps.locator('polyline.route-overview-line')).toHaveCount(ids.length);
  // Sky Spiral's upper-loop and direction overlays are decoration, not extra roads.
  await expect(classicMaps.locator('polyline:not(.route-overview-line):not(.route-spiral-upper):not(.route-spiral-direction)')).toHaveCount(0);
  await expect(classicMaps.locator('polyline')).toHaveCount(ids.length + 2);
  for (const id of upcomingIds)
    await expect(page.locator(`[data-upcoming-track="${id}"] .route-overview-line`).first(), `${id} has an authored route`).toHaveAttribute('points', /\d/);
  for (const id of ids) {
    const teaser = page.locator('[data-track="' + id + '"] .track-preview img');
    await expect(teaser, id + ' uses its authored teaser').toHaveAttribute('src', new RegExp('track-teasers/' + id + '\\.jpg$'));
  }
  await selectLocale(page, 'zh-TW');
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-TW');
  await expect(page.locator('[data-track="taipei"] strong')).toHaveText('台北古都');
  await expect(page.locator('[data-track="cosmic"] strong')).toHaveText('星際軌道');
  await expect(page.locator('#track-length')).toHaveText('5 KM 衝刺賽');
  await selectLocale(page, 'en');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('[data-track="taipei"] strong')).toHaveText('Taipei Heritage');
  await expect(page.locator('#track-length')).toHaveText('5 KM SPRINT');
});
// The classic courses: the flat road in world.js needs WebGL, so only a real frame can check it. The tour courses are covered by
// phase5-world-tour-browser.spec.js (same race start, frame brightness at 1440x900).
for (const id of classicIds) test(`course ${id} renders a lit scene and exposes racer HUD markers`, async ({page}) => {
  await seed(page);
  const errors=[];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('/');
  const button=page.locator(`[data-track="${id}"]`);
  await clickLobbyOption(page, `[data-track="${id}"]`);
  await expect(button).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('#track-note')).not.toBeEmpty();
  await page.locator('#start-button').click();
  await expect(page.locator('#race-route-map [data-racer]')).toHaveCount(8);
  await expect(page.locator('#race-status')).toHaveText('RACING');
  expect(await brightness(page), `${id} frame is not black`).toBeGreaterThan(30);
  expect(errors).toEqual([]);
});
test('live minimap does not duplicate secret corridors and moves marker positions', async ({ page }) => {
  await seed(page);await page.goto('/');
  await page.locator('#start-button').click();
  const map=page.locator('#race-route-map svg');
  await expect(map.locator('polyline.route-overview-line')).toHaveCount(1);
  await expect(map.locator('polyline.route-travelled')).toHaveCount(1);
  await expect(map.locator('polyline:not(.route-overview-line, .route-travelled)')).toHaveCount(0);
  await expect(map.locator('[data-racer]')).toHaveCount(8);
  const marker=map.locator('[data-racer="YOU"]');
  const start=await marker.getAttribute('cy');
  await expect(page.locator('#race-status')).toHaveText('RACING');
  await page.keyboard.down('w');
  await expect(marker).not.toHaveAttribute('cy',start);
});

// Keep review captures on the real renderer, one course per test so a cold
// software-WebGL scene cannot use up the shared budget for the remaining shots.
const tourShot = (page, info, name) => page.screenshot({
  path: info.outputPath(`world-tour-${name}.png`), animations: 'disabled',
});
for (const id of newIds) test(`capture the ${id} World Tour desktop preview`, async ({ page }, info) => {
  await seed(page);
  await gotoHome(page);
  await clickLobbyOption(page, `[data-track="${id}"]`);
  await waitForWorldFrame(page);
  await tourShot(page, info, `${id}-desktop`);
});

test('capture the Taipei race HUD on desktop and portrait', async ({ page }, info) => {
  await seed(page);
  await gotoHome(page);
  await clickLobbyOption(page, '[data-track="taipei"]');
  await page.locator('#start-button').click();
  await expect(page.locator('#race-status')).toHaveText('RACING', { timeout: ciTimeout(25_000) });
  await expect(page.locator('#race-route-map [data-racer]')).toHaveCount(8);
  await tourShot(page, info, 'taipei-race-map');
  await resizeTo(page, 390, 844);
  await expect(page.locator('#race-route-map')).toBeVisible();
  await tourShot(page, info, 'taipei-mobile');
});

test('Alpine and Cosmic minimaps expose cached climb and descent cues from the main road',async({page})=>{
 await seed(page);await page.goto('/');
 for(const id of ['alpine','cosmic']){
   const button=page.locator(`[data-track="${id}"]`);
   const overview=button.locator('svg.route-overview');
   await expect(overview.locator('.route-elevation-cue[data-direction="up"]')).toHaveCount(1);
   await expect(overview.locator('.route-elevation-cue[data-direction="down"]')).toHaveCount(1);
   await expect(overview.locator('.route-overview-line')).toHaveCount(1);
   await clickLobbyOption(page, `[data-track="${id}"]`);
   await page.locator('#start-button').click();
   const live=page.locator('#race-route-map svg.route-overview');
   await expect(live.locator('.route-elevation-cue')).toHaveCount(2);
   await expect(live.locator('[data-racer]')).toHaveCount(8);
   await expect(live).toHaveAttribute('aria-label', /.+/);
   // Cached vectors remain static; only moving racer positions are updated.
   const original=await live.evaluate(el=>(window.__worldTourAltMap=el,el.querySelectorAll('*').length));
   await page.waitForTimeout(400);
   expect(await live.evaluate((el, expected)=>el===window.__worldTourAltMap&&el.querySelectorAll('*').length===expected,original)).toBe(true);
   // Restart to restore the map selector without leaving ghost DOM behind.
   await page.goto('/');
 }
 for(const id of ['taipei','tokyo','coastal']){
   await expect(page.locator(`[data-track="${id}"] .route-elevation-cue`)).toHaveCount(0);
 }
});
