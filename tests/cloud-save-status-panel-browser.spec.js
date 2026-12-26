import { test as base } from './helpers/gameplay-browser.js';
import { createServer } from 'vite';
import { fileURLToPath } from 'node:url';
import { expect, waitForHome } from './helpers/test.js';
import { selectLocale } from './helpers/locale-browser.js';
import { ciTimeout } from './helpers/ci.js';
import { expectNativeActionArt } from './helpers/native-action-art.js';

const test = base.extend({
  gameplayURL: [async ({}, use) => {
    const root = fileURLToPath(new URL('../', import.meta.url));
    const server = await createServer({ root, server: { host: '127.0.0.1', port: 0, hmr: false, watch: null } });
    try {
      await server.listen();
      await use(server.resolvedUrls.local[0]);
    } finally { await server.close(); }
  }, { scope: 'worker' }],
});

const services = `
let observer;
let finishSave;
window.cloudFixture = {
  get pending() { return !!finishSave; },
  complete() { const finish = finishSave; finishSave = undefined; finish(true); },
  fail() { const finish = finishSave; finishSave = undefined; finish(false); }
};
export function watchCloudUser(onUser) { observer = onUser; queueMicrotask(() => onUser(null)); }
export const prepareCloudSignIn = async () => {};
export async function signInToCloud() {
  observer({uid:'status-test-user',email:'status-test@example.test',displayName:'Test Driver',photoURL:window.cloudPhotoURL});
}
export async function signOutOfCloud() { observer(null); }
export async function syncGoogleAccountDetails() { return true; }
export async function deleteCloudProgress() { throw new Error('This test must not delete anything'); }
export async function syncCloudProgress(progress) {
  return new Promise((resolve,reject) => {
    finishSave = ok => ok ? resolve(progress()) : reject(new Error('deliberate cloud failure'));
  });
}
`;
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    // The real app already supports a non-WebGL fallback; the cloud dialog is DOM UI.
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
      return kind.startsWith('webgl') ? null : getContext.call(this, kind, ...args);
    };
  });
  await page.route(url => url.pathname === '/src/cloud-save.ts', route =>
    route.fulfill({ contentType: 'text/javascript', body: services }));
});
const entry = page => page.locator('#cloud-open');
const panel = page => page.locator('#history-panel-cloud');
const badge = page => panel(page).locator('#cloud-status-title');

test('the existing Cloud entry leads with real save state and a next action', async ({ gameplayPage: page }, info) => {
  test.setTimeout(ciTimeout(55_000));
  await waitForHome(page);
  await entry(page).click();
  const sheet = panel(page);
  const sync = sheet.locator('#cloud-sync-now');
  const status = sheet.locator('#cloud-status');
  await expect(badge(page)).toHaveText('Not backed up');
  await expect(sheet.locator('#cloud-login')).toBeFocused();
  await expect(sync).toBeHidden();
  await sheet.locator('#cloud-login').click();
  await expect(badge(page)).toHaveText('Syncing');
  await expect(status).toHaveAttribute('aria-busy', 'true');
  await expect(sync).toHaveText('Syncing…');
  await expect(sync).toBeDisabled();
  await expect.poll(() => page.evaluate(() => window.cloudFixture.pending)).toBe(true);
  await page.evaluate(() => window.cloudFixture.complete());
  await expect(badge(page)).toHaveText('Backed up');
  await expect(sheet.locator('#cloud-last-sync')).toHaveText(/Last synced:/);
  await sync.click();
  await expect(badge(page)).toHaveText('Syncing');
  await expect.poll(() => page.evaluate(() => window.cloudFixture.pending)).toBe(true);
  await page.evaluate(() => window.cloudFixture.fail());
  await expect(badge(page)).toHaveText('Backup failed');
  await expect(sync).toHaveText('Retry sync');
  await expect(sync).toBeEnabled();
  await expectNativeActionArt(sync, 'sync', 18);
  if (process.env.MOTORSPORT_VISUAL) await page.locator('#history-screen').screenshot({ path: info.outputPath('desktop-cloud-retry.png') });
  await expect(sheet.locator('#cloud-last-sync')).toHaveText(/Last synced:/);
  await page.emulateMedia({ forcedColors: 'active' });
  await expect(sync.locator('[data-art-icon]')).toBeHidden();
  await expect(sync).toHaveAccessibleName('Retry sync');
  await sync.click();
  await expect(badge(page)).toHaveText('Syncing');
  await expect.poll(() => page.evaluate(() => window.cloudFixture.pending)).toBe(true);
  await page.evaluate(() => window.cloudFixture.complete());
  await expect(badge(page)).toHaveText('Backed up');
  const danger = sheet.locator('#cloud-danger');
  await expect(danger.getByRole('button', { name: 'Delete race progress' })).toBeVisible();
  await danger.getByRole('button').click();
  await expect(page.locator('#confirm-body')).toContainText('does not delete your Google sign-in account');
  await page.locator('#confirm-cancel').click();
  await sheet.locator('#cloud-logout').click();
  await expect(badge(page)).toHaveText('Not backed up');
  await expect(sheet.locator('#cloud-delete')).toBeHidden();
  await expect(sheet.locator('#cloud-login')).toBeVisible();
  await page.locator('#history-close').click();
  await expect(entry(page)).toBeFocused();
});

