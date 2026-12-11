import { expect } from '@playwright/test';
import { test } from './helpers/gameplay-browser.js';
import { openLobbyModes, closeLobbyModes } from './helpers/home-lobby.js';
import { ciTimeout } from './helpers/ci.js';
import { settled } from './helpers/test.js';

// 13C Responsive (TODO 1788): at every supported size, an open setup dialog keeps Tab/Shift+Tab inside and hands
// focus back to its opener, a setup popover never strands focus, and the in-race End action is reachable by pointer.
const VIEWPORTS = [[1440, 900], [390, 844], [320, 740], [844, 390]];
// Walks twice the dialog's tab stops each way: focus never reaches the page behind, and it keeps coming back inside.
// The page logs where each Tab lands (on its keyup), so slow CI frames cost one round trip per press, not two; a Tab
// that reaches the browser's own UI dispatches no keyup to the page. Places: inside the dialog, on the browser's own UI
// (a native modal hands Tab past its last control to the address bar, leaving activeElement on <body>), or escaped.
async function assertTrapped(page, selector, { quick = false } = {}) {
  const stops = await page.locator(`${selector} :is(a[href], button, input, select, textarea, summary, [tabindex]:not([tabindex="-1"])):visible`).count();
  expect(stops, `${selector} has focusable controls`).toBeGreaterThan(0);
  await page.evaluate(sel => {
    window.focusPlaces = [];
    window.removeEventListener('keyup', window.logFocusPlace, true);
    window.logFocusPlace = event => {
      if (event.key !== 'Tab') return;
      const el = document.activeElement;
      window.focusPlaces.push(document.querySelector(sel).contains(el) ? 'inside'
        : !el || el === document.body ? 'browser' : `escaped to ${el.tagName}#${el.id}.${el.getAttribute('class') ?? ''}`);
    };
    window.addEventListener('keyup', window.logFocusPlace, true);
  }, selector);
  for (const key of ['Tab', 'Shift+Tab']) {
    await page.evaluate(() => { window.focusPlaces = []; });
    // quick: one pass of the stops plus two presses, enough to leave the last control and wrap back in.
    const presses = quick ? stops + 2 : stops * 2 + 4;
    for (let i = 0; i < presses; i++) await page.keyboard.press(key);
    const places = await page.evaluate(() => window.focusPlaces);
    expect(places.filter(place => place.startsWith('escaped')), `${key} never focuses the page behind ${selector}`).toEqual([]);
    expect(places.filter(place => place === 'inside').length, `${key} cycles back into ${selector}`).toBeGreaterThan(quick ? stops - 1 : stops * 2);
  }
  // The walk may end on the browser's own UI, whose keys never reach the page: the Escape a caller presses next would
  // go to the address bar and leave the dialog open (Event Lab, CI 44892040873). Hand focus back inside it.
  await page.locator(`${selector} :is(a[href], button, input, select, textarea, summary, [tabindex]:not([tabindex="-1"])):visible`).first().focus();
}
const fullyVisible = (box, width, height) => box && box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y + box.height <= height;

// The Event Lab dialog is one native <dialog> (showModal) with no per-breakpoint markup, so one narrow phone proves its trap.
test.describe('320x740 Event Lab', () => {
  test.use({ viewport: { width: 320, height: 740 }, hasTouch: true, isMobile: true });

  // Every Tab press waits on the live preview's frames; CPU-only CI draws them several times slower than a GPU.
  test('the Event Lab setup dialog traps Tab and returns focus to its mode button', async ({ gameplayPage: page }) => {
    test.setTimeout(ciTimeout(180_000));
    // Focus handling is graphics-independent: Low keeps those frames cheap.
    await page.evaluate(() => localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'low', preset: 'cinematic', enabled: true })));
    await page.reload();
    if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
    await openLobbyModes(page);
    const opener = page.locator('button[data-race-mode="eventlab"]');
    for (const close of ['Escape', 'button']) {
      await opener.focus();
      await page.keyboard.press('Enter');
      await expect(page.locator('#event-lab-dialog')).toBeVisible();
      if (close === 'Escape') {
        await assertTrapped(page, '#event-lab-dialog', { quick: true }); // the walk once; the second open checks the button close
        await page.keyboard.press('Escape');
      } else await page.locator('#lab-close').click();
      await expect(page.locator('#event-lab-dialog')).toBeHidden();
      await expect(opener, `closing by ${close} returns focus to the opener`).toBeFocused();
    }
  });
});

