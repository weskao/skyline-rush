import { test } from './helpers/gameplay-browser.js';
import { expect, waitForRaceRunning } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';
import { clickLobbyOption } from './helpers/home-lobby.js';

test.use({ unlockedAccess: true });
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('skyline-rush-skip-race-prelude-v1', '1'));
});

for (const [track, viewport, touch] of [
  ['skyfall-archipelago', {width: 1280, height: 720}, false],
  ['skyfall-archipelago', {width: 390, height: 844}, true],
  ['coast', {width: 1280, height: 720}, false],
]) test.describe(track + (touch ? ' portrait' : ' desktop'), () => {
  test.use({ viewport, hasTouch: touch });
  test('returning from first person is behind the car on the very first submitted frame', async ({gameplayPage: page})=>{
    test.setTimeout(ciTimeout(100000));
    if(track!=='coast')await clickLobbyOption(page, `[data-upcoming-track="${track}"]`);
    await page.locator('#start-button').click();
    await waitForRaceRunning(page);
    const button=page.locator('#camera-button');
    await expect(button).toBeVisible();
    await expect(button).toHaveAttribute('aria-pressed', 'false');
    await page.evaluate(()=>{
      const {camera,composer,player}=window.gameScene;
      const toggle=document.querySelector('#camera-button');
      const render=composer.render.bind(composer);
      let previous=toggle.getAttribute('aria-pressed');
      window.cameraTransitions=[];
      composer.render=(...args)=>{
        const mode=toggle.getAttribute('aria-pressed');
        if(mode!==previous){
          const relative=player.worldToLocal(camera.position.clone());
          window.cameraTransitions.push({mode,x:relative.x,y:relative.y,z:relative.z,fov:camera.fov});
          previous=mode;
        }
        return render(...args);
      };
    });
    const change=()=>touch?button.tap():page.keyboard.press('c');
    await change();
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(()=>page.evaluate(()=>window.cameraTransitions.length)).toBe(1);
    await change();
    await expect(button).toHaveAttribute('aria-pressed', 'false');
    await expect.poll(()=>page.evaluate(()=>window.cameraTransitions.length)).toBe(2);
    const [first,chase]=await page.evaluate(()=>window.cameraTransitions);
    expect(first.mode).toBe('true');
    expect(first.z).toBeLessThan(-1);
    expect(chase.mode).toBe('false');
    expect(chase.z).toBeGreaterThan(4);
    expect(chase.y).toBeLessThan(6);
    expect(Math.abs(chase.x)).toBeLessThan(4);
    expect(Number.isFinite(chase.fov)).toBe(true);
  });
});
