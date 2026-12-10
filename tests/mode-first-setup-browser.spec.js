import { test, expect } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';
import { openLobbyModes, clickLobbyOption, closeLobbyModes } from './helpers/home-lobby.js';

// Choose Track → Choose Mode → Rules → Start with real pointer/keyboard input.
async function closeMusicPrompt(page) {
  await page.waitForTimeout(700);
  if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
}
const PROGRESS_KEYS = ['skyline-rush-controls', 'skyline-rush-history', 'skyline-rush-unlocked', 'skyline-rush-best-tracks',
  'skyline-rush-medals', 'skyline-rush-stars', 'skyline-rush-mode-history-v1', 'skyline-rush-mode-bests-v1'];
const snapshot = page => page.evaluate(keys => Object.fromEntries(keys.map(k => [k, localStorage.getItem(k)])), PROGRESS_KEYS);

for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`setup reads track → mode → rules → Start in DOM and focus order (${viewport.width}px)`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await closeMusicPrompt(page);
    const order = await page.evaluate(() => ['#lobby-tracks-toggle', '#lobby-modes-toggle', '#race-rules-row', '#start-button']
      .map(s => document.querySelector(s)).every((el, i, all) => i === 0 || (all[i - 1].compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)));
    expect(order).toBe(true);
    await clickLobbyOption(page, 'button[data-race-mode="custom"]');
    for (const selector of ['#lobby-modes-toggle', '#rules-restore', '#start-button']) {
      const box = await page.locator(selector).boundingBox();
      expect(box.height, selector).toBeGreaterThanOrEqual(viewport.width < 600 ? 36 : 34);
    }
    await expect(page.locator('#rules-restore')).toHaveCSS('min-height', '44px');
  });
}

test('Restore defaults is available only in modes with editable rules, on desktop and phone', async ({ page }) => {
  test.setTimeout(ciTimeout(120_000));
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await closeMusicPrompt(page);
    const restore = page.locator('#rules-restore');
    await expect(restore).toBeHidden();
    for (const [mode, visible] of [
      ['custom', true], ['free', true], ['time', true], ['gauntlet', true],
      ['cup', true], ['stunt', true], ['checkpoint', true], ['circuit', true],
      ['elimination', false], ['endless', false], ['classic', false],
    ]) {
      await clickLobbyOption(page, `button[data-race-mode="${mode}"]`);
      await expect(restore, `Restore defaults in ${mode} at ${viewport.width}px`)[visible ? 'toBeVisible' : 'toBeHidden']();
      expect(await restore.getAttribute('hidden'), `hidden attribute in ${mode}`).toBe(visible ? null : '');
    }
  }
});

test('Restore defaults resets circuit laps as well as the existing per-mode settings', async ({ page }) => {
  await page.goto('/');
  await closeMusicPrompt(page);
  await clickLobbyOption(page, 'button[data-race-mode="circuit"]');
  await page.locator('#circuit-laps').selectOption('5', { force: true });
  await expect(page.locator('#circuit-laps')).toHaveValue('5');
  await page.locator('#rules-restore').click();
  await expect(page.locator('#circuit-laps')).toHaveValue('3');
  await expect(page.locator('#mode-rules-summary')).toContainText('3');
});

