import { test, expect, waitForHome } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';

test.use({ startupSeen: false, cinematicSeen: false });
const enter = page => page.getByRole('button', { name: 'Enter game', exact: true });
const overlay = page => page.locator('#cinematic-opening');
const home = page => page.locator('#start-button');

for (const [width, height] of [[1440, 900], [390, 844], [844, 390]]) {
  test(`opening can be skipped immediately and restores control at ${width}×${height}`, async ({ page }, info) => {
    test.setTimeout(ciTimeout(120_000));
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await enter(page).click();
    await expect(overlay(page)).toBeVisible({ timeout: ciTimeout(16_000) });
    const skip = overlay(page).getByRole('button', { name: 'Skip opening', exact: true });
    await expect(skip).toBeFocused();
    await expect(page.locator('#app')).toHaveAttribute('inert', '');
    const bounds = await skip.boundingBox();
    expect(bounds.height).toBeGreaterThanOrEqual(44);
    expect(bounds.y).toBeGreaterThanOrEqual(0);
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(height);
    await expect(page.locator('canvas#world')).toBeVisible();
    await expect(overlay(page)).toHaveAttribute('data-shot', /./);
    await page.screenshot({ path: info.outputPath('opening-first-visit.png') });
    if (height > width || width < 1000) await skip.click();
    else await page.keyboard.press('Escape');
    await expect(overlay(page)).toBeHidden();
    await expect(home(page)).toBeFocused();
    await expect(page.locator('#app')).not.toHaveAttribute('inert', '');
    expect(await page.evaluate(() => localStorage.getItem('skyline-rush-opening-v1'))).toBe('1');
  });
}

test('desktop opening can be skipped by clicking the picture without clicking Home through it', async ({ page }) => {
  await page.goto('/');
  await enter(page).click();
  const modal = overlay(page);
  await expect(modal).toBeVisible();
  await expect(modal.getByText('Click anywhere · Esc or Space', { exact: true })).toBeVisible();
  const box = await modal.boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(modal).toBeHidden({ timeout: ciTimeout(2500) });
  await expect(home(page)).toBeFocused();
  await expect(page.locator('body')).toHaveAttribute('data-phase', 'ready');
});

test.describe('touch opening', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'zh-TW' });
  test('touch skips the live picture and the same tap cannot start a race', async ({ page }, info) => {
    await page.goto('/');
    await page.locator('#startup-enter').tap();
    await waitForHome(page);
    const modal = overlay(page);
    await expect(modal).toBeVisible();
    await expect(modal.getByText('點擊畫面任意處', { exact: true })).toBeVisible();
    await page.screenshot({ path: info.outputPath('opening-touch-hint-zh.png') });
    const box = await modal.boundingBox(), target = await home(page).boundingBox();
    // Tap over Start's screen position (not over the Skip button).
    const x = target.x + target.width / 4, y = target.y + target.height / 2;
    expect(x).toBeGreaterThan(box.x);
    expect(x).toBeLessThan(box.x + box.width);
    expect(y).toBeGreaterThan(box.y);
    expect(y).toBeLessThan(box.y + box.height);
    expect(await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.id, [x, y])).toBe('cinematic-opening');
    await page.touchscreen.tap(x, y);
    await expect(modal).toBeHidden({ timeout: ciTimeout(2500) });
    await expect(home(page)).toBeFocused();
    await expect(page.locator('body')).toHaveAttribute('data-phase', 'ready');
  });
});

test('first launch with reduced motion goes directly to Home', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await enter(page).click();
  await expect(home(page)).toBeFocused();
  await expect(overlay(page)).toBeHidden();
});

test.describe('opening visual preferences', () => {
  test.use({ lowGraphics: false });
  for (const [preference, enabled, comfortable, attribute, value] of [
    ['effects off', false, false, 'data-vfx-enabled', 'false'],
    ['Comfort mode', true, true, 'data-vfx-comfort', 'true'],
  ]) {
    test(`first launch with ${preference} bypasses the world opening`, async ({ page }) => {
      await page.addInitScript(visuals => {
        localStorage.setItem('skyline-rush-vfx', JSON.stringify(visuals));
      }, { quality: 'low', enabled, comfortable });
      await page.goto('/');
      await expect(page.locator('body')).toHaveAttribute(attribute, value);
      await enter(page).click();
      await expect(home(page)).toBeFocused();
      await expect(overlay(page)).toBeHidden();
      await expect(page.locator('#app')).not.toHaveAttribute('inert', '');
    });
  }
});

