import { openGarageSection, useGarageRoadView } from './helpers/garage-browser.js';
import { test, glbRoots, programs, modelInstances as instances, dressedAs as dressed, watchRequests } from './helpers/gameplay-browser.js';
import { ciTimeout } from './helpers/ci.js';
import { expect } from '@playwright/test';
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { PAINTS } from '../src/appearance.ts';
import { RACE_TRACKS } from '../src/race-tracks.ts';

// Riftfin T2 is the third player car: 24 Career stars or a one-day trial. Its GLB dresses the Garage, Home and the
// race car at the Roadster's size, wears every shared paint (Matte Gray by default) and carries two rear nozzles.
const GLB = /\/models\/cars\/(riftfin-t2|crimson-gt|roadster2)\/[\w-]+\.glb$/;
const MATTE_GRAY = PAINTS['matte-gray'].paint.slice(1);
const OWNED = { 'skyline-rush-stars': Object.fromEntries(Object.keys(RACE_TRACKS).map(id => [id, 3])) };
const RIFTFIN = { ...OWNED, 'skyline-rush-car': 'riftfin-t2' };

async function prepare(page, url, { quality = 'low', storage = {} } = {}) {
  await page.addInitScript(([q, extra]) => {
    for (const [key, value] of [['guide-seen', '1'], ['whats-new-seen-v1', '999.0.0'], ['tutorial-completed', '1'], ['music', 'off'], ['sound', 'off']]) localStorage.setItem(`skyline-rush-${key}`, value);
    localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: q, enabled: true, comfortable: false }));
    for (const [key, value] of Object.entries(extra)) if (localStorage.getItem(key) === null) localStorage.setItem(key, JSON.stringify(value)); // seed once: a reload keeps what the game saved
  }, [quality, storage]);
  const requests = await watchRequests(page, GLB), errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(url);
  if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
  await expect.poll(() => page.evaluate(() => !!window.gameScene)).toBe(true);
  return { requests, errors };
}

const modelReady = page => expect(page.locator('#world')).toHaveAttribute('data-garage-model', 'model', { timeout: ciTimeout(20000) });
const carButton = (page, id) => page.locator(`#garage-screen [data-car="${id}"]`);
const saved = (page, key) => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
// The GLB body has several materials (paint, trim, glass), so three loads it as a group: read its `*_paint` mesh.
const paintHex = page => page.evaluate(() => {
  let paint = null;
  window.gameScene.player.getObjectByName('body')?.traverse(o => { if (!paint && o.material?.name?.endsWith('_paint')) paint = o.material; });
  return paint?.color.getHexString() ?? null;
});
const attach = async (page, name) => {
  const path = test.info().outputPath(`${name}.png`);
  await page.screenshot({ path });
  await test.info().attach(name, { path });
  if (process.env.RIFTFIN_SHOTS) { mkdirSync(process.env.RIFTFIN_SHOTS, { recursive: true }); copyFileSync(path, join(process.env.RIFTFIN_SHOTS, `${name}.png`)); }
};

// Switching cars carries the equipped paint (CLAUDE.md 2026-11-15, crimson-gt-browser.spec.js): the Roadster's Pearl
// comes along. Matte Gray is the default only when the Riftfin starts with no paint of its own (the race test below).
test('Garage switches to the Riftfin T2 in the carried paint, keeps its own paint and reloads it', async ({ gameplayPage: page, gameplayURL }) => {
  test.setTimeout(ciTimeout(90000));
  const { requests, errors } = await prepare(page, gameplayURL, { storage: OWNED });
  await page.locator('#garage-button').click();
  await useGarageRoadView(page);
  await expect.poll(() => dressed(page)).toBe('roadster2');
  await expect(carButton(page, 'riftfin-t2')).toHaveAccessibleName('Riftfin T2');
  await carButton(page, 'riftfin-t2').click();
  await expect(carButton(page, 'riftfin-t2')).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => dressed(page)).toBe('riftfin-t2');
  await modelReady(page);
  expect(requests).toEqual(['/models/cars/roadster2/roadster2-low.glb', '/models/cars/riftfin-t2/riftfin-t2-low.glb']); // settled: the Riftfin dressing was polled above
  await expect.poll(() => paintHex(page)).toBe(PAINTS.pearl.paint.slice(1));
  await expect(page.locator('[data-paint="pearl"]')).toHaveAttribute('data-state', 'equipped');
  await attach(page, 'riftfin-garage-carried-paint');

  await openGarageSection(page, 'paints');
  await page.locator('[data-paint="aurora"]').click();
  await page.locator('#garage-equip').click();
  await expect(page.locator('[data-paint="aurora"]')).toHaveAttribute('data-state', 'equipped');
  await expect.poll(() => saved(page, 'skyline-rush-car-paints')).toEqual({ 'riftfin-t2': 'aurora' });
  await expect.poll(() => saved(page, 'skyline-rush-car')).toBe('riftfin-t2');

  await page.reload();
  if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
  await modelReady(page);
  await expect.poll(() => instances(page)).toEqual({ home: expect.any(String) });
  await expect.poll(() => dressed(page)).toBe('riftfin-t2');
  await expect.poll(() => paintHex(page)).toBe(PAINTS.aurora.paint.slice(1));
  expect(errors).toEqual([]);
});

test('every shared paint previews on the Riftfin T2', async ({ gameplayPage: page, gameplayURL }) => {
  test.setTimeout(ciTimeout(90000));
  await prepare(page, gameplayURL, { storage: RIFTFIN });
  await page.locator('#garage-button').click();
  await useGarageRoadView(page);
  await modelReady(page);
  await openGarageSection(page, 'paints');
  for (const [id, paint] of Object.entries(PAINTS)) {
    await page.locator(`[data-paint="${id}"]`).click();
    await expect.poll(() => paintHex(page), { message: id }).toBe(paint.paint.slice(1));
  }
});

test('race: the equipped Riftfin T2 races with its two rear nozzles and compiles nothing mid-race', async ({ gameplayPage: page, gameplayURL }) => {
  test.setTimeout(ciTimeout(90000));
  const { requests, errors } = await prepare(page, gameplayURL, { quality: 'high', storage: RIFTFIN });
  await modelReady(page);
  expect(requests).toEqual(['/models/cars/riftfin-t2/riftfin-t2.glb']); // settled: modelReady waited for the dressing
  await attach(page, 'riftfin-home');
  await page.locator('#start-button').click();
  await expect(page.locator('#race-status')).toHaveText('RACING', { timeout: ciTimeout(15000) });
  expect(await glbRoots(page)).toBe(1);
  const nozzles = await page.evaluate(() => [1, 2, 3, 4].map(i => !!window.gameScene.player.getObjectByName(`nozzle_rear_0${i}`)));
  expect(nozzles, 'exactly two rear nozzles').toEqual([true, true, false, false]);
  const before = await programs(page);
  await page.waitForTimeout(ciTimeout(1500)); // a moment of driving for the capture
  await attach(page, 'riftfin-race');
  expect(await programs(page), 'no shader compiled while driving').toBe(before);
  expect(await paintHex(page)).toBe(MATTE_GRAY);
  expect(errors).toEqual([]);
});