test('rules row summarises, explains eligibility and restores defaults with real clicks', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await closeMusicPrompt(page);
  await expect(page.locator('#mode-rules-summary')).toContainText('7 AI');
  await expect(page.locator('#mode-eligibility')).toHaveText('Counts for records, medals and unlocks');
  await clickLobbyOption(page, 'button[data-race-mode="free"]');
  await expect(page.locator('#mode-eligibility')).toHaveText('Practice: no results are saved');
  await clickLobbyOption(page, 'button[data-race-mode="stunt"]');
  await expect(page.locator('#mode-rules-summary')).toContainText('Solo run');
  await expect(page.locator('#mode-conflicts')).toContainText('Ghost replay');

  const before = await snapshot(page);
  await clickLobbyOption(page, 'button[data-race-mode="custom"]');
  await page.locator('#race-mode-rules > summary').click();
  const rivals = page.locator('[data-race-rule="rivals"] + .custom-select');
  await rivals.getByRole('combobox').click();
  await rivals.getByRole('option', { name: '0', exact: true }).click();
  await expect(page.locator('#mode-rules-summary')).toContainText('0 AI');
  await expect(page.locator('#mode-conflicts')).toHaveText('No AI opponents, so difficulty has no effect');
  await expect(page.locator('[data-race-rule="difficulty"]')).toBeDisabled();
  await page.locator('[data-race-preset="traffic"]').click();
  await page.locator('#rules-restore').click();
  await expect(page.locator('#mode-rules-summary')).toContainText('7 AI');
  await expect(page.locator('#mode-conflicts')).toBeHidden();
  await expect(page.locator('[data-race-rule="difficulty"]')).toBeEnabled();
  expect(await snapshot(page), 'presets and Restore defaults never write progress, history or controls').toEqual(before);
  expect(errors).toEqual([]);
});

