import { expect } from '@playwright/test';
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from './helpers/gameplay-browser.js';
import { openGarageSection, useGarageRoadView } from './helpers/garage-browser.js';
import { clickLobbyOption } from './helpers/home-lobby.js';
import { ciTimeout } from './helpers/ci.js';
import { waitForHome, waitForWorldFrame } from './helpers/test.js';
import { AVAILABLE_PAINTS as PAINTS } from '../src/appearance.ts';
import { RACE_TRACKS } from '../src/race-tracks.ts';
import { UPCOMING_TRACKS } from '../src/upcoming-tracks.ts';

// A Riftfin T2 with no paint of its own wears the catalog default, Matte Gray, on every screen that draws it: the
// same colour, metalness, roughness, no clearcoat and the same reflection strength. Each probe reads the `*_paint`
// materials of the Riftfin in the scene the renderer actually drew last, so a screen with its own stage is covered.
const MATTE = PAINTS['matte-gray'];
const FINISH = { hex: MATTE.paint.slice(1), metalness: MATTE.metalness, roughness: MATTE.roughness, clearcoat: 0, matte: true };
const RIFTFIN = {
  'skyline-rush-stars': Object.fromEntries(Object.keys(RACE_TRACKS).map(id => [id, 3])),
  'skyline-rush-car': 'riftfin-t2',
};
const VIEWPORTS = [{ width: 1440, height: 900 }, { width: 390, height: 844 }, { width: 844, height: 390 }];
const shots = process.env.RIFTFIN_SHOTS;

async function prepare(page, url, viewport, quality, storage = RIFTFIN) {
  await page.setViewportSize(viewport);
  await page.addInitScript(([q, extra]) => {
    for (const [key, value] of [['guide-seen', '1'], ['whats-new-seen-v1', '999.0.0'], ['tutorial-completed', '1'], ['music', 'off'], ['sound', 'off'], ['locale', 'en']]) localStorage.setItem(`skyline-rush-${key}`, value);
    localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: q, enabled: true, comfortable: false }));
    for (const [key, value] of Object.entries(extra)) localStorage.setItem(key, JSON.stringify(value));
  }, [quality, storage]);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(url);
  await waitForHome(page); // Home is up (main.js ran) before the scene is read
  if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
  await expect.poll(() => page.evaluate(() => !!window.gameScene)).toBe(true);
  await page.evaluate(() => { // remember the last scene drawn (composer passes draw meshes, not scenes)
    const renderer = window.gameScene.renderer, render = renderer.render.bind(renderer);
    renderer.render = (scene, camera) => { if (scene.isScene) window.drawnScene = scene; return render(scene, camera); };
  });
  await expect(page.locator('#world')).toHaveAttribute('data-garage-model', 'model', { timeout: ciTimeout(20000) });
  return errors;
}

/** Reads every material of each Riftfin GLB under `root` (or the last drawn scene). */
const readFinish = (page, global = 'drawnScene') => page.evaluate(name => {
  const root = window[name], renderer = window.gameScene?.renderer, seen = new Set(), out = { paint: [], glass: [], cars: 0 };
  root?.traverse(object => {
    // A drawn scene holds other cars too; an exposed car (drift preview, premiere) is the Riftfin itself.
    if (name === 'drawnScene' ? object.userData.garageModel !== 'riftfin-t2' : object !== root) return;
    out.cars++;
    object.traverse(mesh => {
      for (const m of [mesh.material ?? []].flat()) {
        if (seen.has(m) || !(m.name.endsWith('_paint') || /glass/i.test(m.name))) continue;
        seen.add(m);
        const row = { name: m.name, type: m.type, hex: m.color.getHexString(), metalness: m.metalness, roughness: m.roughness,
          clearcoat: m.clearcoat ?? 0, env: m.envMapIntensity, matte: m.userData.matte ?? null, opacity: m.opacity };
        (m.name.endsWith('_paint') ? out.paint : out.glass).push(row);
      }
    });
  });
  if (renderer) Object.assign(out, { exposure: renderer.toneMappingExposure, toneMapping: renderer.toneMapping, environmentIntensity: root?.environmentIntensity ?? null });
  return out;
}, global);

const record = async (page, name, finish) => {
  const path = test.info().outputPath(`${name}.png`);
  await page.screenshot({ path });
  await test.info().attach(name, { path });
  await test.info().attach(`${name}.json`, { body: JSON.stringify(finish, null, 2), contentType: 'application/json' });
  if (shots) {
    mkdirSync(shots, { recursive: true });
    copyFileSync(path, join(shots, `${name}.png`));
    writeFileSync(join(shots, `${name}.json`), JSON.stringify(finish, null, 2));
  }
};

async function expectMatte(page, name, global) {
  let finish;
  if (!global) { // the main canvas: a painted frame of the current stage, then two more, before reading and capturing
    await waitForWorldFrame(page);
    const frame = await page.evaluate(() => window.gameScene.renderer.info.render.frame);
    await expect.poll(() => page.evaluate(() => window.gameScene.renderer.info.render.frame)).toBeGreaterThan(frame + 1);
  }
  await expect.poll(async () => {
    finish = await readFinish(page, global);
    return finish.paint.map(({ hex, metalness, roughness, clearcoat, matte }) => ({ hex, metalness, roughness, clearcoat, matte }));
  }, { message: name, timeout: ciTimeout(15000) }).toEqual(expect.arrayContaining([FINISH]));
  for (const row of finish.paint) expect({ ...row, name: undefined, type: undefined, env: undefined, opacity: undefined }, `${name} ${row.name}`)
    .toMatchObject({ hex: FINISH.hex, metalness: FINISH.metalness, roughness: FINISH.roughness, clearcoat: 0 });
  await record(page, name, finish);
  return finish;
}