test('a returning visit enters Home directly and can replay opening from settings', async ({ page }) => {
  test.setTimeout(ciTimeout(120_000));
  await recordHomeReveals(page);
  await page.addInitScript(() => localStorage.setItem('skyline-rush-opening-v1', '1'));
  await page.goto('/');
  await enter(page).click();
  await expect(home(page)).toBeFocused();
  await expect(overlay(page)).toBeHidden();
  await page.locator('#settings-button').click();
  await page.locator('[data-settings-section="display"]').click();
  await page.getByRole('button', { name: 'Replay opening', exact: true }).click();
  await expect(overlay(page)).toBeVisible();
  await page.keyboard.press('Space');
  await expect(overlay(page)).toBeHidden({ timeout: ciTimeout(2500) });
  await expect(home(page)).toBeFocused();
  await expect(page.locator('body')).toHaveAttribute('data-phase', 'ready');
  // Skipping asks for Home now: nothing is animated in.
  expect(await page.evaluate(() => window.homeReveals)).toEqual([]);
});

test.describe('opening replay respects motion preferences without dismissing Settings', () => {
  test.use({ lowGraphics: false });
  for (const [preference, reducedMotion, enabled, comfortable, reason] of [
    ['system reduced motion', 'reduce', true, false, 'Opening replay is unavailable while your system reduces motion.'],
    ['effects off', 'no-preference', false, false, 'Turn on visual effects to replay the opening.'],
    ['Comfort mode', 'no-preference', true, true, 'Turn off Comfort mode to replay the opening.'],
  ]) {
    test(`Replay explains ${preference} and keeps focus in Settings`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion });
      await page.addInitScript(visuals => {
        localStorage.setItem('skyline-rush-opening-v1', '1');
        localStorage.setItem('skyline-rush-vfx', JSON.stringify(visuals));
      }, { quality: 'low', enabled, comfortable });
      await page.goto('/');
      await enter(page).click();
      await expect(home(page)).toBeFocused();
      await page.locator('#settings-button').click();
      await page.locator('[data-settings-section="display"]').click();
      const settings = page.locator('#settings-panel');
      const replay = settings.getByRole('button', { name: 'Replay opening', exact: true });
      await replay.focus();
      await page.keyboard.press('Enter');
      await expect(settings).toHaveAttribute('open', '');
      await expect(replay).toBeFocused();
      await expect(settings.getByRole('status').filter({ hasText: reason })).toBeVisible();
      await expect(overlay(page)).toBeHidden();
      await expect(page.locator('body')).toHaveAttribute('data-vfx-enabled', String(enabled));
      await expect(page.locator('body')).toHaveAttribute('data-vfx-comfort', String(comfortable));
      if (reducedMotion === 'reduce') {
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        await expect(settings.locator('#opening-replay-status')).toHaveText('');
        await replay.click();
        await expect(overlay(page)).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(home(page)).toBeFocused();
      }
    });
  }
});

test.describe('localized touchscreen opening replay', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'zh-TW', lowGraphics: false });
  test('disabled effects keep Settings open and explain replay in Traditional Chinese', async ({ page }, info) => {
    await page.addInitScript(() => {
      localStorage.setItem('skyline-rush-opening-v1', '1');
      localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'low', enabled: false, comfortable: false }));
    });
    await page.goto('/');
    await page.locator('#startup-enter').tap();
    await expect(home(page)).toBeFocused();
    await page.locator('#settings-button').tap();
    await page.locator('[data-settings-section="display"]').tap();
    const settings = page.locator('#settings-panel');
    await settings.getByRole('button', { name: '重播開場動畫', exact: true }).tap();
    const status = settings.locator('#opening-replay-status');
    await expect(status).toHaveText('請開啟視覺特效，即可重播開場動畫。');
    await expect(status).toBeInViewport({ ratio: 1 });
    await expect(settings).toHaveAttribute('open', '');
    await expect(overlay(page)).toBeHidden();
    await page.screenshot({ path: info.outputPath('opening-replay-effects-off-zh.png') });
  });
});

// Every Home control reveal started while the film owns the screen or after it, by control id.
const recordHomeReveals = page => page.addInitScript(() => {
  window.homeReveals = [];
  const animate = Element.prototype.animate;
  Element.prototype.animate = function (frames, options) {
    if (options?.id === 'home-arrival' && window.filmSeen) window.homeReveals.push(options.pseudoElement ?? this.id);
    return animate.call(this, frames, options);
  };
  new MutationObserver(() => { window.filmSeen ||= Boolean(document.querySelector('#cinematic-opening')); })
    .observe(document, { childList: true, subtree: true });
});