test('switching language live re-renders the rules row without changing mode or track ids', async ({ page }) => {
  await page.goto('/');
  await closeMusicPrompt(page);
  await clickLobbyOption(page, 'button[data-race-mode="time"]');
  await page.locator('#locale-select').selectOption('zh-TW', { force: true }); // the drawn custom select mirrors this native one, as in i18n-browser.spec.js
  await expect(page.locator('#mode-rules-summary')).toContainText('單人挑戰');
  await expect(page.locator('#race-rules-step')).toHaveText('3 · 規則');
  await expect(page.locator('#lobby-tracks-toggle > span').first()).toHaveText('選擇賽道');
  await expect(page.locator('button[data-race-mode="time"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#locale-select').selectOption('en', { force: true });
  await expect(page.locator('#mode-rules-summary')).toContainText('Solo run');
});

test('keyboard alone can pick a mode, a track, restore rules and start', async ({ page }) => {
  await page.goto('/');
  await closeMusicPrompt(page);
  const modes = page.locator('#lobby-modes-toggle');
  await modes.focus();
  await page.keyboard.press('ArrowDown');
  await expect(modes).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('button[data-race-mode="classic"]')).toBeFocused();
  for (const mode of ['endless', 'elimination', 'custom']) {
    await page.keyboard.press('Tab');
    await expect(page.locator(`button[data-race-mode="${mode}"]`)).toBeFocused();
  }
  await page.keyboard.press('Enter');
  await expect(page.locator('button[data-race-mode="custom"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#mode-gallery-done').press('Enter');
  await expect(modes).toBeFocused();
  await page.locator('#lobby-tracks-toggle').press('Enter');
  await expect(page.locator('[data-track="coast"]')).toBeFocused();
  await page.locator('#track-choose-confirm').press('Enter');
  await expect(page.locator('#track-chooser')).toBeHidden();
  await expect(page.locator('#lobby-tracks-toggle')).toHaveAttribute('aria-expanded', 'false');
  await page.locator('#rules-restore').focus();
  await expect(page.locator('#rules-restore')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#mode-rules-summary')).toContainText('7 AI');
  await page.locator('#start-button').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#intro')).toBeHidden({ timeout: ciTimeout(8000) });
});

test('unsupported combinations are explained in the rules row, in English and zh-TW', async ({ page }) => {
  await page.goto('/');
  await closeMusicPrompt(page);
  await clickLobbyOption(page, 'button[data-race-mode="circuit"]');
  await expect(page.locator('#mode-conflicts')).toContainText('Laps run only on Harbor Circuit');
  await clickLobbyOption(page, 'button[data-race-mode="elimination"]');
  await expect(page.locator('#mode-conflicts')).toContainText('Elimination always races 7 AI opponents');
  await page.locator('#locale-select').selectOption('zh-TW', { force: true });
  await expect(page.locator('#mode-conflicts')).toContainText('淘汰賽固定與 7 名 AI 對手競速');
  await clickLobbyOption(page, 'button[data-race-mode="circuit"]');
  await expect(page.locator('#mode-conflicts')).toContainText('圈數只適用於港灣環道');
  await clickLobbyOption(page, 'button[data-race-mode="classic"]');
  await expect(page.locator('#mode-conflicts')).toBeHidden();
});

// WCAG relative luminance contrast of an element's text against the panel behind it (alpha composited over the dark scene).
const contrast = (page, selector) => page.locator(selector).evaluate(el => {
  const rgb = s => (s.match(/[\d.]+/g) || []).map(Number);
  const lum = ([r, g, b]) => [r, g, b].map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; })
    .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  let node = el, bg = null;
  while (node && !bg) { const c = rgb(getComputedStyle(node).backgroundColor); if (c.length === 4 ? c[3] > 0 : c.length === 3) bg = c; node = node.parentElement; }
  const [r, g, b, a = 1] = bg ?? [0, 0, 0, 0];
  const behind = [0, 9, 22]; // darkest scene tone under the translucent panel
  const panel = [r, g, b].map((v, i) => v * a + behind[i] * (1 - a));
  const [l1, l2] = [lum(rgb(getComputedStyle(el).color)), lum(panel)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
});

test('setup controls show a visible keyboard focus ring and readable contrast', async ({ page }) => {
  await page.goto('/');
  await closeMusicPrompt(page);
  await clickLobbyOption(page, 'button[data-race-mode="time"]');
  for (const selector of ['#race-rules-step', '#mode-rules-summary', '#mode-eligibility']) expect(await contrast(page, selector), selector).toBeGreaterThanOrEqual(4.5);
  await clickLobbyOption(page, 'button[data-race-mode="elimination"]');
  expect(await contrast(page, '#mode-conflicts'), '#mode-conflicts').toBeGreaterThanOrEqual(4.5);
  await clickLobbyOption(page, 'button[data-race-mode="custom"]');
  for (const [from, to] of [['button[data-race-mode="classic"]', 'button[data-race-mode="endless"]'], ['#rules-restore', null]]) {
    if (to) await openLobbyModes(page); else await closeLobbyModes(page);
    await page.locator(from).focus();
    if (to) {
      await page.keyboard.press('Tab');
    } else {
      // Closing the menu by mouse leaves pointer modality active; actually tab
      // back onto Restore so this checks its keyboard indicator, not click focus.
      await page.keyboard.press('Shift+Tab');
      await page.keyboard.press('Tab');
    }
    await expect(page.locator(to ?? from)).toBeFocused();
    const ring = await page.evaluate(() => {
      const target = document.activeElement;
      const style = getComputedStyle(target), face = getComputedStyle(target, '::after');
      const faceRing = face.content !== 'none' && face.display !== 'none' && face.visibility === 'visible'
        && face.boxShadow.includes('inset') && face.boxShadow.includes('rgb(212, 247, 255)');
      return { outline: style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0,
        shadow: style.boxShadow !== 'none' || faceRing, visible: target.matches(':focus-visible') };
    });
    expect(ring.visible, `${to ?? from} reached by keyboard`).toBe(true);
    expect(ring.outline || ring.shadow, `${to ?? from} focus ring`).toBe(true);
  }
});

for (const [name, viewport, safe] of [['phone notch', { width: 390, height: 844 }, { top: 59, right: 0, bottom: 34, left: 0 }],
  ['landscape notch', { width: 844, height: 390 }, { top: 0, right: 47, bottom: 21, left: 47 }]]) {
  test.describe(name, () => {
  test.use({ viewport, hasTouch: true });
  test(`${name}: mode tabs, rules row and Start stay inside the safe area and work by touch`, async ({ page }) => {
    await page.goto('/');
    await closeMusicPrompt(page);
    await page.evaluate(values => { for (const [side, value] of Object.entries(values)) document.documentElement.style.setProperty(`--safe-${side}`, `${value}px`); }, safe);
    await openLobbyModes(page, 'tap');
    const card = await page.locator('button[data-race-mode="classic"]').boundingBox();
    expect(card.x).toBeGreaterThanOrEqual(safe.left);
    expect(card.x + card.width).toBeLessThanOrEqual(viewport.width - safe.right);
    await clickLobbyOption(page, 'button[data-race-mode="custom"]', 'tap');
    for (const selector of ['#rules-restore', '#start-button']) {
      await page.locator(selector).scrollIntoViewIfNeeded();
      const box = await page.locator(selector).boundingBox();
      expect(box.x, `${selector} left`).toBeGreaterThanOrEqual(safe.left);
      expect(box.x + box.width, `${selector} right`).toBeLessThanOrEqual(viewport.width - safe.right);
    }
    await clickLobbyOption(page, 'button[data-race-mode="stunt"]', 'tap');
    await expect(page.locator('button[data-race-mode="stunt"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#mode-rules-summary')).toContainText('Solo run');
  });
  });
}

test('reduced motion: the setup flow works with no running intro animation', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await closeMusicPrompt(page);
  await clickLobbyOption(page, 'button[data-race-mode="custom"]');
  await page.locator('#rules-restore').click();
  await expect(page.locator('#mode-rules-summary')).toContainText('7 AI');
  const running = await page.locator('#race-rules-row').evaluate(el => el.getAnimations({ subtree: true }).filter(a => a.playState === 'running').length);
  expect(running).toBe(0);
});

