import { expect } from '@playwright/test';
import { test } from './helpers/gameplay-browser.js';
import { ciTimeout } from './helpers/ci.js';

test.use({ startupSeen: false, cinematicSeen: false, whatsNewSeen: null, lowGraphics: false });

const nextVersion = '99.0.0';
const seenKey = 'skyline-rush-opening-v1';
const enter = page => page.getByRole('button', { name: 'Enter game', exact: true });
const notes = page => page.locator('#whats-new-screen');
const opening = page => page.locator('#cinematic-opening[open]');
const notesRecord = page => page.evaluate(() => localStorage.getItem('skyline-rush-whats-new-seen-v1'));

async function usePublishedNotesFixture(page) {
  // Exercise the normal release binding of the next authored draft, without mutating package.json or the real release.
  await page.route(url => url.pathname === '/src/release-notes.ts', async route => {
    const response = await route.fetch(), body = await response.text();
    const current = /const\s*\{\s*version\s*\}\s*=\s*packageMeta\s*;/;
    const draft = 'resolveUpcoming(WRITTEN_NOTES, version)';
    expect(body).toMatch(current);
    expect(body).toContain(draft);
    const fixture = `[{ ...WRITTEN_NOTES[0], version: UPCOMING },
      ...WRITTEN_NOTES.filter(entry => entry.version !== UPCOMING)]`;
    await route.fulfill({
      response,
      body: body.replace(current, `const version = "${nextVersion}";`).replace(draft, `resolveUpcoming(${fixture}, version)`),
    });
  });
  await page.addInitScript(() => {
    localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'medium', enabled: true, comfortable: false }));
    localStorage.setItem('skyline-rush-music', 'off');
  });
}

async function expectReadyNotes(page) {
  await expect(notes(page)).toBeVisible({ timeout: ciTimeout(15_000) });
  await expect(notes(page).getByRole('tab').first()).toHaveAttribute('data-version', nextVersion);
  await expect(page.locator('body')).toHaveAttribute('data-phase', 'ready');
  await expect.poll(() => notesRecord(page)).toContain(nextVersion);
}

test('a first visitor sees the live film before the unread published release and can skip without starting a race', async ({ page, gameplayURL }) => {
  test.setTimeout(ciTimeout(100_000));
  await usePublishedNotesFixture(page);
  await page.goto(gameplayURL);
  await enter(page).click();
  await expect(opening(page)).toBeVisible({ timeout: ciTimeout(15_000) });
  await expect(notes(page)).toBeHidden();
  expect(await notesRecord(page)).toBeNull();
  await page.keyboard.press('Escape');
  await expect(opening(page)).toHaveCount(0);
  await expectReadyNotes(page);
  await notes(page).locator('#release-continue').click();
  await expect(notes(page)).toBeHidden();
  await expect(page.locator('#whats-new-open')).toBeFocused();
  expect(await page.evaluate(key => localStorage.getItem(key), seenKey)).toBe('1');
  await page.reload();
  await enter(page).click();
  await expect(page.locator('#start-button')).toBeFocused({ timeout: ciTimeout(25_000) });
  await expect(opening(page)).toHaveCount(0);
  await expect(notes(page)).toBeHidden();
});

for (const condition of ['returning', 'reduced motion', 'missing opening chunk']) {
  test(`${condition}: unread published notes appear without an opening film`, async ({ page, gameplayURL }) => {
    test.setTimeout(ciTimeout(90_000));
    await usePublishedNotesFixture(page);
    if (condition === 'returning') await page.addInitScript(key => localStorage.setItem(key, '1'), seenKey);
    if (condition === 'reduced motion') await page.emulateMedia({ reducedMotion: 'reduce' });
    if (condition === 'missing opening chunk') await page.route(url => url.pathname === '/src/cinematic-opening.ts', route => route.abort());
    await page.goto(gameplayURL);
    await enter(page).click();
    await expectReadyNotes(page);
    await expect(opening(page)).toHaveCount(0);
    await notes(page).locator('#release-continue').click();
    await expect(page.locator('#start-button')).toBeEnabled();
    await expect(page.locator('body')).toHaveAttribute('data-phase', 'ready');
  });
}

test('unread release waits in background and appears exactly once when the live opening film is interrupted by a hidden tab', async ({page,gameplayURL}) => {
  test.setTimeout(ciTimeout(100_000));
  await usePublishedNotesFixture(page);
  await page.goto(gameplayURL);
  await enter(page).click();
  await expect(opening(page)).toBeVisible({timeout:ciTimeout(20_000)});
  const visibility = hidden => {
    Object.defineProperty(document, 'hidden', {configurable:true,get:() => hidden});
    Object.defineProperty(document, 'visibilityState', {configurable:true,get:() => hidden ? 'hidden' : 'visible'});
    document.dispatchEvent(new Event('visibilitychange'));
  };
  await page.evaluate(visibility,true);
  await expect(opening(page)).toHaveCount(0);
  await expect(notes(page)).toBeHidden();
  expect(await notesRecord(page)).toBeNull();
  await page.evaluate(visibility,false);
  await expectReadyNotes(page);
  await notes(page).locator('#release-continue').click();
  await expect(notes(page)).toBeHidden();
  await page.evaluate(visibility,true);
  await page.evaluate(visibility,false);
  await expect.poll(() => notesRecord(page)).toContain(nextVersion);
  await expect(notes(page)).toBeHidden();
});