for (const [width, height] of [[320, 568], [844, 390]]) test.describe(`compact cloud save ${width}×${height}`, () => {
  test.use({ viewport: { width, height }, hasTouch: true, isMobile: true });
  test('traditional Chinese cloud actions fit inside the phone panel', async ({ gameplayPage: page }, info) => {
    test.setTimeout(ciTimeout(45_000));
    await waitForHome(page);
    await selectLocale(page, 'zh-TW');
    await entry(page).click();
    const sheet = panel(page);
    await expect(badge(page)).toHaveText('尚未備份');
    await expect(sheet.locator('#cloud-login')).toHaveAccessibleName('使用 Google 登入');
    const targets = sheet.locator('#cloud-login, #cloud-export, #cloud-import');
    for (const action of await targets.all()) {
      await expect(action).toBeVisible();
      const box = await action.boundingBox();
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
    }
    const sync = sheet.locator('#cloud-sync-now');
    await expect(sync).toBeHidden();
    await sheet.locator('#cloud-login').tap();
    await expect.poll(() => page.evaluate(() => window.cloudFixture.pending)).toBe(true);
    await page.evaluate(() => window.cloudFixture.complete());
    await expect(sync).toBeEnabled();
    await expectNativeActionArt(sync, 'sync', 18);
    if (process.env.MOTORSPORT_VISUAL) await page.locator('#history-screen').screenshot({ path: info.outputPath('mobile-cloud-zh.png') });
  });
});

const box = locator => locator.evaluate(element => {
  const { x, y, width, height } = element.getBoundingClientRect();
  return { x, y, width, height };
});
// The pointer target through the middle of the button, including its invisible extension.
const hitArea = locator => locator.evaluate(element => {
  const { x, y, width, height } = element.getBoundingClientRect(), cx = x + width / 2, cy = y + height / 2;
  const run = (dx, dy) => { let n = 0; while (n < 200 && element.contains(document.elementFromPoint(cx + dx * n, cy + dy * n))) n += .5; return n; };
  return { width: run(-1, 0) + run(1, 0), height: run(0, -1) + run(0, 1) };
});
for (const viewport of [{ width: 1440, height: 900 }, { width: 320, height: 568 }, { width: 844, height: 390 }]) {
  test(`signed in, the Home cloud entry is the round account avatar at ${viewport.width}x${viewport.height}`, async ({ gameplayPage: page }, info) => {
    test.setTimeout(ciTimeout(90_000));
    await page.setViewportSize(viewport);
    const photo = 'https://avatar.example.test/driver.svg';
    await page.route(photo, route => route.fulfill({ contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"><rect width="96" height="96" fill="#e0567a"/></svg>' }));
    await page.evaluate(url => { window.cloudPhotoURL = url; }, photo);
    await waitForHome(page);
    const chip = entry(page), avatar = chip.locator('img.cloud-avatar');
    await expect(avatar).toHaveCount(0);
    const before = await box(chip), reachBefore = await hitArea(chip);
    await chip.click();
    await panel(page).locator('#cloud-login').click();
    await page.locator('#history-close').click();
    await expect(page.locator('#history-screen')).toBeHidden(); // It covers the button until it has slid out.

    await expect(avatar).toBeVisible();
    await expect.poll(() => avatar.evaluate(image => image.naturalWidth)).toBeGreaterThan(0);
    await expect(chip).toHaveAccessibleName('Cloud save');
    const after = await box(chip), face = await box(avatar);
    expect(Math.abs(after.x - before.x), 'the avatar keeps the start of the original slot').toBeLessThanOrEqual(1);
    expect(Math.abs(after.y + after.height / 2 - before.y - before.height / 2)).toBeLessThanOrEqual(1);
    expect(Math.abs(face.width - face.height), 'round, not oval').toBeLessThanOrEqual(.5);
    expect(await avatar.evaluate(image => getComputedStyle(image).borderRadius)).toBe('50%');
    const reach = await hitArea(chip);
    expect(reach.width, 'the smaller face keeps a 44px wide target').toBeGreaterThanOrEqual(44);
    expect(reach.height, 'no shorter than the text chip it replaces').toBeGreaterThanOrEqual(Math.min(44, reachBefore.height));
    await page.screenshot({ path: info.outputPath('home-avatar.png') });

    await avatar.dispatchEvent('error');
    await expect(avatar).toHaveCount(0);
    await expect(chip.locator('.cloud-avatar-fallback')).toBeVisible();
    await chip.click();
    await panel(page).locator('#cloud-logout').click();
    await page.locator('#history-close').click();
    await expect(page.locator('#history-screen')).toBeHidden(); // It fades out first, still covering Home.
    await expect(chip.locator('.cloud-avatar-fallback')).toHaveCount(0);
    expect((await box(chip)).width).toBeCloseTo(before.width, 0);
  });
}
