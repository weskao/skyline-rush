import { captureHooks, test } from './helpers/gameplay-browser.js';
import { openGarageSection, useGarageRoadView } from './helpers/garage-browser.js';
import { ciTimeout } from './helpers/ci.js';
import { expect } from '@playwright/test';
import { chooseGarageAngle } from './helpers/garage-angle.js';

// The authored Roadster GLB replaces the procedural car in the Garage and follows its
// wheels, active wing, flight pose and paint (src/garage-model-rig.ts).
const GLB = /\/models\/cars\/roadster2\/roadster2(-low)?\.glb$/;

async function prepare(page, url, quality = 'high') {
  await captureHooks(page);
  await page.addInitScript(q => {
    for (const [key, value] of [['guide-seen', '1'], ['tutorial-completed', '1'], ['music', 'off'], ['sound', 'off']]) localStorage.setItem(`skyline-rush-${key}`, value);
    localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: q, enabled: true, comfortable: false }));
  }, quality);
  const requests = [], errors = [];
  page.on('request', request => { if (GLB.test(new URL(request.url()).pathname)) requests.push(request.url()); });
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(url);
  if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
  return { requests, errors };
}

const world = page => page.locator('#world');
/** Local TRS of a GLB node vs its procedural partner on the Home showcase car. */
const pair = (page, glbName, procedural) => page.evaluate(([name, path]) => {
  const car = window.gameScene.player;
  const glb = car.getObjectByName(name);
  const wing = car.userData.wing;
  const source = { wing, blade: wing.userData.blade, wheel: car.userData.wheels[0] }[path];
  const round = a => a.map(v => Math.round(v * 1e4) / 1e4);
  return glb && { glb: round([...glb.position.toArray(), ...glb.quaternion.toArray()]), proc: round([...source.position.toArray(), ...source.quaternion.toArray()]) };
}, [glbName, procedural]);
const paintHex = page => page.evaluate(() => {
  const car = window.gameScene.player;
  return { glb: car.getObjectByName('body').material.color.getHexString(), proc: car.userData.body.material.color.getHexString() };
});
const attach = async (page, name) => {
  const path = test.info().outputPath(`${name}.png`);
  await page.screenshot({ path });
  await test.info().attach(name, { path });
};

test('Garage Home shows the Roadster GLB; wheels, wing, flight and paint follow the procedural car', async ({ page, gameplayURL }) => {
  const { requests, errors } = await prepare(page, gameplayURL);
  await page.locator('#garage-button').click();
  await useGarageRoadView(page);
  await expect(world(page)).toHaveAttribute('data-garage-model', 'model', { timeout: ciTimeout(20000) });
  expect(requests).toHaveLength(1); // settled: model state polled above
  await expect.poll(() => pair(page, 'wheel_fl', 'wheel')).toEqual(expect.objectContaining({ glb: expect.any(Array) }));
  await attach(page, 'roadster-home-ground');

  await page.locator('#garage-wing').click();
  await expect(page.locator('#garage-preview')).toHaveAttribute('data-garage-wing', 'true');
  await expect.poll(async () => { const p = await pair(page, 'wing_blade', 'blade'); return p.glb[3] !== 0 && JSON.stringify(p.glb) === JSON.stringify(p.proc); },
    { timeout: ciTimeout(10000) }).toBe(true);
  await attach(page, 'roadster-home-wing');

  await page.locator('button[data-garage-mode="flight"]').click();
  await expect(page.locator('#garage-preview')).toHaveAttribute('data-garage-mode', 'flight');
  await expect.poll(async () => { const p = await pair(page, 'wheel_fl', 'wheel'); return JSON.stringify(p.glb) === JSON.stringify(p.proc); }).toBe(true);
  await attach(page, 'roadster-home-flight');

  const before = (await paintHex(page)).glb;
  await openGarageSection(page, 'paints');
  await page.locator('[data-paint]:not([data-paint="pearl"])').first().click();
  await expect.poll(async () => { const p = await paintHex(page); return p.glb === p.proc && p.glb !== before; }).toBe(true);
  expect(errors).toEqual([]);
});