test('renders Garage, Tokyo and Coast in order, then eases the same Home in around the car', async ({ page }, info) => {
  test.setTimeout(ciTimeout(120_000));
  await recordHomeReveals(page);
  await page.goto('/');
  const canvas = page.locator('#world');
  await canvas.waitFor();
  // The opening title must not depend on how the Home navigation is laid out.
  await page.locator('.topbar .brand').evaluate(el => el.classList.remove('brand'));
  await canvas.evaluate(el => {
    window.openingVenues = [];
    const observer = new MutationObserver(() => {
      const next = el.dataset.openingVenue;
      if (next && window.openingVenues.at(-1) !== next) window.openingVenues.push(next);
    });
    observer.observe(el, { attributes: true, attributeFilter: ['data-opening-venue'] });
  });
  await enter(page).click();
  const modal = overlay(page);
  await expect(modal).toBeVisible();
  await expect(modal.locator('strong > svg')).toHaveAttribute('viewBox', '0 0 38 38');
  await expect(modal.locator('strong img')).toHaveAttribute('src', /skyline-rush-wide\.svg$/);
  await expect(canvas).toHaveAttribute('data-opening-venue', 'garage', { timeout: ciTimeout(9000) });
  await page.screenshot({ path: info.outputPath('01-real-garage.png') });
  // No Home chrome stays over the picture: the desktop masthead plate is hidden with the controls.
  expect(await page.evaluate(() => getComputedStyle(document.querySelector('#app'), '::before').opacity)).toBe('0');
  expect(await page.evaluate(() => window.homeReveals)).toEqual([]);
  await expect(modal).toBeHidden({ timeout: ciTimeout(32_000) });
  expect(await page.evaluate(() => window.openingVenues)).toEqual(['garage', 'tokyo', 'coast', 'home']);
  await expect(canvas).not.toHaveAttribute('data-opening-venue', /./);
  await expect(home(page)).toBeFocused();
  // The car has settled: the controls and the masthead arrive around it, then rest where Home keeps them.
  expect(await page.evaluate(() => window.homeReveals)).toEqual(expect.arrayContaining(['start-button', 'garage-button', 'settings-button', '::before']));
  await expect(home(page)).toHaveCSS('translate', 'none');
  await expect(home(page)).toHaveCSS('opacity', '1');
  expect(await page.evaluate(() => getComputedStyle(document.querySelector('#app'), '::before').opacity)).toBe('1');
});

for (const [axis, viewport, panes, scene] of [
  ['vertical', { width: 900, height: 700 }, [{ left: 0, top: 0, width: 438, height: 700 }, { left: 462, top: 0, width: 438, height: 700 }], 1],
  ['horizontal', { width: 620, height: 840 }, [{ left: 0, top: 0, width: 620, height: 408 }, { left: 0, top: 432, width: 620, height: 408 }], 0],
]) {
  test(`the opening Skip stays in the ${axis} fold scene pane`, async ({ page }) => {
    test.setTimeout(ciTimeout(115_000));
    await page.setViewportSize(viewport);
    await page.addInitScript(segments => { Object.defineProperty(window, 'viewport', { configurable: true, value: { segments } }); }, panes);
    await page.goto('/');
    await expect(page.locator('body')).toHaveAttribute('data-fold-axis', axis);
    await enter(page).click();
    await expect(overlay(page)).toBeVisible({ timeout: ciTimeout(16_000) });
    const skip = overlay(page).getByRole('button', { name: 'Skip opening' });
    await expect(skip).toBeFocused();
    const box = await skip.boundingBox(), pane = panes[scene];
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.x).toBeGreaterThanOrEqual(pane.left);
    expect(box.x + box.width).toBeLessThanOrEqual(pane.left + pane.width);
    expect(box.y).toBeGreaterThanOrEqual(pane.top);
    expect(box.y + box.height).toBeLessThanOrEqual(pane.top + pane.height);
    await skip.click();
    await expect(home(page)).toBeFocused();
  });
}

test('a nested live canvas remains visible while chrome in the same wrapper is hidden', async ({ page }) => {
  test.setTimeout(ciTimeout(120_000));
  await page.goto('/');
  const canvas = page.locator('#world');
  await canvas.evaluate(el => {
    const wrapper = document.createElement('div');
    wrapper.id = 'test-scene-wrapper';
    const sibling = document.createElement('div');
    sibling.id = 'test-chrome';
    sibling.textContent = 'Reorganized menu';
    el.before(wrapper);
    wrapper.append(el, sibling);
    Object.assign(window, { openingTestCanvas: el });
  });
  await enter(page).click();
  await expect(overlay(page)).toBeVisible();
  await expect(canvas).toHaveAttribute('data-opening-venue', 'garage', { timeout: ciTimeout(12_000) });
  const opacity = locator => locator.evaluate(el => {
    let result = 1;
    for (let current = el; current; current = current.parentElement) result *= Number(getComputedStyle(current).opacity);
    return result;
  });
  const chrome = page.locator('#test-chrome');
  expect(await opacity(canvas)).toBe(1);
  expect(await opacity(chrome)).toBe(0);
  await expect(page.locator('#app')).toHaveAttribute('inert', '');
  await overlay(page).getByRole('button', { name: 'Skip opening' }).click();
  await expect(home(page)).toBeFocused();
  expect(await opacity(chrome)).toBe(1);
  expect(await canvas.evaluate(el => el === window.openingTestCanvas)).toBe(true);
});
