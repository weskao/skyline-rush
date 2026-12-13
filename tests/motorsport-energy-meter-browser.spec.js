import { writeFile } from 'node:fs/promises';
import { captureHooks, test } from './helpers/gameplay-browser.js';
import { ciTimeout } from './helpers/ci.js';
import { expect, settled, waitForHome } from './helpers/test.js';
import { openSettingsSection } from './helpers/settings-browser.js';
import { resizeTo } from './helpers/viewport.js';

for (const [device, viewport, hasTouch, locale] of [
  ['desktop', { width: 1440, height: 900 }, false, 'en-US'],
  ['pocket', { width: 320, height: 568 }, true, 'zh-TW'],
  ['short landscape', { width: 658, height: 320 }, true, 'en-US'],
  ['tablet', { width: 820, height: 1180 }, true, 'zh-TW'],
  ['foldable', { width: 844, height: 390 }, true, 'en-US'],
]) test.describe(device, () => {
  test.describe.configure({ timeout: ciTimeout(100000) });
  test.use({ viewport, hasTouch, isMobile: hasTouch, locale, reducedMotion: 'reduce' });
  test('energy meters show earned reserve, real BOOST and NITRO without shifting the instruments', async ({ gameplayPage: page }, info) => {
    await waitForHome(page);
    if (device === 'foldable') {
      await page.evaluate(() => {
        Object.defineProperty(window, 'viewport', { configurable: true, value: { segments: [
          { left: 0, top: 0, width: 410, height: 390 }, { left: 434, top: 0, width: 410, height: 390 },
        ] } });
        window.dispatchEvent(new Event('resize'));
      });
      await expect(page.locator('body')).toHaveAttribute('data-fold-axis', 'vertical');
    }
    await page.locator('#start-button').click();
    const body = page.locator('body'), fuel = page.locator('#fuel-meter'), nitro = page.locator('#nitro-meter');
    const dial = page.locator('#live-speedometer'), boostLabel = page.locator('#boost-status');
    const rim = dial.locator('.speed-sprint-rim');
    await expect(body).toHaveAttribute('data-phase', 'racing', { timeout: ciTimeout(25000) });
    await page.evaluate(async () => {
      await document.fonts.ready;
      const { player } = window.gameplay.race;
      // Keep the seeded charge stable while the car travels between assertions.
      Object.assign(window.gameplay.race, { rings: [], pickups: [], traffic: [], rivals: [] });
      Object.assign(player, { fuel: 70, speed: 70, nitro: .6, x: 0 });
      player.effects.ghost = 30;
    });
    await expect(nitro).toHaveAttribute('aria-valuenow', '0.6');
    await expect(nitro).toHaveAttribute('data-nitro-state', 'charging');
    const geometry = async () => Promise.all([dial, fuel, nitro].map(node => node.boundingBox()));
    const fuelFill = fuel.locator('#fuel-fill'), nitroFills = nitro.locator('.nitro-segment > i');
    const sweep = node => node.evaluate(el => getComputedStyle(el, '::after').animationName);
    const expectSweeps = name => expect.poll(async () => Promise.all([sweep(fuelFill), sweep(nitroFills.first())])).toEqual([name, name]);
    await expectSweeps('none');
    for (const fill of await nitroFills.all()) await expect(fill).toHaveCSS('background-image', /rgb\(255, 209, 102\)/);
    const idle = await geometry();
    for (const box of idle) {
      expect(box.width).toBeGreaterThan(0);
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(viewport.width + 1);
      expect(box.y + box.height).toBeLessThanOrEqual(viewport.height + 1);
      if (device === 'foldable') expect(box.x + box.width <= 410 || box.x >= 434).toBe(true);
    }
    const capture = async id => {
      if (!process.env.MOTORSPORT_VISUAL) return;
      await page.screenshot({ path: info.outputPath(`${device}-${id}.png`), scale: 'css' });
      if (id === 'boost') await writeFile(info.outputPath('meters.json'), JSON.stringify({
        fuel: await fuel.boundingBox(), nitro: await nitro.boundingBox(),
        boostButton: hasTouch ? await page.locator('#touch-controls [data-control="boost"]').boundingBox() : null,
        nitroButton: hasTouch ? await page.locator('#touch-controls [data-control="nitro"]').boundingBox() : null,
      }));
    };
    const reset = page.locator('#vehicle-reset-button');
    await expect(reset).toHaveAccessibleName(/.+/);
    await expect(reset.locator('.motorsport-art-icon')).toBeVisible();
    await expect(reset).not.toContainText(/Reset|重置/);
    await capture('charging');
    await page.keyboard.down('Shift');
    await expect(body).toHaveClass(/\bboost-draining\b/);
    await expect(boostLabel).toHaveAttribute('data-state', 'active');
    await expect(fuel).toHaveAttribute('aria-valuetext', /BOOST/);
    // Core = the BOOST button's ready rim (--boost mixed with 15% white), over the full-strength token.
    await expect(fuelFill).toHaveCSS('background-image', /color\(srgb 1 0\.573[\d]* 0\.36[\d]*\) 55%, rgb\(255, 127, 63\)\)/);
    await expect(rim).toHaveCSS('opacity', '0.72');
    await expect(nitro).toHaveAttribute('data-nitro-state', 'charging');
    await capture('boost');
    await page.keyboard.up('Shift');
    await page.evaluate(() => { window.gameplay.race.player.nitro = 2; });
    await expect(nitro).toHaveAttribute('data-nitro-state', 'ready');
    await expect(nitro).toHaveCSS('animation-name', 'none');
    await page.keyboard.down('e');
    await expect(nitro).toHaveAttribute('data-nitro-state', 'active');
    await expect(nitro).toHaveAttribute('aria-valuenow', '1');
    await expect(boostLabel).not.toHaveAttribute('data-state', 'active');
    await expect(body).not.toHaveClass(/\bboost-draining\b/);
    expect(await geometry()).toEqual(idle);
    await capture('nitro');
    await page.keyboard.up('e');
    if (device === 'desktop') {
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      const flow = () => fuelFill.evaluate(el => getComputedStyle(el, '::before').animationName);
      await page.keyboard.down('Shift');
      await expect.poll(flow).toBe('energy-meter-flow');
      await page.keyboard.up('Shift');
      await expect.poll(flow).toBe('none');
      const observeRefill = async () => {
        // Ground regen can return the live tank to 100%. Make both test changes actual refills.
        await page.evaluate(() => Object.assign(window.gameplay.race.player, { fuel: 20, nitro: .9 }));
        await expect.poll(async () => Number(await fuel.getAttribute('aria-valuenow'))).toBeLessThan(36);
        await expect(nitro).toHaveAttribute('aria-valuenow', '0.9');
        return page.evaluate(timeout => new Promise(resolve => {
          const fuel = document.querySelector('#fuel-meter');
          const nitro = document.querySelector('#nitro-meter');
          const fills = [document.querySelector('#fuel-fill'), nitro.querySelectorAll('.nitro-segment > i')[1]];
          const result = { fuel: null, nitro: null };
          const finish = () => { observer.disconnect(); clearTimeout(timer); resolve(result); };
          const observer = new MutationObserver(() => {
            // Read the computed animation on an actual refill frame, not after its short latch expires.
            if (result.fuel === null && Number(fuel.getAttribute('aria-valuenow')) > 50 &&
                fuel.matches('[data-refilling]:not([data-refilling="false"])'))
              result.fuel = getComputedStyle(fills[0], '::after').animationName;
            if (result.nitro === null && nitro.matches('[aria-valuenow="1.8"][data-refilling="true"]'))
              result.nitro = getComputedStyle(fills[1], '::after').animationName;
            if (result.fuel !== null && result.nitro !== null) finish();
          });
          const timer = setTimeout(finish, timeout);
          for (const meter of [fuel,nitro]) observer.observe(meter, { attributes:true,
            attributeFilter:['aria-valuenow','data-refilling'] });
          Object.assign(window.gameplay.race.player, { fuel: 60, nitro: 1.8 });
        }), ciTimeout(4500));
      };
      expect(await observeRefill()).toEqual({ fuel: 'energy-meter-sheen', nitro: 'energy-meter-sheen' });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      expect(await observeRefill()).toEqual({ fuel: 'none', nitro: 'none' });
      await expectSweeps('none');
      await page.evaluate(() => { window.gameplay.race.player.nitro = 1; });
    }
    await page.locator('#pause-button').click();
    await settled(page.locator('#race-overlay'));
    await openSettingsSection(page, 'display');
    await page.locator('input[data-vfx="enabled"]').click();
    await page.locator('#confirm-accept').click();
    await expect(body).toHaveAttribute('data-vfx-enabled', 'false');
    await page.locator('#settings-close').click();
    await page.locator('#resume-button').click();
    await expect(body).toHaveAttribute('data-phase', 'racing');
    await expect(nitro).toHaveAttribute('aria-valuenow', '1');
    const paintedEnergy = [fuel, fuelFill, nitro, nitroFills.first()];
    await capture('effects-off');
    for (const meter of paintedEnergy) {
      await expect(meter).toBeVisible();
      await expect(meter).toHaveCSS('opacity', '1', { timeout: ciTimeout(3000) });
      await expect(meter).toHaveCSS('animation-name', 'none');
    }
    await page.emulateMedia({ forcedColors: 'active' });
    await expect(nitro).toBeVisible();
    await expect(fuel).toBeVisible();
    await expect(rim).toHaveCSS('display', 'none');
    for (const meter of paintedEnergy) await expect(meter).toHaveCSS('opacity', '1');
    if (device === 'pocket') {
      await page.emulateMedia({ forcedColors: 'none' });
      await resizeTo(page, 390, 844, { top: 47, bottom: 34, left: 0, right: 0 });
      await expect(fuel).toBeVisible();
      await expect(nitro).toBeVisible();
      const hitTargets = await page.locator('#touch-controls button[data-control]:visible').evaluateAll(nodes => nodes.every(node => {
        const b = node.getBoundingClientRect();
        return Math.min(b.width, b.height) >= 44 && node.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2));
      }));
      expect(hitTargets).toBe(true);
    }
  });
});