for (const [width, height] of VIEWPORTS) test.describe(`${width}x${height}`, () => {
  const phone = width < 900;
  test.use({ viewport: { width, height }, hasTouch: phone, isMobile: phone });

  test('a setup popover keeps focus on its combobox and never stays open behind it', async ({ gameplayPage: page }) => {
    await openLobbyModes(page);
    await page.locator('button[data-race-mode="custom"]').click();
    await closeLobbyModes(page);
    const rules = page.locator('#race-mode-rules');
    if (!await rules.evaluate(details => details.open)) await rules.locator('> summary').click();
    const combo = page.locator('#race-rules-row [role="combobox"]:visible').first();
    await combo.focus();
    await page.keyboard.press('ArrowDown');
    const list = page.locator(`#${await combo.getAttribute('aria-controls')}`);
    await expect(list).toBeVisible();
    for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowDown');
    await expect(combo, 'arrows move the highlight, not focus').toBeFocused();
    await page.keyboard.press('Escape');
    await expect(list).toBeHidden();
    await expect(combo, 'Escape returns to the opener').toBeFocused();
    await expect(page.locator('body')).toHaveAttribute('data-phase', 'ready');
    await page.keyboard.press('ArrowDown');
    await expect(list).toBeVisible();
    await page.keyboard.press('Tab');
    await expect(list, 'Tab moves on and closes the list').toBeHidden();
    await page.keyboard.press('Shift+Tab');
    await expect(combo).toBeFocused();
  });

  test('from the pause menu, the leave dialog traps focus, returns it, and End race works with a real pointer click', async ({ gameplayPage: page }) => {
    await page.locator('#start-button').click();
    await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing', { timeout: ciTimeout(15000) });
    await page.locator('#pause-button').click();
    await settled(page.locator('.overlay-content'));
    await expect(page.locator('body')).toHaveAttribute('data-phase', 'paused');
    // The pause menu's way out: the brand link must be on screen and on top, even on the narrowest phone.
    const brand = page.locator('.brand'), brandBox = await brand.boundingBox();
    expect(fullyVisible(brandBox, width, height), `the brand (leave race) is on screen while paused: ${JSON.stringify(brandBox)}`).toBe(true);
    expect(await page.evaluate(({ x, y }) => !!document.elementFromPoint(x, y)?.closest('.brand'),
      { x: brandBox.x + brandBox.width / 2, y: brandBox.y + brandBox.height / 2 }), 'nothing covers the brand').toBe(true);
    await brand.focus();
    await page.keyboard.press('Enter');
    const leave = page.locator('#leave-screen');
    await expect(leave).toBeVisible();
    await assertTrapped(page, '#leave-screen');
    await page.locator('#leave-keep').focus(); // the walk may end on the browser's own UI, whose keys never reach the page
    await page.keyboard.press('Escape');
    await expect(leave).toBeHidden();
    await expect(brand, 'Escape returns focus to the brand link that opened it').toBeFocused();

    const opener = page.locator('#pause-leave');
    await opener.click();
    await expect(leave).toBeVisible();
    await page.locator('#leave-close').click();
    await expect(leave).toBeHidden();
    await expect(opener).toBeFocused();
    await expect(page.locator('body')).toHaveAttribute('data-phase', 'paused');
    await expect(page.locator('body')).toHaveAttribute('data-phase', 'paused');

    await page.mouse.click(brandBox.x + brandBox.width / 2, brandBox.y + brandBox.height / 2);
    await expect(leave).toBeVisible();
    const end = page.locator('#leave-end'), box = await end.boundingBox();
    expect(fullyVisible(box, width, height), `End race fully on screen: ${JSON.stringify(box)}`).toBe(true);
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect(page.locator('body')).toHaveAttribute('data-phase', 'ready');
    await expect(leave).toBeHidden();
  });
});
