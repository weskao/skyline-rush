import { writeFileSync } from 'node:fs';
import { expect } from '@playwright/test';
import { test } from './helpers/gameplay-browser.js';
import { clickLobbyOption } from './helpers/home-lobby.js';
import { ciTimeout } from './helpers/ci.js';
import { seedAllCars } from './helpers/gt-progress.js';
import { UPCOMING_TRACKS } from '../src/upcoming-tracks.ts';

test.use({ startupSeen: false, cinematicSeen: true, lowGraphics: false, viewport: { width: 1000, height: 680 } });
const dune = Object.keys(UPCOMING_TRACKS)[0];

for (const [launch, car] of [['coast', 'riftfin-t2'], [dune, 'riftfin-t2'], ['coast', 'solar-vortex-gt']]) test(`the equipped ${car} is drawn in every replay venue after ${launch} Home`, async ({ page, gameplayURL }, info) => {
  test.setTimeout(ciTimeout(155_000));
  for (const [file, anchor, hook] of [
    ['main.js', 'let race = createRace();', 'window.gameplay = { get race() { return race; } };'],
    ['world.js', 'scene.add(player);', 'window.gameScene = { scene, player, composer };'],
  ]) {
    await page.route(url => url.pathname === `/src/${file}`, async route => {
      const response = await route.fetch(), source = await response.text();
      expect(source).toContain(anchor);
      await route.fulfill({ response, body: source.replace(anchor, anchor + ' ' + hook) });
    });
  }
  await seedAllCars(page);
  await page.addInitScript(({ car, dune }) => {
    localStorage.setItem('skyline-rush-car', JSON.stringify(car));
    localStorage.setItem('skyline-rush-unlocked', JSON.stringify(['coast', dune]));
    localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'medium', enabled: true, comfortable: false }));
    localStorage.setItem('skyline-rush-music', 'off');
  }, { car, dune });
  await page.goto(gameplayURL);
  await page.getByRole('button', { name: 'Enter game', exact: true }).click({ timeout: ciTimeout(45_000) });
  if (launch !== 'coast') await clickLobbyOption(page, `[data-upcoming-track="${launch}"]`);
  const result = () => page.evaluate(() => {
    if (!window.gameScene) return [];
    const scene = window.gameScene.composer.passes[0].scene;
    const ids = [];
    scene.traverseVisible(o => { if (o.userData.garageModel) ids.push(o.userData.garageModel); });
    return ids;
  });
  await expect.poll(result, { timeout: ciTimeout(30_000) }).toContain(car);
  const selection = () => page.evaluate(() => ({ track: window.gameplay.race.trackId, text: document.querySelector('#start-button').textContent,
    preferences: Object.fromEntries(Object.entries(localStorage).filter(([key]) => /^(skyline-rush-(car$|paint|track))/.test(key))) }));
  const original = await selection();
  const sceneModelUuid = () => page.evaluate(car => {
    let id = null;
    window.gameScene.composer.passes[0].scene.traverseVisible(o => { if (o.userData.garageModel === car) id = o.uuid; });
    return id;
  }, car);
  const originalUuid = await sceneModelUuid();
  expect(originalUuid).toBeTruthy();
  await page.evaluate(({ car, visual }) => {
    const { composer } = window.gameScene, render = composer.render.bind(composer);
    const canvas = document.querySelector('#world'), sceneMain = window.gameScene.scene, player = window.gameScene.player;
    window.openingModelFrames = [];
    composer.render = function (...args) {
      const scene = composer.passes[0].scene, models = [];
      let key = 0;
      // The Solar ignites its own headlamp. Riftfin has none, so the studio key sweeps its contour instead.
      scene.traverseVisible(o => {
        if (car === 'solar-vortex-gt' ? o.material?.name === 'solar_lamp' : o.isDirectionalLight) key = Math.max(key, o.material?.emissiveIntensity ?? o.intensity);
      });
      const output = render(...args);
      if (!document.querySelector('#cinematic-opening[open]')) return output;
      scene.traverseVisible(o => { if (o.userData.garageModel) models.push(o.userData.garageModel); });
      const actualPlayer = player.children.some(o => o.visible && o.userData.garageModel === car);
      if (visual && canvas.dataset.openingVenue === 'garage' && key > (window.openingPeak?.key ?? 0)) window.openingPeak = { key, image: canvas.toDataURL('image/jpeg', .9) };
      queueMicrotask(() => {
        if (canvas.dataset.openingVenue) window.openingModelFrames.push({
          venue: canvas.dataset.openingVenue, shot: document.querySelector('#cinematic-opening')?.dataset.shot,
          main: scene === sceneMain, models, actualPlayer, key
        });
      });
      return output;
    };
  }, { car, visual: !!process.env.MOTORSPORT_VISUAL });
  await page.locator('#settings-button').click();
  await page.locator('[data-settings-section=display]').click();
  await page.getByRole('button', { name: 'Replay opening', exact: true }).click();
  await expect(page.locator('#cinematic-opening[open]')).toBeVisible({ timeout: ciTimeout(20_000) });
  await expect(page.locator('#cinematic-opening[open]')).toHaveCount(0, { timeout: ciTimeout(72_000) });
  const frames = await page.evaluate(() => window.openingModelFrames);
  writeFileSync(info.outputPath('actual-frames.json'), JSON.stringify({ original, frames }, null, 2));
  const venues = frames.map(f => f.venue).filter((venue, index, all) => index === 0 || venue !== all[index - 1]);
  expect(venues).toEqual(['garage', 'tokyo', 'coast', 'home']);
  expect(frames.some(f => f.main && f.venue === 'tokyo')).toBe(true);
  const absent = frames.filter(f => f.main && ['coast', 'tokyo'].includes(f.venue) && (!f.actualPlayer || !f.models.includes(car)));
  expect(absent, `missing equipped GLB in ${absent.length} of ${frames.length} live frames`).toEqual([]);
  // The first dark ignition frames can precede the settled Studio dressing. Later
  // Studio shots and the return to Home must render the selected vehicle, too.
  const settledStudio = frames.filter(f => f.venue === 'garage' && f.shot && f.shot !== '01-awakening');
  expect(settledStudio.length).toBeGreaterThan(1);
  expect(settledStudio.every(f => f.models.includes(car))).toBe(true);
  expect(frames.filter(f => f.venue === 'home').every(f => f.models.includes(car))).toBe(true);
  // The lamp or the sweep brightens during the first shot only.
  const studioKey = shown => Math.max(...frames.filter(f => f.venue === 'garage' && (f.shot === '01-awakening') === shown).map(f => f.key));
  // How bright the sweep gets is pinned in cinematic-lighting.test.js: a slow runner draws only a few frames of this shot.
  expect(studioKey(true)).toBeGreaterThan(studioKey(false));
  if (process.env.MOTORSPORT_VISUAL) writeFileSync(info.outputPath('ignition-peak.jpg'),
    Buffer.from((await page.evaluate(() => window.openingPeak.image)).split(',')[1], 'base64'));
  // Coming Soon's Start stays disabled; return focus to the enabled track picker instead.
  if (launch !== 'coast') await expect(page.locator('#start-button')).toBeDisabled();
  await expect(page.locator(launch === 'coast' ? '#start-button' : '#lobby-tracks-toggle')).toBeFocused();
  expect(await selection()).toEqual(original);
  await expect.poll(sceneModelUuid).toBe(originalUuid);
});