test('returning home by reload (the brand link) keeps the mode the player raced, like the track', async ({ page }) => {
  await page.goto('/');
  await closeMusicPrompt(page);
  await page.evaluate(() => localStorage.setItem('skyline-rush-guide-seen', '1')); // skip the first-Start practice
  await page.reload();
  await closeMusicPrompt(page);
  await clickLobbyOption(page, 'button[data-race-mode="stunt"]');
  await clickLobbyOption(page, '[data-track="coast"]');
  await page.locator('#start-button').click();
  await expect(page.locator('#intro')).toBeHidden({ timeout: ciTimeout(8000) });
  await page.goto('/'); // what the brand link does
  await closeMusicPrompt(page);
  await expect(page.locator('button[data-race-mode="stunt"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#mode-rules-summary')).toContainText('Solo run');
});

// The rules row sits above Start, so its dropdowns open over the Start row and the Daily card: every option must
// be the topmost element where the player clicks it (a blurred panel is its own stacking context).
for (const [name, viewport] of [['desktop', { width: 1440, height: 900 }], ['landscape', { width: 844, height: 390 }], ['phone', { width: 390, height: 844 }]]) {
  test(`every rules-row dropdown option is clickable above Start (${name})`, async ({ page }) => {
    test.setTimeout(ciTimeout(60000));
    await page.setViewportSize(viewport);
    await page.goto('/');
    await closeMusicPrompt(page);
    await openLobbyModes(page);
    let checked = 0;
    for (const mode of ['circuit', 'custom', 'time', 'gauntlet']) {
      await clickLobbyOption(page, `button[data-race-mode="${mode}"]`);
      for (const summary of await page.locator('#race-rules-row details:not([open]) > summary').filter({ visible: true }).all()) await summary.click();
      for (const combobox of await page.locator('#race-rules-row .custom-select [role="combobox"]').filter({ visible: true }).all()) {
        await combobox.scrollIntoViewIfNeeded();
        await combobox.click();
        const covered = await page.evaluate(() => [...document.querySelectorAll('#race-rules-row .custom-select [role="listbox"]:not([hidden]) [role="option"]')].flatMap(option => {
          option.scrollIntoView({ block: 'nearest' });
          const r = option.getBoundingClientRect(), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          return option.contains(hit) ? [] : [`${option.textContent} under ${hit?.id || hit?.className || hit?.tagName}`];
        }));
        expect(covered, `${mode}: ${await combobox.getAttribute('aria-labelledby') ?? 'dropdown'}`).toEqual([]);
        checked++;
        await page.keyboard.press('Escape');
      }
    }
    expect(checked, 'rules dropdowns checked').toBeGreaterThan(3);
  });
}

