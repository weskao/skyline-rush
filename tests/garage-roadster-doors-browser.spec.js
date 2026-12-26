import { test, captureHooks, widenModelDeadline } from './helpers/gameplay-browser.js';
import { expect } from '@playwright/test';
import { ciTimeout } from './helpers/ci.js';
import { chooseGarageAngle } from './helpers/garage-angle.js';
import { openGarageSection, openViewOptions, useGarageRoadView } from './helpers/garage-browser.js';
import { test as productionTest, gotoHome } from './helpers/test.js';
import { seedAllCars } from './helpers/gt-progress.js';
import { RACE_TRACKS } from '../src/race-tracks.ts';

test('Roadster Studio shows two real openings, then restores a closed vehicle before flight', async ({page,gameplayURL})=>{
  test.setTimeout(ciTimeout(90000));
  await captureHooks(page);
  await widenModelDeadline(page);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.addInitScript(()=>{
    for (const [key,value] of [['guide-seen','1'],['tutorial-completed','1'],['music','off'],['sound','off'],['whats-new-seen-v1','999.0.0']])
      localStorage.setItem('skyline-rush-'+key,value);
  });
  await page.goto(gameplayURL);
  await expect(page.locator('#world')).toHaveAttribute('data-garage-model','model',{timeout:ciTimeout(20000)});
  await page.locator('#garage-button').click();
  const doors=page.locator('#garage-doors');
  await expect(doors).toBeVisible();
  const pose = () => page.evaluate(async () => {
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const { scene, camera } = window.gameScene.composer.passes[0];
    return { scene: scene.uuid, backdrop: scene.background?.uuid ?? scene.background?.getHexString?.(),
      camera: [...camera.position.toArray(), ...camera.quaternion.toArray(), camera.fov, ...camera.projectionMatrix.elements].map(n => Number(n.toFixed(3))) };
  });
  const inHome=()=>page.evaluate(()=>!!window.gameScene.composer.passes[0].scene.getObjectByName('Roadster right dihedral door'));
  const showroom = page.locator('#garage-showroom-switch');
  for (const view of ['road', 'showroom']) {
    if (view === 'road') await useGarageRoadView(page);
    else await showroom.click();
    await expect(showroom).toHaveAttribute('aria-pressed', String(view === 'showroom'));
    await expect(page.locator('#world')).toHaveAttribute('data-garage-model','model');
    const before = await pose();
    await doors.click();
    await expect(doors).toHaveAttribute('aria-checked','true');
    await expect.poll(inHome).toBe(true);
    expect(await pose(), `${view}: opening must not change the scene, backdrop or camera`).toEqual(before);
    await doors.click();
    await expect(doors).toHaveAttribute('aria-checked','false');
    await expect.poll(inHome).toBe(false);
    expect(await pose(), `${view}: closing must not change the scene, backdrop or camera`).toEqual(before);
  }
  await page.locator('#garage-studio-open').click();
  await chooseGarageAngle(page, 'side');
  await expect(doors).toHaveAttribute('aria-checked','false');
  const side = await pose();
  await doors.click();
  await expect(doors).toHaveAttribute('aria-checked','true');
  await expect(page.locator('#garage-angle-name')).toHaveAttribute('data-angle', 'side');
  const show=()=>page.evaluate(()=>{
    const stage=window.gameScene.composer.passes[0].scene;
    return ['Roadster left dihedral door','Roadster right dihedral door','Roadster exposed door openings'].every(n=>!!stage.getObjectByName(n));
  });
  await expect.poll(show).toBe(true);
  expect(await pose(), 'Inspect keeps the selected side angle and crop during door motion').toEqual(side);
  await page.locator('#garage-pose-flight').click();
  await expect(doors).toBeDisabled();
  await expect(doors).toHaveAttribute('aria-checked','false');
  await expect.poll(show).toBe(false);
});

test('Both cars use shared door icons; GT swings its front-hinged doors out without climbing', async ({page,gameplayURL})=>{
  test.setTimeout(ciTimeout(90000));
  await captureHooks(page);
  await widenModelDeadline(page);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.addInitScript(()=>{
    for (const [key,value] of [['guide-seen','1'],['tutorial-completed','1'],['music','off'],['sound','off'],['whats-new-seen-v1','999.0.0']])
      localStorage.setItem('skyline-rush-'+key,value);
  });
  await page.goto(gameplayURL);
  await page.locator('#garage-button').click();
  await page.locator('#garage-studio-open').click();
  const door=page.getByRole('switch',{name:'Doors'});
  const image=door.locator('img');
  await expect.poll(()=>image.evaluate(el=>el.complete&&el.naturalWidth>0)).toBe(true);
  const sharedClosed=await image.getAttribute('src');
  await door.click();
  const sharedOpen=await image.getAttribute('src');
  expect(sharedOpen).not.toBe(sharedClosed);
  await page.locator('#garage-screen [data-car="crimson-gt"]').click();
  await chooseGarageAngle(page, 'top');
  await expect(image).toHaveAttribute('src',sharedClosed);
  await expect(door).toHaveAttribute('title', 'Open doors');
  await expect(door.locator('.garage-switch-track')).toBeVisible();
  await door.click();
  await expect(page.locator('#garage-angle-name')).toHaveAttribute('data-angle', 'top');
  await expect(door).toHaveAttribute('title', 'Close doors');
  await expect(image).toHaveAttribute('src',sharedOpen);
  const gtDoorsOpen = () => page.evaluate(() => {
    const stage = window.gameScene.composer.passes[0].scene;
    return ['left', 'right'].every(side => {
      const hinge = stage.getObjectByName('Vantaire GT ' + side + ' door hinge');
      return !!hinge && Math.abs(hinge.rotation.y) > .8 && Math.abs(hinge.rotation.x) < .05;
    });
  });
  await expect.poll(gtDoorsOpen, { timeout: ciTimeout(22000) }).toBe(true);
  await page.locator('#garage-studio-back').click();
  await expect(door).toHaveAttribute('aria-checked', 'true');
  await expect.poll(gtDoorsOpen).toBe(true);
  await door.click();
  await expect(door).toHaveAttribute('aria-checked', 'false');
  await expect.poll(gtDoorsOpen).toBe(false);
  await page.locator('#garage-screen [data-car="roadster"]').click();
  await expect(door).toHaveAttribute('aria-checked','false');
  await expect(image).toHaveAttribute('src',sharedClosed);
});

