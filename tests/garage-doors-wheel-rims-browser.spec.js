import { expect } from '@playwright/test';
import { test, captureHooks, widenModelDeadline } from './helpers/gameplay-browser.js';
import { ciTimeout } from './helpers/ci.js';
import { openGarage } from './helpers/test.js';
import { openViewOptions } from './helpers/garage-browser.js';
import { RACE_TRACKS } from '../src/race-tracks.ts';
import { createWave3LocalDemo } from '../src/wave3-local-demo.ts';
import { encodeWave3DemoCheckpoint } from '../src/wave3-demo-storage.ts';

test.use({ gameplayViteConfig: { define: { __SOLAR_VORTEX_GT_ENABLED__: 'true' } } });

const KEY = 'skyline-rush-wave3-demo:v1:guest';
const candidates = [
  { id: 'solar-vortex-gt', model: 'solar-vortex-gt', rim: 'rim-slot-8', doors: ['Solar Vortex GT left door hinge','Solar Vortex GT right door hinge'] },
  { id: 'roadster', model: 'roadster2', rim: 'rim-arc-3', doors: ['Roadster left dihedral door','Roadster right dihedral door'] },
  { id: 'crimson-gt', model: 'crimson-gt', rim: 'rim-fork-6', doors: ['Vantaire GT left door hinge','Vantaire GT right door hinge'] },
  { id: 'riftfin-t2', model: 'riftfin-t2', rim: 'rim-bridge-5', doors: ['Riftfin T2 left door hinge','Riftfin T2 right door hinge'] },
  { id: 'cyan-widebody-gt', model: 'cyan-widebody-gt', rim: 'rim-lattice', doors: ['Cyan GT left door hinge','Cyan GT right door hinge'] },
];

async function mountState(page, car) {
  return page.evaluate(({ model, doors }) => {
    const stage = window.gameScene?.composer?.passes[0]?.scene;
    if (!stage) return null;
    let rig;
    stage.traverse(node => { if (node.userData.garageModel === model) rig = node; });
    if (!rig) return null;
    const rims = [], tyres = [];
    rig.traverse(node => {
      if (node.name === 'custom_wheel_rim' && node.visible) rims.push(node.geometry.uuid);
      if (node.isMesh && (node.material?.name === 'riftfin_tyre' || /^(?:wheel_)?[fr][lr]_tire$/.test(node.name)))
        tyres.push([node.name, node.geometry.uuid, node.visible, node.material.normalMap?.uuid]);
    });
    const open = doors.map(name => stage.getObjectByName(name))
      .map(hinge => !!hinge && hinge.quaternion.angleTo(hinge.quaternion.clone().identity()) > .25);
    return { rims: rims.sort(), tyres: tyres.sort(), open, roof: rig.getObjectByName('solar_roof')?.position.y };
  }, car);
}

test('all Garage cars can change rims with both doors open, then close and restore Factory preview', async ({ page, gameplayURL }) => {
  test.setTimeout(ciTimeout(135_000));
  await captureHooks(page);
  await widenModelDeadline(page, true);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const demo = createWave3LocalDemo(), checkpoint = demo.getCheckpoint();
  demo.restoreCheckpoint({ ...checkpoint, snapshot: { ...checkpoint.snapshot, demoInventory: ['solar-vortex-gt', ...candidates.map(car => car.rim)] } });
  const raw = encodeWave3DemoCheckpoint(demo.getCheckpoint(), Date.now());
  const stars = Object.fromEntries(Object.keys(RACE_TRACKS).map(id => [id,3]));
  await page.addInitScript(({ raw, stars, key }) => {
    for (const [name,value] of Object.entries({ music:'off', sound:'off', stars:JSON.stringify(stars),
      vfx:JSON.stringify({quality:'low',enabled:true,comfortable:true}) })) localStorage.setItem('skyline-rush-'+name,value);
    if (!localStorage.getItem(key)) localStorage.setItem(key,raw);
  }, { raw, stars, key: KEY });
  await page.goto(gameplayURL);
  await openGarage(page);
  await page.locator('#garage-studio-open').click();
  const door = page.locator('#garage-doors');
  const panel = page.locator('[data-rim-panel="garage"]');
  const style = id => panel.locator(`[data-rim-style="${id}"]`);
  const equipped = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)).snapshot.equippedWheelRims, KEY);
  const choices = {};
  for (const car of candidates) await test.step(car.id, async () => {
    const card = page.locator(`#garage-screen [data-car="${car.id}"]`);
    await card.click();
    await expect(card).toHaveAttribute('aria-pressed','true');
    await expect(door).toHaveAttribute('aria-checked','false');
    await expect.poll(() => mountState(page,car),{timeout:ciTimeout(25_000)})
      .toMatchObject({ rims: [], open: [false,false] });
    const before = await mountState(page,car);
    expect(before.tyres).toHaveLength(4);
    expect(before.tyres.every(([, , visible]) => visible)).toBe(true);
    const roof = page.locator('#garage-roof');
    if (car.id === 'solar-vortex-gt') {
      expect(before.tyres.every(([, , , tread]) => !!tread)).toBe(true);
      // The roof switch lives in Inspect's View options disclosure (dc98ff7e).
      await openViewOptions(page);
      await roof.click();
      await expect(roof).toHaveAttribute('aria-checked', 'true');
      await expect.poll(async () => (await mountState(page, car))?.roof).toBeLessThan(.9);
      await page.screenshot({ path: test.info().outputPath('solar-top-down.png') });
    } else await expect(roof).toHaveCount(0);
    await door.click();
    await expect(door).toHaveAttribute('aria-checked','true');
    await expect.poll(() => mountState(page,car)).toMatchObject({open:[true,true]});
    await style(car.rim).click();
    await expect(page.locator('#world')).toHaveAttribute('data-wheel-rim-studio',car.rim);
    const installed = await mountState(page,car);
    expect(installed.open).toEqual([true,true]);
    if (car.id === 'solar-vortex-gt') await page.screenshot({ path: test.info().outputPath('solar-doors.png') });
    if (car.id === 'solar-vortex-gt') {
      // A rim press outside the pose and camera rows folds View options again.
      await openViewOptions(page);
      await roof.click();
      await expect.poll(async () => (await mountState(page, car))?.roof).toBeGreaterThan(1.2);
    }
    expect(installed.rims).toHaveLength(4);
    expect(new Set(installed.rims).size).toBe(1);
    expect(installed.tyres).toEqual(before.tyres);
    await panel.locator(`[data-rim-apply="${car.rim}"]`).click();
    await expect(style(car.rim)).toContainText('Applied');
    choices[car.id]=car.rim;
    expect(await equipped()).toEqual(choices);
    await door.click();
    await expect(door).toHaveAttribute('aria-checked','false');
    await expect.poll(() => mountState(page,car)).toEqual({...installed,roof:before.roof,open:[false,false]});
    await style('factory').click();
    await expect(page.locator('#world')).toHaveAttribute('data-wheel-rim-studio','factory');
    await expect.poll(() => mountState(page,car)).toEqual(before);
    // Ending an unsaved preview must restore the saved four-rim fit without altering other cars.
    await style(car.rim).click();
    await expect(page.locator('#world')).toHaveAttribute('data-wheel-rim-studio',car.rim);
    expect(await equipped()).toEqual(choices);
  });
});