// 1494: Comfort mode lives in the VFX panel beside the setup flow; it must be reachable and toggle by every input
// without disturbing the chosen mode.
const comfortOn = page => page.evaluate(() => ({ body: document.body.classList.contains('vfx-comfort'),
  stored: JSON.parse(localStorage.getItem('skyline-rush-vfx') || '{}').comfortable === true }));

test('keyboard alone opens the visual panel, reaches Comfort mode and toggles it, keeping the chosen mode', async ({ page }) => {
  await page.goto('/');
  await closeMusicPrompt(page);
  const modesToggle = page.locator('#lobby-modes-toggle');
  await modesToggle.focus();
  await page.keyboard.press('Enter');
  const custom = page.locator('button[data-race-mode="custom"]');
  await expect(custom).toBeVisible();
  await custom.focus();
  await page.keyboard.press('Enter');
  await page.locator('#mode-gallery-done').press('Enter');
  await expect(modesToggle).toBeFocused();
  await page.locator('#settings-button').focus();
  await page.keyboard.press('Enter');
  await page.locator('[data-settings-section="display"]').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#settings-display')).toBeVisible();
  let reached = false;
  for (let i = 0; i < 20 && !reached; i++) {
    await page.keyboard.press('Tab');
    reached = await page.evaluate(() => document.activeElement?.matches('[data-vfx="comfortable"]') ?? false);
  }
  expect(reached, 'Comfort mode is in the Tab order of the open panel').toBe(true);
  expect(await page.evaluate(() => document.activeElement.matches(':focus-visible'))).toBe(true);
  await page.keyboard.press('Space');
  await expect(page.locator('[data-vfx="comfortable"]')).toBeChecked();
  expect(await comfortOn(page)).toEqual({ body: true, stored: true });
  await page.keyboard.press('Space');
  expect(await comfortOn(page)).toEqual({ body: false, stored: false });
  await expect(page.locator('button[data-race-mode="custom"]')).toHaveAttribute('aria-pressed', 'true');
});

for (const [name, viewport, touch] of [['pointer', { width: 1440, height: 900 }, false], ['touch', { width: 390, height: 844 }, true]]) {
  test.describe(`Comfort mode by ${name}`, () => {
    test.use({ viewport, hasTouch: touch });
    test(`${name}: Comfort mode is a full-size target that toggles on and off from the setup screen`, async ({ page }) => {
      await page.goto('/');
      await closeMusicPrompt(page);
      const press = locator => touch ? locator.tap() : locator.click();
      await clickLobbyOption(page, 'button[data-race-mode="time"]', touch ? 'tap' : 'click'); // phones keep the mode list behind the Mode dropdown
      await press(page.locator('#settings-button'));
      await press(page.locator('[data-settings-section="display"]'));
      const row = page.locator('label:has(> [data-vfx="comfortable"])');
      await row.scrollIntoViewIfNeeded();
      const box = await row.boundingBox();
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
      await press(row.locator('span'));
      await expect(page.locator('[data-vfx="comfortable"]')).toBeChecked();
      expect(await comfortOn(page)).toEqual({ body: true, stored: true });
      await press(row.locator('span'));
      await expect(page.locator('[data-vfx="comfortable"]')).not.toBeChecked();
      expect(await comfortOn(page)).toEqual({ body: false, stored: false });
      await expect(page.locator('button[data-race-mode="time"]')).toHaveAttribute('aria-pressed', 'true');
    });
  });
}