const size = viewport => `${viewport.width}x${viewport.height}`;

for (const viewport of VIEWPORTS) for (const quality of ['low', 'high']) {
  test(`Riftfin Matte Gray: Home, Garage, Studio and race agree ${size(viewport)} ${quality}`, async ({ gameplayPage: page, gameplayURL }) => {
    test.setTimeout(ciTimeout(150000));
    const errors = await prepare(page, gameplayURL, viewport, quality);
    const tag = `${size(viewport)}-${quality}`;
    const env = [];
    env.push((await expectMatte(page, `home-${tag}`)).paint[0].env);
    await page.locator('#garage-button').click();
    await expect(page.locator('#garage-screen')).toBeVisible();
    env.push((await expectMatte(page, `garage-${tag}`)).paint[0].env);
    await useGarageRoadView(page);
    env.push((await expectMatte(page, `garage-road-${tag}`)).paint[0].env);
    await openGarageSection(page, 'paints');
    await expect(page.locator('[data-paint="matte-gray"]')).toHaveAttribute('data-state', 'equipped');
    await page.locator('#garage-studio-open').click();
    await expect(page.locator('#garage-screen')).toHaveAttribute('data-page', 'studio');
    env.push((await expectMatte(page, `studio-${tag}`)).paint[0].env);
    await page.locator('#garage-studio-back').click();
    await page.locator('#garage-close').click();
    await expect(page.locator('#garage-screen')).toBeHidden();
    await page.locator('#start-button').click();
    await expect(page.locator('#race-status')).toHaveText('RACING', { timeout: ciTimeout(15000) });
    await page.waitForTimeout(ciTimeout(1200)); // a moment of driving for the capture
    env.push((await expectMatte(page, `race-${tag}`)).paint[0].env);
    expect(new Set(env).size, 'one reflection strength on every screen: ' + env).toBe(1);
    expect(errors).toEqual([]);
  });
}

const comingSoon = Object.keys(UPCOMING_TRACKS)[0];
for (const viewport of VIEWPORTS) test(`Riftfin Matte Gray on Coming Soon ${comingSoon} ${size(viewport)}`, async ({ gameplayPage: page, gameplayURL }) => {
  test.setTimeout(ciTimeout(150000));
  const errors = await prepare(page, gameplayURL, viewport, 'high', { ...RIFTFIN, 'skyline-rush-unlocked': ['coast', comingSoon] });
  await clickLobbyOption(page, `[data-upcoming-track="${comingSoon}"]`);
  await expect(page.locator('#start-button span')).toHaveText('COMING SOON');
  await expect(page.locator('#track-loading')).toBeHidden({ timeout: ciTimeout(30000) }); // the stage, not its loading card
  await expectMatte(page, `coming-soon-${size(viewport)}`);
  expect(errors).toEqual([]);
});

// The drift preview and the car premiere have their own WebGL renderers; the route edit only exposes their car.
const expose = (page, file, anchor, replacement) => page.route(url => url.pathname === `/src/${file}`, async route => {
  const response = await route.fetch();
  const source = await response.text();
  if (source.split(anchor).length !== 2) throw new Error(`Missing or repeated anchor in ${file}: ${anchor}`);
  await route.fulfill({ response, body: source.replace(anchor, replacement) });
});

for (const viewport of VIEWPORTS) test(`Riftfin Matte Gray in the Garage drift preview ${size(viewport)}`, async ({ gameplayPage: page, gameplayURL }) => {
  test.setTimeout(ciTimeout(150000));
  await expose(page, 'garage-drift-preview.ts', 'rig = bindGarageRig(car, body);', 'rig = bindGarageRig(car, body); window.driftCar = car;');
  await page.emulateMedia({ reducedMotion: 'reduce' }); // a second live renderer: keep it still (browser-test-stability.md)
  const errors = await prepare(page, gameplayURL, viewport, 'high');
  await page.locator('#garage-button').click();
  await openGarageSection(page, 'effects');
  const category = page.locator('[data-vfx-category="drift-trail"]');
  await category.locator('[data-skin="drift-trail-rainbow"] .garage-skin-preview-hitarea').click();
  const preview = category.locator('[data-drift-preview]');
  await preview.scrollIntoViewIfNeeded();
  await expect(preview).toHaveAttribute('data-live', 'true', { timeout: ciTimeout(18000) });
  await expectMatte(page, `drift-preview-${size(viewport)}`, 'driftCar');
  expect(errors).toEqual([]);
});

test.describe('Car premiere', () => { test.use({ keepAcquisitionOpen: true }); for (const viewport of VIEWPORTS) test(`Riftfin Matte Gray in the car premiere ${size(viewport)}`, async ({ page, gameplayURL }) => {
  test.setTimeout(ciTimeout(90000));
  await expose(page, 'acquisition-car-stage.ts', 'paintCarModel(car, PAINTS[defaultPaint(id)]);', 'paintCarModel(car, PAINTS[defaultPaint(id)]); window.revealCar = car;');
  await page.setViewportSize(viewport);
  await page.goto(gameplayURL + 'tests/fixtures/acquisition-reveal.html?riftfin');
  await page.getByRole('button', { name: 'Present reward' }).click();
  const stage = page.locator('#acquisition-reveal [data-cinematic]');
  await expect(stage).toHaveAttribute('data-shot', 'hero', { timeout: ciTimeout(30000) });
  await expectMatte(page, `premiere-${size(viewport)}`, 'revealCar');
});
});
