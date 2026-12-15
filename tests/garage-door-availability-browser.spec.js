import { expect } from '@playwright/test';
import { test, captureHooks, widenModelDeadline } from './helpers/gameplay-browser.js';
import { ciTimeout } from './helpers/ci.js';
import { chooseGarageAngle } from './helpers/garage-angle.js';
import { openViewOptions } from './helpers/garage-browser.js';
import { openGarage } from './helpers/test.js';
import { createWave3LocalDemo } from '../src/wave3-local-demo.ts';
import { encodeWave3DemoCheckpoint } from '../src/wave3-demo-storage.ts';

const KEY = 'skyline-rush-wave3-demo:v1:guest';
const CAR = 'riftfin-t2', RIM = 'rim-slot-8';

for (const [quality, width, height, locale] of [
  ['high', 1440, 900, 'en'],
  ['low', 390, 844, 'zh-TW'],
  ['low', 844, 390, 'en'],
]) {
  const mobile = width !== 1440;
  test(`Riftfin ${mobile ? 'keeps its closed shell and equipped rims' : 'restores its closed shell and keeps equipped rims after opening the doors'} before racing at ${width}×${height}`, async ({ page, gameplayURL }) => {
    test.setTimeout(ciTimeout(110_000));
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await captureHooks(page);
    await widenModelDeadline(page, true);
    const demo = createWave3LocalDemo(), checkpoint = demo.getCheckpoint();
    demo.restoreCheckpoint({ ...checkpoint, snapshot: { ...checkpoint.snapshot,
      demoInventory: [RIM], equippedWheelRims: { [CAR]: RIM } } });
    await page.addInitScript(({ raw, key, car, language, quality }) => {
      for (const [name, value] of [['guide-seen','1'], ['tutorial-completed','1'], ['music','off'], ['sound','off'],
        ['locale',language], ['car',JSON.stringify(car)], ['riftfin-t2-trial-started-at',JSON.stringify(Date.now() - 1000)],
        ['vfx',JSON.stringify({ quality, enabled:true, comfortable:true })]])
        localStorage.setItem('skyline-rush-' + name,value);
      localStorage.setItem(key,raw);
    }, { raw: encodeWave3DemoCheckpoint(demo.getCheckpoint(),Date.now()), key:KEY, car:CAR, language:locale, quality });
    await page.goto(gameplayURL);
    await openGarage(page);
    const door = page.locator('#garage-doors');
    const status = page.locator('#garage-door-availability');
    if (mobile) await expect(door).toBeHidden();
    else await expect(door).toBeVisible();
    await expect(status).toBeEmpty();
    await page.locator('#garage-studio-open').click();
    await chooseGarageAngle(page,'side');
    const stats = () => page.evaluate(() => {
      const scene = window.gameScene.composer.passes[0].scene;
      const result = { skin:null, tyres:[], rims:[], hinges:[] };
      let body;
      scene.traverse(node => {
        if (node.userData.garageModel === 'riftfin-t2') body = node.getObjectByName('body');
        if (node.material?.name === 'riftfin_tyre') result.tyres.push([node.name,node.geometry.uuid]);
        if (node.name === 'custom_wheel_rim') result.rims.push(node.geometry.uuid);
        if (/^Riftfin T2 (left|right) door hinge$/.test(node.name)) result.hinges.push(node.quaternion.angleTo(node.quaternion.clone().identity()));
      });
      result.skin = body?.geometry ? [body.geometry.uuid,body.geometry.attributes.position.count] : null;
      return result;
    });
    await expect.poll(async () => {
      const s=await stats();return !!s.skin && s.rims.length === 4 && s.tyres.length === 4;
    },{timeout:ciTimeout(25_000)}).toBe(true);
    const closed = await stats();
    await openViewOptions(page);
    if (mobile) {
      await expect(door).toBeHidden();
      expect(closed.hinges).toEqual([]);
    } else {
      await door.click();
      await expect(door).toHaveAttribute('aria-checked','true');
      await expect.poll(async () => {
        const s=await stats();return s.hinges.length === 2 && s.hinges.every(a=>a>.6);
      }).toBe(true);
      const open=await stats();
      expect(open.skin[0]).not.toBe(closed.skin[0]);
      expect(open.tyres).toEqual(closed.tyres);
      expect(open.rims).toEqual(closed.rims);
      await openViewOptions(page);
      await door.click();
      await expect.poll(stats).toEqual(closed);
      await openViewOptions(page);
      await door.click();
      await expect.poll(async () => (await stats()).hinges.length).toBe(2);
    }
    await page.locator('#garage-close').click();
    await page.evaluate(() => {
      const { composer, player } = window.gameScene, draw = composer.render;
      composer.render = function(...args) {
        if (document.body.dataset.phase === 'racing' && !window.firstRiftfinRaceFrame) {
          const result = {bodyVertices:0, tyres:0, rims:0, hinges:0, model:null};
          player.traverse(node => {
            if (node.userData.garageModel) {
              result.model=node.userData.garageModel;
              result.bodyVertices=node.getObjectByName('body')?.geometry.attributes.position.count ?? 0;
            }
            if (node.material?.name === 'riftfin_tyre' && node.visible) result.tyres++;
            if (node.name === 'custom_wheel_rim' && node.visible) result.rims++;
            if (/^Riftfin T2 (left|right) door hinge$/.test(node.name)) result.hinges++;
          });
          window.firstRiftfinRaceFrame=result;
        }
        return draw.apply(this,args);
      };
    });
    await page.locator('#start-button').click();
    await expect.poll(() => page.evaluate(() => window.firstRiftfinRaceFrame), {timeout:ciTimeout(30_000)}).toEqual({
      bodyVertices:closed.skin[1], tyres:4, rims:4, hinges:0, model:CAR,
    });
  });
}
