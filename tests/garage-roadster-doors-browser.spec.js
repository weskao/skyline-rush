import { test, captureHooks, widenModelDeadline } from './helpers/gameplay-browser.js';
import { expect } from '@playwright/test';
import { ciTimeout } from './helpers/ci.js';
import { chooseGarageAngle } from './helpers/garage-angle.js';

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
  await doors.click();
  await expect(doors).toHaveAttribute('aria-checked','true');
  const inHome=()=>page.evaluate(()=>!!window.gameScene.composer.passes[0].scene.getObjectByName('Roadster right dihedral door'));
  await expect.poll(inHome).toBe(true);
  await doors.click();
  await expect(doors).toHaveAttribute('aria-checked','false');
  await page.locator('#garage-studio-open').click();
  await chooseGarageAngle(page, 'side');
  await expect(doors).toHaveAttribute('aria-checked','false');
  await doors.click();
  await expect(doors).toHaveAttribute('aria-checked','true');
  await expect(page.locator('#garage-angle-name')).toHaveAttribute('data-angle', 'side');
  const show=()=>page.evaluate(()=>{
    const stage=window.gameScene.composer.passes[0].scene;
    return ['Roadster left dihedral door','Roadster right dihedral door','Roadster exposed door openings'].every(n=>!!stage.getObjectByName(n));
  });
  await expect.poll(show).toBe(true);
  await page.locator('#garage-pose-action').click();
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
  await expect(door).toHaveText(/Open doors/);
  await door.click();
  await expect(page.locator('#garage-angle-name')).toHaveAttribute('data-angle', 'top');
  await expect(door).toHaveText(/Close doors/);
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
