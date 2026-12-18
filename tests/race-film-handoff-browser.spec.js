import { expect } from '@playwright/test';
import { test } from './helpers/gameplay-browser.js';
import { clickLobbyOption } from './helpers/home-lobby.js';
import { ciTimeout } from './helpers/ci.js';

// The loader, a restart and a track switch all hand the screen to the grid film's first frame:
// no frame of the driver's rig, driving HUD or touch chrome is painted in between. A START pressed on Home
// (the first race, or after leaving one for another track) opens that film on the camera Home showed and
// cranes into the aerial (shot 16's departure); a restart or Race again opens on the aerial itself.
const HUD = ['.topbar', '#live-speedometer', '#fuel-meter', '#race-info', '#touch-controls'];
const film = page => page.getByRole('button', { name: 'Skip pre-race cinematic' });

test.use({ lowGraphics: false });
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'medium', enabled: true, comfortable: false }));
    localStorage.setItem('skyline-rush-unlocked', JSON.stringify(['tokyo']));
  });
});

/** Records every frame the game submits during a countdown, read after its frame callback and before the paint. */
async function recordGridFrames(page) {
  await page.evaluate(selectors => {
    const { composer, camera, player } = window.gameScene, canvas = document.querySelector('#world');
    const number = document.querySelector('#countdown-number'), countdown = document.querySelector('#countdown');
    const visible = node => !!node && !node.hidden && getComputedStyle(node).visibility === 'visible' && !!node.getClientRects().length;
    const races = new WeakMap();
    let count = 0;
    window.gridFrames = [];
    const render = composer.render.bind(composer);
    composer.render = dt => {
      const race = window.gameplay.race, rise = camera.position.y - player.position.y;
      render(dt);
      if (race.phase === 'ready') window.homeRise = rise;
      if (race.phase !== 'countdown') return;
      if (!races.has(race)) races.set(race, ++count);
      queueMicrotask(() => window.gridFrames.push({
        race: races.get(race), rise, shown: !canvas.hasAttribute('data-frame-loading'),
        film: document.body.hasAttribute('data-race-prelude'),
        hud: selectors.filter(selector => visible(document.querySelector(selector))),
        digit: visible(countdown) && /^[123]$/.test(number.textContent),
        finishSkip: visible(document.querySelector('#skip-finish-cinematic')),
        light: Number(getComputedStyle(document.querySelector('#skip-race-prelude > .cinematic-cut-light')).opacity),
      }));
    };
  }, HUD);
}

/** The frames of the latest race from the first one on screen up to the first countdown digit (all of them with `toDigit`). */
async function filmFrames(page, { toDigit = false, expectedRace } = {}) {
  await expect(film(page)).toBeVisible({ timeout: ciTimeout(30_000) });
  // A departure is judged over its whole crane, which takes 900 ms of the film, not over its opening frames.
  if (toDigit) await page.waitForFunction(() => {
    const latest = Math.max(...window.gridFrames.map(frame => frame.race));
    return window.gridFrames.some(frame => frame.race === latest && frame.digit);
  }, null, { timeout: ciTimeout(30_000) });
  // Browser animation callbacks can run without a newly presented game frame.
  // Wait for the same three composer samples the assertion requires, on this restart only.
  else await page.waitForFunction(race => {
    const frames = window.gridFrames.filter(frame => frame.race === race && frame.shown);
    const digit = frames.findIndex(frame => frame.digit);
    return (digit < 0 ? frames.length : digit) > 2;
  }, expectedRace, { timeout: ciTimeout(30_000) });
  return page.evaluate(() => {
    const latest = Math.max(...window.gridFrames.map(frame => frame.race));
    const frames = window.gridFrames.filter(frame => frame.race === latest && frame.shown);
    const digit = frames.findIndex(frame => frame.digit);
    // START can still be checking the track pack while Home continues drawing.
    return { race: latest, frames: digit < 0 ? frames : frames.slice(0, digit), homeRise: window.homeRise };
  });
}

function expectFilmFromFirstFrame({ frames }, path) {
  expect(frames.length, `${path}: the film reached the screen`).toBeGreaterThan(2);
  const [first] = frames;
  // Shot 16 opens 14 m above the car (more in a narrow frame); the driver's rig rides at about 2.5 m.
  expect(first.rise, `${path}: the first frame on screen is the opening aerial`).toBeGreaterThan(8);
  for (const frame of frames) {
    expect(frame.film, `${path}: the film owns every frame before the first digit`).toBe(true);
    expect(frame.hud, `${path}: no driving HUD or touch chrome under the film`).toEqual([]);
    expect(frame.finishSkip, `${path}: no finish control left behind`).toBe(false);
  }
  expect(first.light, `${path}: no light dip carried into the first frame`).toBe(0);
}