test('Preview Studio front/side/rear/orbit show the GLB in frame', async ({ page, gameplayURL }) => {
  await prepare(page, gameplayURL);
  await page.locator('#garage-button').click();
  await expect(world(page)).toHaveAttribute('data-garage-model', 'model', { timeout: ciTimeout(20000) });
  await page.locator('#garage-studio-open').click();
  await expect.poll(async () => JSON.parse((await world(page).getAttribute('data-garage-model-instances')) ?? '{}').studio ?? null).not.toBeNull();
  for (const angle of ['front', 'side', 'rear', 'cinematic']) {
    await chooseGarageAngle(page, angle);
    await expect(page.locator('#garage-preview')).toHaveAttribute('data-car-in-frame', 'true');
    await attach(page, `roadster-studio-${angle}`);
  }
});

for (const [label, search] of [['plain', ''], ['legacy', '?3d=1&look=3d&model=roadster']]) {
  test(`Low loads only the Roadster low LOD on the ${label} URL`, async ({ page, gameplayURL }) => {
    const { requests, errors } = await prepare(page, gameplayURL + search, 'low');
    await page.locator('#garage-button').click();
    await expect(world(page)).toHaveAttribute('data-garage-model', 'model', { timeout: ciTimeout(15000) });
    expect(requests.map(u => new URL(u).pathname)).toEqual(['/models/cars/roadster2/roadster2-low.glb']); // settled: model state polled above
    await expect.poll(() => page.evaluate(() => ['body', 'wheel_fl_spin', 'wing_blade', 'thruster_04'].every(n => window.gameScene.player.getObjectByName(n)))).toBe(true);
    await attach(page, `roadster-low-lod-${label}`);
    expect(errors).toEqual([]);
  });
}

test('missing roadster GLB falls back to the procedural Roadster without a page error', async ({ page, gameplayURL }) => {
  await page.route(GLB, route => route.fulfill({ status: 404, body: '' }));
  const { errors } = await prepare(page, gameplayURL);
  await page.locator('#garage-button').click();
  await expect(world(page)).toHaveAttribute('data-garage-model', 'fallback:missing', { timeout: ciTimeout(15000) });
  await expect.poll(() => page.evaluate(() => window.gameScene.player.getObjectByName('wheel_fl') ?? null)).toBeNull();
  expect(errors).toEqual([]);
});

test.describe('phone portrait', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  test('Roadster GLB in Garage Home and Studio on a phone', async ({ page, gameplayURL }) => {
    await prepare(page, gameplayURL);
    await page.locator('#garage-button').click();
    await expect(world(page)).toHaveAttribute('data-garage-model', 'model', { timeout: ciTimeout(20000) });
    await attach(page, 'roadster-phone-home');
    await page.locator('#garage-studio-open').click();
    await expect(world(page)).toHaveAttribute('data-garage-model-instances', /"studio":"/);
    await expect(page.locator('#garage-preview')).toHaveAttribute('data-car-in-frame', 'true');
    await attach(page, 'roadster-phone-studio');
    // A viewport change within the same portrait layout must invalidate the last
    // car-bounds receipt, even if nothing about the model or the camera controls changes.
    const preview = page.locator('#garage-preview');
    const previous = await preview.getAttribute('data-car-bounds');
    expect(previous).not.toBeNull();
    await page.setViewportSize({ width: 360, height: 844 });
    await expect(preview).toHaveAttribute('data-car-in-frame', 'true');
    await expect.poll(async () => {
      const current = await preview.getAttribute('data-car-bounds');
      return current !== null && current !== previous;
    }).toBe(true);
    await expect(preview).toHaveAttribute('data-car-in-frame', 'true');

  });
});
