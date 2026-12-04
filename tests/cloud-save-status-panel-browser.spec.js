import { test as base } from './helpers/gameplay-browser.js';
import { createServer } from 'vite';
import { fileURLToPath } from 'node:url';
import { expect, waitForHome } from './helpers/test.js';
import { selectLocale } from './helpers/locale-browser.js';
import { ciTimeout } from './helpers/ci.js';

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
export async function signInToCloud() {
  observer({uid:'status-test-user',email:'status-test@example.test',displayName:'Test Driver'});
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
  if (process.env.MOTORSPORT_VISUAL) await page.locator('#history-screen').screenshot({ path: info.outputPath('desktop-cloud-retry.png') });
  await expect(sheet.locator('#cloud-last-sync')).toHaveText(/Last synced:/);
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

test.describe('compact cloud save', () => {
  test.use({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true });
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
      expect(box.x + box.width).toBeLessThanOrEqual(320);
    }
    await expect(sheet.locator('#cloud-sync-now')).toBeHidden();
    if (process.env.MOTORSPORT_VISUAL) await page.locator('#history-screen').screenshot({ path: info.outputPath('mobile-cloud-zh.png') });
  });
});
