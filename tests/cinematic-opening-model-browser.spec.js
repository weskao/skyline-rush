import { writeFileSync } from 'node:fs';
import { expect } from '@playwright/test';
import { test } from './helpers/gameplay-browser.js';
import { clickLobbyOption } from './helpers/home-lobby.js';
import { ciTimeout } from './helpers/ci.js';
import { RACE_TRACKS } from '../src/race-tracks.ts';
import { UPCOMING_TRACKS } from '../src/upcoming-tracks.ts';

test.use({ startupSeen: false, cinematicSeen: true, lowGraphics: false, viewport: { width: 1000, height: 680 } });
const dune = Object.keys(UPCOMING_TRACKS)[0];

for (const launch of ['coast', dune]) test(`the equipped Riftfin is drawn in every replay venue after ${launch} Home`, async ({ page, gameplayURL }, info) => {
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
  await page.addInitScript(({ stars, dune }) => {
    localStorage.setItem('skyline-rush-stars', JSON.stringify(stars));
    localStorage.setItem('skyline-rush-car', JSON.stringify('riftfin-t2'));
    localStorage.setItem('skyline-rush-unlocked', JSON.stringify(['coast', dune]));
    localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'medium', enabled: true, comfortable: false }));
    localStorage.setItem('skyline-rush-music', 'off');
  }, { stars: Object.fromEntries(Object.keys(RACE_TRACKS).map(id => [id, 3])), dune });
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
  await expect.poll(result, { timeout: ciTimeout(30_000) }).toContain('riftfin-t2');
  const selection = () => page.evaluate(() => ({ track: window.gameplay.race.trackId, text: document.querySelector('#start-button').textContent,
    preferences: Object.fromEntries(Object.entries(localStorage).filter(([key]) => /^(skyline-rush-(car$|paint|track))/.test(key))) }));
  const original = await selection();
  const sceneModelUuid = () => page.evaluate(() => {
    let id = null;
    window.gameScene.composer.passes[0].scene.traverseVisible(o => { if (o.userData.garageModel === 'riftfin-t2') id = o.uuid; });
    return id;
  });
  const originalUuid = await sceneModelUuid();
  expect(originalUuid).toBeTruthy();
  await page.evaluate(() => {
    const { composer } = window.gameScene, render = composer.render.bind(composer);
    const canvas = document.querySelector('#world'), sceneMain = window.gameScene.scene, player = window.gameScene.player;
    window.openingModelFrames = [];
    composer.render = function (...args) {
      const scene = composer.passes[0].scene, models = [];
      const output = render(...args);
      if (!document.querySelector('#cinematic-opening[open]')) return output;
      scene.traverseVisible(o => { if (o.userData.garageModel) models.push(o.userData.garageModel); });
      const actualPlayer = player.children.some(o => o.visible && o.userData.garageModel === 'riftfin-t2');
      queueMicrotask(() => {
        if (canvas.dataset.openingVenue) window.openingModelFrames.push({
          venue: canvas.dataset.openingVenue, shot: document.querySelector('#cinematic-opening')?.dataset.shot,
          main: scene === sceneMain, models, actualPlayer
        });
      });
      return output;
    };
  });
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
  const absent = frames.filter(f => f.main && ['coast', 'tokyo'].includes(f.venue) && (!f.actualPlayer || !f.models.includes('riftfin-t2')));
  expect(absent, `missing equipped GLB in ${absent.length} of ${frames.length} live frames`).toEqual([]);
  // The first dark ignition frames can precede the settled Studio dressing. Later
  // Studio shots and the return to Home must render the selected vehicle, too.
  const settledStudio = frames.filter(f => f.venue === 'garage' && f.shot && f.shot !== '01-awakening');
  expect(settledStudio.length).toBeGreaterThan(1);
  expect(settledStudio.every(f => f.models.includes('riftfin-t2'))).toBe(true);
  expect(frames.filter(f => f.venue === 'home').every(f => f.models.includes('riftfin-t2'))).toBe(true);
  // Coming Soon's Start stays disabled; return focus to the enabled track picker instead.
  if (launch !== 'coast') await expect(page.locator('#start-button')).toBeDisabled();
  await expect(page.locator(launch === 'coast' ? '#start-button' : '#lobby-tracks-toggle')).toBeFocused();
  expect(await selection()).toEqual(original);
  await expect.poll(sceneModelUuid).toBe(originalUuid);
});