test.describe('drift preview', () => {
  test.use({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, reducedMotion: 'no-preference', deviceScaleFactor: 1 });
  test('a pending tier paints both rails without granting usable energy', async ({ page, gameplayURL }, info) => {
    test.setTimeout(ciTimeout(100000));
    // Hold the HUD sample steady while WebGL renders and Chrome takes the screenshot.
    await captureHooks(page, [['hud.update(now, input);', `
      const player = race.player;
      if (window.sample) race.player = { ...player, ...window.sample };
      hud.update(now, input);
      race.player = player;
    `]]);
    await page.goto(gameplayURL);
    await page.locator('#start-button').waitFor({ state: 'attached' });
    if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
    await waitForHome(page);
    await page.locator('#start-button').click();
    await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing', { timeout: ciTimeout(25000) });
    await page.evaluate(() => { window.sample = { fuel: 50, nitro: .5, drift: { time: .4, nitro: 0 } }; });
    const fuel = page.locator('#fuel-meter'), nitro = page.locator('#nitro-meter');
    const first = nitro.locator('.nitro-segment').first();
    await expect(first).toHaveCSS('--drift-target', '60%');
    await expect(fuel).toHaveCSS('--drift-target', '52%');
    await expect(nitro).toHaveAttribute('aria-valuenow', '0.5');
    await expect(fuel).toHaveAttribute('aria-valuenow', '50');
    await expect(first).toHaveCSS('background-image', /repeating-linear-gradient/);
    if (process.env.MOTORSPORT_VISUAL) await page.screenshot({ path: info.outputPath('pending.png') });
    await page.evaluate(() => { window.sample = { fuel: 52, nitro: .6, drift: null }; });
    await expect(first).toHaveCSS('--drift-target', '');
    await expect(first.locator('i')).toHaveCSS('transform', 'matrix(0.6, 0, 0, 1, 0, 0)');
    await expect(fuel.locator('i')).toHaveCSS('transform', 'matrix(0.52, 0, 0, 1, 0, 0)');
  });
});