function expectDepartureFromHome({ frames, homeRise }, path) {
  expect(frames.length, `${path}: the film reached the screen`).toBeGreaterThan(2);
  const [first] = frames;
  // Shot 16's departure opens on the car-relative camera Home presented (about 2-4 m up), then cranes up.
  expect(homeRise, `${path}: Home was drawn before START`).toBeLessThan(8);
  expect(Math.abs(first.rise - homeRise), `${path}: the first frame is Home's camera (${first.rise} vs ${homeRise})`).toBeLessThan(.6);
  expect(Math.max(...frames.map(frame => frame.rise)), `${path}: the departure reaches the opening aerial`).toBeGreaterThan(8);
  for (const frame of frames) {
    expect(frame.film, `${path}: the film owns every frame before the first digit`).toBe(true);
    expect(frame.hud, `${path}: no driving HUD or touch chrome under the film`).toEqual([]);
    expect(frame.finishSkip, `${path}: no finish control left behind`).toBe(false);
  }
  expect(first.light, `${path}: no light dip carried into the first frame`).toBe(0);
}
/** Before a Home START: a Home frame drawn from now on, so a click that lands before Home draws again still has one. */
async function homeFrame(page) {
  await page.evaluate(() => { delete window.homeRise; });
  await page.waitForFunction(() => window.homeRise !== undefined, null, { timeout: ciTimeout(30_000) });
}

const LAYOUTS = [
  ['desktop 16:9', { viewport: { width: 1600, height: 900 } }],
  ['phone portrait', { viewport: { width: 390, height: 844 }, hasTouch: true }],
  ['phone landscape', { viewport: { width: 844, height: 390 }, hasTouch: true }],
  ['tablet', { viewport: { width: 820, height: 1180 }, hasTouch: true }],
  ['book fold', { viewport: { width: 900, height: 700 }, hasTouch: true },
    [{ left: 0, top: 0, width: 438, height: 700 }, { left: 462, top: 0, width: 438, height: 700 }]],
  ['tabletop fold', { viewport: { width: 620, height: 840 }, hasTouch: true },
    [{ left: 0, top: 0, width: 620, height: 408 }, { left: 0, top: 432, width: 620, height: 408 }]],
];

for (const [name, use, segments] of LAYOUTS) {
  test.describe(name, () => {
    test.use(use);
    test.beforeEach(async ({ page }) => {
      if (segments) await page.addInitScript(value => Object.defineProperty(window, 'viewport', { configurable: true, value: { segments: value } }), segments);
    });
    test(`the loader hands the screen to the first film frame (${name})`, async ({ gameplayPage: page }) => {
      test.setTimeout(ciTimeout(90_000));
      await recordGridFrames(page);
      await homeFrame(page);
      await page.locator('#start-button').click();
      expectDepartureFromHome(await filmFrames(page, { toDigit: true }), 'Home start');
    });
  });
}

test('restart from pause and race again replay the film from its first frame; a track switch through Home departs', async ({ gameplayPage: page }) => {
  test.setTimeout(ciTimeout(240_000));
  await page.setViewportSize({ width: 1600, height: 900 });
  await recordGridFrames(page);
  const racing = () => expect(page.locator('#race-status')).toHaveText('RACING', { timeout: ciTimeout(40_000) });
  await homeFrame(page);
  await page.locator('#start-button').click();
  expectDepartureFromHome(await filmFrames(page, { toDigit: true }), 'Home start');
  await racing();

  await page.locator('#pause-button').click();
  await expect(page.locator('#race-overlay')).toBeVisible();
  await page.locator('#again-button').click();
  const restarted = await filmFrames(page, { expectedRace: 2 });
  expect(restarted.race).toBe(2);
  expectFilmFromFirstFrame(restarted, 'restart from pause');

  // Restart again while this film is still on screen: it starts over without a frame of the driver's rig.
  await page.keyboard.press('Backspace');
  const midFilm = await filmFrames(page, { expectedRace: 3 });
  expect(midFilm.race).toBe(3);
  expectFilmFromFirstFrame(midFilm, 'restart during the film');
  await racing();

  const official = await page.evaluate(async () => {
    const race = window.gameplay.race;
    const { finishRace } = await import('/src/race-finish.js');
    for (const rival of race.rivals) rival.finishTime = 55;
    race.elapsed = 79.68;
    Object.assign(race.player, { distance: race.length, speed: 60 });
    if (race.course) race.course.cars.get('YOU').travel.finished = true;
    finishRace(race, race.length - 10, 1 / 60);
    return structuredClone(race.result);
  });
  await expect(page.locator('#skip-finish-cinematic')).toBeVisible({ timeout: ciTimeout(10_000) });
  await expect(page.locator('#race-overlay')).toBeVisible({ timeout: ciTimeout(30_000) });
  expect(await page.evaluate(() => window.gameplay.race.result)).toEqual(official);
  await page.locator('#again-button').click();
  const again = await filmFrames(page, { expectedRace: 4 });
  expect(again.race).toBe(4);
  expectFilmFromFirstFrame(again, 'race again from Results');
  await racing();

  await page.locator('#pause-button').click();
  await page.locator('#pause-leave').click();
  await page.locator('#leave-home').click();
  await clickLobbyOption(page, '[data-track="tokyo"]');
  await homeFrame(page);
  await page.locator('#start-button').click();
  const switched = await filmFrames(page, { toDigit: true });
  expect(await page.evaluate(() => window.gameplay.race.trackId)).toBe('tokyo');
  expectDepartureFromHome(switched, 'track switch through Home');
});