// Give each group enough Career stars for its unlock target; Vantaire is still preview-only at 12 stars.
const CAPTURE_CARS = [{name: 'Studio', cars: [['roadster', 'roadster2'], ['crimson-gt', 'crimson-gt'], ['riftfin-t2', 'riftfin-t2']], stars: { coast: 3, neon: 3, canyon: 3, aurora: 3 }}, {name: 'Cyan Studio', cars: [['cyan-widebody-gt', 'cyan-widebody-gt']], stars: Object.fromEntries(Object.keys(RACE_TRACKS).map(id => [id, 3]))}, {name: 'Solar Studio', cars: [['solar-vortex-gt', 'solar-vortex-gt']]}];
for (const {name, cars, stars} of CAPTURE_CARS) for (const viewport of [{width: 1440, height: 900}, {width: 390, height: 844}, {width: 844, height: 390}]) {
  productionTest(`${name} door controls and captures at ${viewport.width}×${viewport.height}`, async ({page}, info) => {
    productionTest.setTimeout(ciTimeout(90000));
    await page.setViewportSize(viewport);
    await page.emulateMedia({reducedMotion: 'reduce'});
    const mobile = viewport.width !== 1440;
    const quality = mobile ? 'low' : 'high';
    await page.addInitScript(tier => localStorage.setItem('skyline-rush-vfx', JSON.stringify({quality: tier, enabled: true})), quality);
    if (!stars) await seedAllCars(page); // a points car needs the inventory, not stars
    else await page.addInitScript(owned => localStorage.setItem('skyline-rush-stars', JSON.stringify(owned)), stars);
    const loaded = new Set();
    page.on('response', response => {
      const match = new URL(response.url()).pathname.match(/\/models\/cars\/[^/]+\/([^/]+)\.glb$/);
      if (match && response.ok()) loaded.add(match[1]);
    });
    await gotoHome(page);
    await page.locator('#garage-button').click();
    const doors = page.locator('#garage-doors');
    await expect(doors).toBeVisible();
    await page.locator('#garage-studio-open').click();
    const preview = page.locator('#garage-preview');
    const world = page.locator('#world');
    const studioInstance = async () => JSON.parse(await world.getAttribute('data-garage-model-instances') ?? '{}').studio;
    const capture = async (id, pose) => {
      await expect(preview).toHaveAttribute('data-car-in-frame', 'true');
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      return page.screenshot({path: info.outputPath(`${id}-${pose}.png`)});
    };
    let previousInstance;
    for (const [id, model] of cars) {
      if (id !== 'roadster') await page.locator(`#garage-screen [data-car="${id}"]`).click();
      const asset = model + (quality === 'low' ? '-low' : '');
      await expect.poll(async () => {
        const instance = await studioInstance();
        return loaded.has(asset) && !!instance && instance !== previousInstance;
      }, {timeout: ciTimeout(25000)}).toBe(true);
      previousInstance = await studioInstance();
      if (id === 'riftfin-t2') {
        await openGarageSection(page, 'paints');
        await page.locator('[data-paint="matte-gray"]').click();
      }
      await chooseGarageAngle(page, 'side');
      const options = page.locator('#garage-view-options-toggle');
      const compact = await options.isVisible();
      if (compact) await expect(options).toHaveAttribute('aria-expanded', 'false');
      await expect(doors).toBeVisible();
      await expect(doors).toHaveAttribute('aria-checked', 'false');
      const closed = await capture(id, 'closed');
      await doors.click();
      await expect(doors).toHaveAttribute('aria-checked', 'true');
      const open = await capture(id, 'open');
      expect(open.equals(closed)).toBe(false);
      await doors.click();
      await expect(doors).toHaveAttribute('aria-checked', 'false');
      if (compact) {
        await openViewOptions(page);
        // Solar's wing is fixed; its roof switch takes that slot.
        await expect(page.locator(id === 'solar-vortex-gt' ? '#garage-roof' : '#garage-wing')).toBeVisible();
        await options.click();
      }
      if (id === 'riftfin-t2') {
        await page.locator('[data-paint="pearl"]').click();
        const pearl = await capture(id, 'pearl-closed');
        expect(pearl.equals(closed)).toBe(false);
        await doors.click();
        await expect(doors).toHaveAttribute('aria-checked', 'true');
        await capture(id, 'pearl-open');
        await chooseGarageAngle(page, 'top');
        await capture(id, 'pearl-open-top');
        await doors.click();
        await expect(doors).toHaveAttribute('aria-checked', 'false');
      }
    }
  });
}
