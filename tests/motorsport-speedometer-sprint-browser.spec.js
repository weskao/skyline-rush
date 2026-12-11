import { test } from './helpers/gameplay-browser.js';
import { ciTimeout } from './helpers/ci.js';
import { expect, waitForHome } from './helpers/test.js';
import { expectStableSpeedCaption } from './helpers/speed-caption-layout.js';

const views = [
  ['desktop', 1440, 900, false],
  ['portrait', 390, 844, true],
  ['landscape', 844, 390, true],
  ['tablet', 768, 1024, true],
  ['foldable', 844, 390, true],
];

async function sample(gauge) {
  return gauge.evaluate(node => {
    const box = el => { const { x, y, width, height } = el.getBoundingClientRect(); return [x, y, width, height]; };
    const digits = node.querySelector('#speed'), unit = digits.nextElementSibling;
    const ticks = [...node.querySelectorAll('.speed-ticks > i')];
    const rim = node.querySelector('.speed-reference-rim');
    const housing = getComputedStyle(node, '::before');
    return {
      geometry: {
        face: box(node), readout: box(digits.parentElement), digits: box(digits), unit: box(unit),
        font: ['fontFamily', 'fontSize', 'fontStyle', 'fontWeight'].map(key => getComputedStyle(digits)[key]),
        rim: [box(rim), getComputedStyle(rim).opacity],
        housing: ['inset', 'borderRadius', 'borderWidth'].map(key => housing[key]),
        ticks: ticks.map(box),
      },
      paint: {
        digits: getComputedStyle(digits).color,
        tick: getComputedStyle(ticks.find(tick => tick.classList.contains('active'))).backgroundImage,
      },
    };
  });
}

for (const [name, width, height, hasTouch] of views) test.describe(name, () => {
  test.use({ viewport: { width, height }, hasTouch, isMobile: hasTouch, reducedMotion: 'reduce' });
  test('one live speedometer face from idle through BOOST, NITRO and combined', async ({ gameplayPage: page }, info) => {
    test.setTimeout(ciTimeout(90_000));
    if (name === 'foldable') {
      await page.addInitScript(() => Object.defineProperty(window, 'viewport', { configurable: true, value: { segments: [
        { left: 0, top: 0, width: 410, height: 390 }, { left: 434, top: 0, width: 410, height: 390 },
      ] } }));
      await page.reload();
      await waitForHome(page);
      await expect(page.locator('body')).toHaveAttribute('data-fold-axis', 'vertical');
    }
    await waitForHome(page);
    if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
    await page.locator('#start-button').click();
    const body = page.locator('body'), gauge = page.locator('.speedometer');
    await expect(body).toHaveAttribute('data-phase', 'racing', { timeout: ciTimeout(25_000) });
    await expect(gauge).toBeVisible();
    await page.evaluate(async () => {
      await document.fonts.ready;
      const { player } = window.gameplay.race;
      // Keep the collision warning palette out of the sprint comparison. Inputs and the sprint ladder stay live.
      Object.assign(player, { speed: 88, x: 0, fuel: 100, nitro: 3, impact: null });
      player.effects.ghost = 10;
    });
    await expect(gauge.locator('.speed-ticks > i.active').first()).toBeAttached();
    const idle = await sample(gauge), paints = [idle.paint];
    expect(idle.geometry.ticks).toHaveLength(24);
    expect(idle.geometry.face[0]).toBeGreaterThanOrEqual(0);
    expect(idle.geometry.face[0] + idle.geometry.face[2]).toBeLessThanOrEqual(width);
    if (process.env.MOTORSPORT_VISUAL) await gauge.screenshot({ path: info.outputPath('speedometer-idle.png') });
    await expectStableSpeedCaption(page);

    await page.keyboard.down('ShiftLeft');
    for (const tier of ['boost', 'nitro', 'nitro-boost']) {
      if (tier === 'nitro') {
        await page.keyboard.up('ShiftLeft');
        await page.keyboard.down('e');
      } else if (tier === 'nitro-boost') {
        await page.keyboard.up('e');
        await page.keyboard.down('ShiftLeft');
      }
      await expect(body).toHaveAttribute('data-sprint-tier', tier);
      await expect(gauge.locator('#speed-caption')).toContainText(new RegExp(tier.replace('-', '.*'), 'i'));
      const reading = await sample(gauge);
      expect(reading.geometry, tier).toEqual(idle.geometry);
      expect(paints).not.toContainEqual(reading.paint);
      paints.push(reading.paint);
      if (process.env.MOTORSPORT_VISUAL) await gauge.screenshot({ path: info.outputPath(`speedometer-${tier}.png`) });
    }
    await page.keyboard.up('ShiftLeft');
  });
});
