import { expectResultScene } from './helpers/result-scene-browser.js';
import { ciTimeout } from './helpers/ci.js';
import { test } from './helpers/gameplay-browser.js';
import { expect, settled, waitForHome, waitForWorldFrame } from './helpers/test.js';

test.use({ viewport: { width: 1440, height: 900 }, locale: 'en-US', hasTouch: false, reducedMotion: 'reduce' });
test.beforeEach(async ({ page }) => {
  await page.context().route(url => /^https?:$/.test(url.protocol) && !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname), route => route.abort());
  await page.addInitScript(() => localStorage.setItem('skyline-rush-music', 'off'));
});

test('the widescreen victory board fills the stage without covering real awards or actions', async ({ gameplayPage: page }, info) => {
  test.setTimeout(ciTimeout(100_000));
  await waitForHome(page);
  await waitForWorldFrame(page);
  const body = page.locator('body');
  const overlay = page.locator('#race-overlay');
  const title = overlay.locator('#overlay-title');
  const content = overlay.locator('.overlay-content');
  const finish = async (opener, won) => {
    await page.locator(opener).click();
    await expect(body).toHaveAttribute('data-phase', /countdown|racing/);
    await page.evaluate(() => { window.gameplay.race.countdown = .01; });
    await expect(body).toHaveAttribute('data-phase', 'racing', { timeout: ciTimeout(45_000) });
    await page.evaluate(victory => {
      const race = window.gameplay.race;
      race.elapsed = 80;
      Object.assign(race.player, { distance: race.length - 10, speed: 60 });
      if (!victory) for (const rival of race.rivals) rival.finishTime = 1;
    }, won);
    await expect(body).toHaveAttribute('data-phase', 'finished');
    await expect(title).toHaveAttribute('data-outcome', won ? 'victory' : 'complete');
    await settled(content);
  };
  await finish('#start-button', true);
  await page.setViewportSize({ width: 1920, height: 1080 });
  await expect(overlay).toHaveAttribute('data-action-rail', '');
  const actions = overlay.locator('.overlay-buttons');
  const next = actions.locator('#next-button');
  const railPaint = () => actions.evaluate(el => {
    const style = getComputedStyle(el);
    return [style.backgroundImage, style.backgroundColor, style.borderBlockStartWidth, style.boxShadow];
  });
  const clearRail = ['none', 'rgba(0, 0, 0, 0)', '0px', 'none'];
  await expect.poll(railPaint).toEqual(clearRail);
  expect(await next.evaluate(el => getComputedStyle(el, '::after').backgroundImage)).toContain('gradient');
  const [frame, rail, n, summary] = await Promise.all([content.boundingBox(), actions.boundingBox(),
    next.boundingBox(), overlay.locator('.overlay-summary').boundingBox()]);
  if (process.env.MOTORSPORT_VISUAL) await page.screenshot({ path: info.outputPath('widescreen-podium.png'), scale: 'css' });
  expect(frame.width).toBeGreaterThanOrEqual(1480);
  // The action rail is one compact group under the result and rewards, clear of the winner's column.
  expect(rail.width).toBeLessThanOrEqual(1040);
  expect(rail.width).toBeGreaterThanOrEqual(480);
  // Every rail button has the same padding on its left and right.
  const pads = await actions.locator(':is(#choose-track, [data-open-history], #again-button, #next-button):visible').evaluateAll(buttons =>
    buttons.map(button => { const style = getComputedStyle(button); return [style.paddingLeft, style.paddingRight]; }));
  expect(pads.length).toBeGreaterThanOrEqual(3);
  for (const [left, right] of pads) expect(left).toBe(right);
  expect(new Set(pads.map(([left]) => left)).size).toBe(1);
  expect(rail.x).toBeGreaterThanOrEqual(summary.x - 1);
  expect(n.y).toBeGreaterThan(summary.y + summary.height + 8);
  expect(n.height).toBeGreaterThanOrEqual(44);
  expect(await next.evaluate(el => {
    const r = el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
  })).toBe(true);
  const shell = () => overlay.evaluate(el => getComputedStyle(el).backgroundImage);
  await expectResultScene(page, 0.75);
  const wideShell = await shell();
  // A first place keeps the corner clear: no hatched panel behind the toolbar.
  expect(wideShell).not.toContain('repeating-linear-gradient');
  const photo = await content.evaluate(el => {
    const s = getComputedStyle(el, '::before');
    return { w: parseFloat(s.width), h: parseFloat(s.height), ptr: s.pointerEvents };
  });
  expect(photo.w).toBeLessThanOrEqual(340);
  expect(photo.h).toBeLessThanOrEqual(440);
  expect(photo.ptr).toBe('none');
  await next.focus();
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect.poll(async () => (await content.boundingBox()).width).toBeLessThan(1480);
  const compactShell = await shell();
  expect(compactShell).not.toContain('repeating-linear-gradient');
  expect(compactShell).not.toBe(wideShell);
  await expect(next).toBeFocused();
  await expect.poll(railPaint).toEqual(clearRail);
  // The standard desktop board keeps an empty window in its first column;
  // the winner stands full height behind it on the hero layer.
  const stage = overlay.locator(':scope > .result-winner-hero');
  const compact = await content.evaluate(el => {
    const slot = getComputedStyle(el, '::before');
    const overlay = el.parentElement;
    const stage = overlay.querySelector(':scope > .result-winner-hero');
    const hero = getComputedStyle(stage, '::after');
    const chrome = parseFloat(getComputedStyle(overlay).paddingBlockStart);
    const stageHeight = stage.getBoundingClientRect().height;
    const artHeight = parseFloat(hero.height);
    const artTop = hero.top === 'auto' ? stageHeight - artHeight - parseFloat(hero.bottom) : parseFloat(hero.top);
    return { caption: parseFloat(getComputedStyle(el.querySelector('#overlay-title')).fontSize),
      slot: slot.backgroundImage, height: parseFloat(slot.height), width: parseFloat(slot.width),
      art: hero.backgroundImage, artHeight, artTop, chrome, stageHeight };
  });
  expect(compact.caption).toBeLessThanOrEqual(40);
  expect(compact.slot).not.toContain('/victory-driver@3x.webp');
  expect(compact.art).toContain('/victory-driver@3x.webp');
  // Fill the stage without covering the measured brand/toolbar band.
  const available = compact.stageHeight - compact.chrome;
  expect(compact.artHeight).toBeGreaterThanOrEqual(Math.min(compact.stageHeight * .9, available) - 1);
  expect(compact.artHeight).toBeLessThanOrEqual(available + 1);
  expect(compact.artTop).toBeGreaterThanOrEqual(compact.chrome - 1);
  expect(compact.height).toBe(440);
  expect(compact.width).toBeLessThanOrEqual(340);
  await expect(stage).toHaveCSS('pointer-events', 'none');
  await expect(next).toBeInViewport({ ratio: 1 });
  await page.emulateMedia({ forcedColors: 'active' });
  await expect(overlay).toHaveCSS('background-image', 'none');
  await expect(overlay).toHaveCSS('background-color', /^rgb\(/);
  await expect(overlay).not.toHaveAttribute('data-action-rail', '');
  await expect(next).toBeFocused();
  await page.emulateMedia({ forcedColors: 'none' });
  await expect(overlay).toHaveAttribute('data-action-rail', '');
  await expect(next).toBeFocused();
  const media = await page.context().newCDPSession(page);
  await media.send('Emulation.setEmulatedMedia', { features: [
    { name: 'prefers-reduced-transparency', value: 'reduce' },
    { name: 'prefers-reduced-motion', value: 'reduce' },
  ] });
  await expect(overlay).toHaveCSS('background-image', 'none');
  await expect(overlay).toHaveCSS('background-color', 'rgb(11, 21, 35)');
  await media.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await expectResultScene(page, 0.75);
  await page.setViewportSize({ width: 1920, height: 1080 });
  await finish('#again-button', false);
  await expect(overlay).not.toHaveAttribute('data-action-rail', '');
  expect(await shell()).not.toContain('repeating-linear-gradient');
  await expect.poll(() => overlay.locator(':scope > .result-winner-hero').evaluate(el => getComputedStyle(el, '::after').backgroundImage))
    .not.toContain('victory-driver@3x.webp');
  await expect(overlay.locator(':scope > .result-winner-hero')).toBeHidden();
  await expect(overlay.locator('#result-stats > div').first().locator('strong')).toHaveText(/^8\s*\/\s*8$/);
  // The earlier victory unlocked Neon. The repeat loss keeps that existing
  // progression action, but must not borrow the victory-only presentation.
  await expect(next).toHaveAttribute('data-next', 'neon');
  await expect(next).toBeVisible();
});
