import { test, captureHooks, widenModelDeadline } from './helpers/gameplay-browser.js';
import { expect } from '@playwright/test';
import { ciTimeout } from './helpers/ci.js';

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
  await expect(doors).not.toBeVisible();
  await page.locator('#garage-studio-open').click();
  await expect(doors).toHaveAttribute('aria-checked','false');
  await doors.click();
  await expect(doors).toHaveAttribute('aria-checked','true');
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
