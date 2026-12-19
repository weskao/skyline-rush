import { expect } from '@playwright/test';
import { captureHooks, dressedAs, test } from './helpers/gameplay-browser.js';
import { clickLobbyOption } from './helpers/home-lobby.js';
import { ciTimeout } from './helpers/ci.js';
import { seedAllCars } from './helpers/gt-progress.js';
import { waitForHome, waitForWorldFrame } from './helpers/test.js';
import { writeFile } from 'node:fs/promises';

// NIGHT_CAR_SHOTS=<dir>: a front three-quarter frame of the live car at night, drawn by the race composer.
const SHOT_VIEWPORTS = [['desktop', 1280, 800], ['portrait', 390, 844], ['landscape', 844, 390]];
const frontShot = async (page, path, detail = false) => writeFile(path, Buffer.from(await page.evaluate(detail => {
  const { camera, composer, player, renderer } = window.gameScene;
  const position = camera.position.clone(), rotation = camera.quaternion.clone(), fov = camera.fov, near = camera.near;
  try {
    // The dressed GLB's own frame: nose towards -z (its measured shell), whatever the player group's yaw.
    const actor = player.children.find(o => o.userData.garageModel);
    actor.updateMatrixWorld(true);
    camera.position.copy(actor.localToWorld(position.clone().set(0, 1.15, -6)));
    camera.lookAt(actor.localToWorld(position.clone().set(0, .62, -1.6)));
    if (detail) {
      // Long lens, matched to the two R2 macros. Use the live materials, exposure and post stack.
      const target = position.clone().set(-.791, .693, -2.35);
      camera.position.copy(actor.localToWorld(target.clone().add(position.clone().set(0, 0, -30))));
      camera.lookAt(actor.localToWorld(target));
      camera.near = 29;
      camera.fov = .43;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld(true);
    composer.render(0);
    return renderer.domElement.toDataURL('image/png').split(',')[1];
  } finally {
    camera.position.copy(position);
    camera.quaternion.copy(rotation);
    camera.near = near;
    camera.fov = fov;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
  }
}, detail), 'base64'));

for (const { car, model = car, frontName = 'front running lens', rear = ['rear running lens', 'solar_paint'], dayTail = false, quality, viewport } of [
  { car: 'riftfin-t2', quality: 'low', viewport: { width: 844, height: 390 } },
  { car: 'solar-vortex-gt', quality: 'low', viewport: { width: 1058, height: 652 } },
  // Stratosway R2: corner headlamps fitted above its authored blade (reference photo 05).
  // Its authored tail lamp stays lit by day, dimmer than at night.
  ...['low', 'high'].map(quality => ({
    car: 'roadster', model: 'roadster2', frontName: 'r2_led_lamp', rear: ['roadster_light'], dayTail: true,
    quality, viewport: quality === 'low' ? { width: 390, height: 844 } : { width: 1280, height: 800 },
  })),
]) {
  test(`${car}: Coast custom race starts with front and rear lights on, then restores daylight (${quality})`, async ({ page, gameplayURL }) => {
    test.setTimeout(ciTimeout(100_000));
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (/THREE\.WebGLProgram|WebGL: INVALID/i.test(message.text())) errors.push(message.text());
    });
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await captureHooks(page);
    await seedAllCars(page);
    await page.addInitScript(({ car, quality }) => {
      localStorage.setItem('skyline-rush-car', JSON.stringify(car));
      localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality, enabled: true }));
      localStorage.setItem('skyline-rush-music', 'off');
      localStorage.setItem('skyline-rush-skip-race-prelude-v1', '1');
    }, { car, quality });

    const levels = () => page.evaluate(({ rear, frontName }) => {
      const actor = window.gameScene.player.children.find(o => o.userData.garageModel);
      let front = 0, lit = 0;
      actor?.traverseVisible(o => {
        if (!o.isMesh) return;
        for (const m of [o.material].flat()) {
          if (m.name === frontName) front = Math.max(front, m.emissiveIntensity);
          if (rear.includes(m.name)) lit = Math.max(lit, m.emissiveIntensity);
        }
      });
      return { front, rear: lit };
    }, { rear, frontName });
    let nightRear = 0;
    for (const day of [false, true]) {
      await page.goto(gameplayURL, { waitUntil: 'domcontentloaded' });
      await waitForHome(page);
      if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();

      await clickLobbyOption(page, 'button[data-race-mode="custom"]');
      await page.locator('#race-mode-rules > summary').click();
      const picker = page.locator('#race-visual-preset + .custom-select');
      await picker.getByRole('combobox').click();
      await picker.getByRole('option', { name: day ? 'Daylight' : 'Night', exact: true }).click();
      await page.locator('#start-button').click();
      await expect(page.locator('body')).toHaveAttribute('data-phase', /^(countdown|racing)$/, { timeout: ciTimeout(45_000) });
      await waitForWorldFrame(page);
      await expect.poll(() => dressedAs(page), { timeout: ciTimeout(20_000) }).toBe(model);
      expect(await page.evaluate(() => window.gameplay.race.trackId)).toBe('coast');
      if (day) {
        expect(await page.evaluate(() => window.gameplay.race.session.presentation.visualPreset)).toBe('day');
        if (dayTail) await expect.poll(async () => { const { front, rear } = await levels(); return { front, dimmer: rear < nightRear }; }).toEqual({ front: 0, dimmer: true });
        else await expect.poll(levels).toEqual({ front: 0, rear: 0 });
      } else {
        await expect.poll(levels).toEqual(expect.objectContaining({ front: 1.8, rear: expect.any(Number) }));
        nightRear = (await levels()).rear;
        expect(nightRear).toBeGreaterThan(.5);
      }
      const shots = process.env.NIGHT_CAR_SHOTS;
      const prefix = quality === 'high' ? 'high-' : '';
      if (shots && (!day || car === 'roadster')) {
        const pose = day ? 'closed' : 'open';
        if (!day) await page.screenshot({ path: `${shots}/${prefix}${car}-chase.png` });
        await page.locator('#pause-button').click();
        for (const [name, width, height] of SHOT_VIEWPORTS) {
          await page.setViewportSize({ width, height });
          await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
          await frontShot(page, `${shots}/${prefix}${car}-front-${name}${day ? '-day' : ''}.png`);
        }
        if (car === 'roadster') {
          await page.setViewportSize({ width: 1536, height: 1024 });
          await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
          await frontShot(page, `${shots}/${prefix}r2-${pose}.png`, true);
        }
        await page.setViewportSize(viewport);
      }
    }
    expect(errors).toEqual([]);
  });
}
