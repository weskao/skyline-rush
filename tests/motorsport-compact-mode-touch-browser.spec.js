import { openLobbyModes } from './helpers/home-lobby.js';
import { ciTimeout } from './helpers/ci.js';
import { expect, gotoHome, test } from './helpers/test.js';

const visibleTouchPoint = (page, selector) => page.evaluate(sel => {
  const target = document.querySelector(sel);
  if (!target) return null;
  const { x, y, width, height } = target.getBoundingClientRect();
  const point = { x: Math.round(x + width / 2), y: Math.round(y + height / 2) };
  return target.contains(document.elementFromPoint(point.x, point.y)) ? point : null;
}, selector);

async function tapWithoutScrolling(page, selector) {
  await expect.poll(() => visibleTouchPoint(page, selector), { message: selector + ' can be touched without scrolling' }).not.toBeNull();
  const point = await visibleTouchPoint(page, selector);
  await page.touchscreen.tap(point.x, point.y);
}

async function swipeSetupUp(cdp, setup) {
  const box = await setup.boundingBox();
  const x = Math.round(box.x + box.width * .6);
  const start = Math.round(box.y + box.height * .9);
  const finish = Math.round(box.y + box.height * .31);
  const touch = (type, y) => cdp.send('Input.dispatchTouchEvent', {
    type, touchPoints: y === undefined ? [] : [{ x, y }],
  });
  await touch('touchStart', start);
  for (let step = 1; step <= 6; step++) {
    await touch('touchMove', Math.round(start + (finish - start) * step / 6));
  }
  await touch('touchEnd');
}

test.use({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
for (const locale of ['en', 'zh-TW']) {
  test(`compact portrait ${locale}: Mode is discoverable and the gallery works with touch`, async ({ page, context }) => {
    test.setTimeout(ciTimeout(80_000));
    await page.addInitScript(value => localStorage.setItem('skyline-rush-locale', value), locale);
    await gotoHome(page);
    const mode = page.locator('#lobby-modes-toggle');
    const setup = page.locator('#lobby-mode-options .mode-gallery-layout');
    const back = page.locator('#mode-gallery-back');
    const custom = 'button[data-race-mode="custom"]';
    const eventLab = 'button[data-race-mode="eventlab"]';
    const cdp = await context.newCDPSession(page);

    await expect.poll(() => visibleTouchPoint(page, '#lobby-modes-toggle')).not.toBeNull();
    await openLobbyModes(page, 'tap');
    await expect(back).toBeFocused();
    await tapWithoutScrolling(page, custom);
    await expect(page.locator(custom)).toHaveAttribute('aria-pressed', 'true');
    await tapWithoutScrolling(page, '#mode-gallery-done');
    await expect(mode).toBeFocused();
    await expect(mode).toHaveAttribute('aria-expanded', 'false');

    await openLobbyModes(page, 'tap');
    await expect(back).toBeFocused();
    expect(await visibleTouchPoint(page, eventLab)).toBeNull(); // settled: the focused header marks the fresh gallery.
    for (let step = 0; step < 4; step++) {
      if (await visibleTouchPoint(page, eventLab)) break;
      const previous = await setup.evaluate(element => element.scrollTop);
      await swipeSetupUp(cdp, setup);
      await expect.poll(() => setup.evaluate(element => element.scrollTop)).toBeGreaterThan(previous);
    }
    await tapWithoutScrolling(page, eventLab);
    await expect(page.locator('#event-lab-dialog')).toBeVisible();
    await tapWithoutScrolling(page, '#lab-close');
    await expect(page.locator('#event-lab-dialog')).toBeHidden();
    await tapWithoutScrolling(page, '#mode-gallery-back');
    await expect(mode).toBeFocused();
    await expect(mode).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('#race-mode-rules > summary')).toBeVisible();

    await tapWithoutScrolling(page, '#start-button');
    await expect(page.locator('body')).toHaveAttribute('data-race-mode', 'custom');
    await expect(page.locator('body')).toHaveAttribute('data-phase', /countdown|racing/);
  });
}
