import { test, expect, gotoHome } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';
import { openLobbyModes } from './helpers/home-lobby.js';

test.use({ viewport: { width: 1440, height: 900 }, hasTouch: false });
test('desktop separates the real mode gallery from its live Home hero', async ({ page }, info) => {
  test.setTimeout(ciTimeout(90_000));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await gotoHome(page);
  const toggle = page.locator('#lobby-modes-toggle');
  const gallery = page.locator('#lobby-mode-options');
  const start = page.locator('#start-button');
  const dock = await start.boundingBox();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(gallery).toBeHidden({ timeout: ciTimeout(3_000) });
  expect(await page.evaluate(() => performance.getEntriesByType('resource').filter(entry =>
    /\/featured-(classic|time|elimination)@3x\.webp$/.test(entry.name)).length), 'closed gallery does not download featured art').toBe(0);
  await openLobbyModes(page);
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(gallery).toBeVisible();
  const heading = gallery.getByRole('heading', { name: 'Choose a game mode' });
  const back = gallery.getByRole('button', { name: 'Back to Home' });
  const description = gallery.locator('#mode-gallery-description');
  await expect(heading).toBeVisible();
  await expect(description).toBeVisible();
  const classicDescription = await description.textContent();
  expect(classicDescription.length).toBeGreaterThan(20);
  const panel = await gallery.boundingBox();
  const lead = ['classic', 'endless', 'elimination'];
  expect(await gallery.locator('button[data-race-mode]').evaluateAll(buttons => buttons.slice(0, 3).map(button => button.dataset.raceMode))).toEqual(lead);
  const [classic, featuredEndless, elimination] = await Promise.all(lead.map(mode =>
    gallery.locator(`button[data-race-mode="${mode}"]`).boundingBox()));
  expect(panel.width).toBeGreaterThanOrEqual(1135);
  expect(panel.x).toBeLessThan(270);
  expect(panel.y).toBe(0);
  expect(panel.height).toBe(900);
  expect(classic.height).toBeGreaterThanOrEqual(330);
  expect(classic.width).toBeGreaterThanOrEqual(300);
  expect(featuredEndless.x).toBeGreaterThan(classic.x);
  expect(elimination.x).toBeGreaterThan(featuredEndless.x);
  expect(elimination.y).toEqual(classic.y);
  for (const mode of lead) {
    const tile = gallery.locator(`button[data-race-mode="${mode}"]`);
    expect(await tile.evaluate(async (button, modeId) => {
      const layer = getComputedStyle(button, '::after');
      if (!layer.clipPath.startsWith('polygon(') || layer.pointerEvents !== 'none') return null;
      const background = layer.backgroundImage;
      const imageUrl = [...background.matchAll(/url\("([^"]+)"\)/g)].find(match => match[1].endsWith(`featured-${modeId}@3x.webp`))?.[1];
      if (!imageUrl) return null;
      const image = new Image();
      image.src = imageUrl;
      await image.decode();
      return [image.naturalWidth, image.naturalHeight];
    }, mode === 'endless' ? 'time' : mode)).toEqual([1200, 900]);
  }
  await gallery.screenshot({ path: info.outputPath('desktop-mode-gallery.png'), scale: 'css' });
  await gallery.locator('button[data-race-mode="classic"]').focus();
  await page.keyboard.press('ArrowRight');
  await expect(gallery.locator('button[data-race-mode="endless"]')).toBeFocused();
  await expect(gallery.locator('button[data-race-mode="classic"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(gallery.locator('button[data-race-mode]')).toHaveCount(12);
  expect(await start.evaluate(el => Boolean(el.closest('[inert]')))).toBe(true);
  await gallery.locator('button[data-race-mode="time"]').click();
  await expect(gallery.locator('button[data-race-mode="time"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(description).not.toHaveText(classicDescription);
  await back.click();
  await expect(gallery).toBeHidden();
  await expect(toggle).toBeFocused();
  await expect(start).toBeInViewport({ ratio: 1 });
  expect(await start.boundingBox()).toEqual(dock);
  await toggle.press('ArrowDown');
  await expect(gallery.locator('button[data-race-mode="time"]')).toBeFocused();
  await back.click();
  await expect(gallery).toBeHidden();
  await page.locator('#lobby-tracks-toggle').click();
  await expect(page.locator('#track-chooser')).toBeVisible();
  await expect(gallery).toBeHidden();
});

test('Traditional Chinese gallery title and summary use the current locale and Escape returns focus', async ({ page }, info) => {
  test.setTimeout(ciTimeout(90_000));
  await page.addInitScript(() => localStorage.setItem('skyline-rush-locale', 'zh-TW'));
  await gotoHome(page);
  await openLobbyModes(page);
  const gallery = page.locator('#lobby-mode-options');
  await expect(gallery.getByRole('heading', { name: '選擇遊戲模式' })).toBeVisible();
  await expect(gallery.locator('#mode-gallery-description')).toHaveText(/[\u4e00-\u9fff]/);
  await gallery.screenshot({ path: info.outputPath('desktop-mode-gallery-zh-TW.png'), scale: 'css' });
  await gallery.getByRole('button', { name: '返回首頁' }).focus();
  await page.keyboard.press('Escape');
  await expect(gallery).toBeHidden();
  await expect(page.locator('#lobby-modes-toggle')).toBeFocused();
});

test('wide gallery yields to the compact and forced-colors layouts', async ({ page }) => {
  test.setTimeout(ciTimeout(90_000));
  await gotoHome(page);
  await openLobbyModes(page);
  const gallery = page.locator('#lobby-mode-options');
  const classic = gallery.locator('button[data-race-mode="classic"]');
  await expect.poll(async () => (await classic.boundingBox())?.height).toBeGreaterThanOrEqual(330);
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect.poll(async () => (await classic.boundingBox())?.height).toBeLessThan(330);
  await expect(gallery.locator('button[data-race-mode]')).toHaveCount(12);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ forcedColors: 'active' });
  expect(await classic.evaluate(el => getComputedStyle(el, '::after').display)).toBe('none');
  await gallery.locator('button[data-race-mode="eventlab"]').focus();
  await expect(gallery.locator('button[data-race-mode="eventlab"]')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('#lobby-modes-toggle')).toBeFocused();
});

for (const { width, height, locale } of [
  { width: 1440, height: 900, locale: 'en' },
  { width: 1920, height: 1080, locale: 'zh-TW' },
]) {
  test(`amber selection and keyboard focus remain distinct at ${width}`, async ({ page }, info) => {
    test.setTimeout(ciTimeout(90_000));
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript(lang => localStorage.setItem('skyline-rush-locale', lang), locale);
    await gotoHome(page);
    await openLobbyModes(page);
    const gallery = page.locator('#lobby-mode-options');
    const start = page.locator('#start-button');
    const classic = gallery.locator('button[data-race-mode="classic"]');
    const featuredEndless = gallery.locator('button[data-race-mode="endless"][data-mode-plate="time"]');
    const custom = gallery.locator('button[data-race-mode="custom"]');
    const inset = tile => tile.evaluate(el => getComputedStyle(el, '::after').inset);
    const rects = () => Promise.all([classic, featuredEndless, start].map(el => el.boundingBox()));
    await expect(classic).toHaveAttribute('aria-pressed', 'true');
    expect(await inset(classic), 'only the selected feature receives the thicker amber plate').toBe('3px');
    expect(await inset(featuredEndless)).toBe('2px');
    const stable = await rects();
    await classic.focus();
    await page.keyboard.press('ArrowRight');
    await expect(featuredEndless).toBeFocused();
    // The approved focus ring is inside the angled face, independent of selection.
    await expect.poll(() => featuredEndless.evaluate(el => getComputedStyle(el, '::after').boxShadow)).toContain('inset');
    await expect(featuredEndless).toHaveCSS('outline-style', 'none');
    await expect(featuredEndless).toHaveAttribute('aria-pressed', 'false');
    expect(await inset(classic)).toBe('3px');
    expect(await inset(featuredEndless)).toBe('2px');
    if (process.env.MOTORSPORT_VISUAL) await gallery.screenshot({ path: info.outputPath('classic-selected-endless-focused.png'), scale: 'css' });
    await featuredEndless.press('Enter');
    await expect(featuredEndless).toHaveAttribute('aria-pressed', 'true');
    expect(await inset(featuredEndless)).toBe('3px');
    expect(await inset(classic)).toBe('2px');
    expect(await rects()).toEqual(stable);
    if (process.env.MOTORSPORT_VISUAL) await gallery.screenshot({ path: info.outputPath('endless-selected.png'), scale: 'css' });
    await custom.click();
    await expect(custom).toHaveAttribute('aria-pressed', 'true');
    expect(await inset(featuredEndless)).toBe('2px');
    expect(await inset(custom)).not.toBe('3px');
    await expect(gallery.locator('button[data-race-mode]')).toHaveCount(12);
    expect(await start.evaluate(el => Boolean(el.closest('[inert]')))).toBe(true);
    await page.emulateMedia({ forcedColors: 'active' });
    await expect(custom).toBeVisible();
    expect(await inset(featuredEndless)).not.toBe('3px');
    await page.keyboard.press('Escape');
    await expect(gallery).toBeHidden();
    await expect(page.locator('#lobby-modes-toggle')).toBeFocused();
  });
}
