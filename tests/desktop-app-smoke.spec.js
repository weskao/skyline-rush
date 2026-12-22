import { _electron } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { APP_NAME, VERSION, artifactPath } from '../scripts/desktop/artifact.mjs';
import { APP_ORIGIN } from '../desktop/app-protocol.mjs';
import { clickLobbyOption, openLobbyTracks } from './helpers/home-lobby.js';
import { expect, test, waitForHome, waitForWorldFrame } from './helpers/test.js';

// The finished DMG, opened the way a player opens it. The temporary profile keeps the owner's own saves out of reach.
const temporary = realpathSync(mkdtempSync(join(tmpdir(), 'skyline-desktop-')));
const volume = join(temporary, 'volume');
const profile = join(temporary, 'profile');
const shot = (page, name) => page.screenshot({ path: test.info().outputPath(`${name}.png`) });

test.beforeAll(() => {
  execFileSync('hdiutil', ['attach', '-nobrowse', '-readonly', '-mountpoint', volume, artifactPath('mac')], { stdio: 'ignore' });
});
test.afterAll(() => {
  execFileSync('hdiutil', ['detach', '-force', volume], { stdio: 'ignore' });
  rmSync(temporary, { recursive: true });
});

const running = [];
// A failed step leaves the app open, and an open app keeps the disk image busy.
test.afterEach(() => { for (const child of running.splice(0)) child.kill('SIGKILL'); });

async function launch() {
  const app = await _electron.launch({
    executablePath: join(volume, `${APP_NAME}.app/Contents/MacOS/${APP_NAME}`), args: [`--user-data-dir=${profile}`],
  });
  running.push(app.process());
  expect(await app.evaluate(({ app }) => app.getPath('userData'))).toBe(profile);
  const problems = [];
  const page = await app.firstWindow();
  page.on('console', message => { if (message.type() === 'error') problems.push(message.text()); });
  page.on('pageerror', error => problems.push(String(error)));
  page.on('response', response => { if (response.status() >= 400) problems.push(`${response.status()} ${response.url()}`); });
  page.on('request', request => {
    if (!/^(blob|data):/.test(request.url()) && !request.url().startsWith(`${APP_ORIGIN}/`)) problems.push(`left the app: ${request.url()}`);
  });
  return { app, page, problems };
}

test('the app inside the DMG races with no browser features, and keeps its saves', async () => {
  const first = await launch();
  const { page } = first;
  expect(await first.app.evaluate(({ app }) => [app.getName(), app.getVersion(), app.isPackaged])).toEqual([APP_NAME, VERSION, true]);
  // The opening film, tutorial offer and What's New are the web game's own flows, covered by its browser specs.
  await page.evaluate(() => {
    for (const [key, value] of [['opening-v1', '1'], ['guide-seen', '1'], ['tutorial-completed', '1'], ['whats-new-seen-v1', '999.0.0'],
      ['skip-race-prelude-v1', '1'], ['music', 'off'], ['sound', 'off']]) localStorage.setItem(`skyline-rush-${key}`, value);
    localStorage.setItem('skyline-rush-unlocked', JSON.stringify(['canyon']));
    sessionStorage.setItem('skyline-rush-startup-skip', '1');
  });
  await page.reload();
  await waitForHome(page);
  await waitForWorldFrame(page);
  expect(await page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2');
    return gl && gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER);
  })).toMatch(/Apple/);
  await shot(page, 'desktop-home');

  await page.locator('[data-open-history]').filter({ visible: true }).first().click();
  await page.locator('#history-tab-cloud').click();
  await expect(page.locator('#cloud-export')).toBeVisible();
  await expect(page.locator('#cloud-login')).toBeHidden();
  await expect(page.locator('#cloud-save-panel .cloud-summary')).toBeHidden();
  await shot(page, 'desktop-backup-files');
  // Saves stay on this computer, so the backup file is the player's only copy. The path answers the save dialog.
  const backup = join(temporary, 'backup.json');
  await first.app.evaluate(({ session }, path) => {
    globalThis.backupSaved = new Promise(resolve => session.defaultSession.once('will-download', (_event, item) => {
      item.setSavePath(path);
      item.once('done', (_done, state) => resolve([item.getFilename(), state]));
    }));
  }, backup);
  await page.locator('#cloud-export').click();
  expect(await first.app.evaluate(() => globalThis.backupSaved)).toEqual(['skyline-rush-progress.json', 'completed']);
  expect(JSON.parse(readFileSync(backup, 'utf8')).unlocked).toContain('canyon');
  await page.locator('#history-close').click();

  await openLobbyTracks(page);
  await expect(page.locator('#track-chooser [data-track="canyon"]').first()).toBeVisible();
  for (const control of ['.track-pack-action', '#track-choose-download-all', '#track-choose-pack-summary']) {
    await expect(page.locator(control).filter({ visible: true })).toHaveCount(0);
  }
  await shot(page, 'desktop-tracks');
  await clickLobbyOption(page, '[data-track="canyon"]');

  await page.locator('#start-button').click();
  await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing', { timeout: 90_000 });
  await page.waitForTimeout(4_000);
  await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing');
  await shot(page, 'desktop-race');
  expect(first.problems).toEqual([]);
  await first.app.close();

  const second = await launch();
  await waitForHome(second.page);
  expect(await second.page.evaluate(() => localStorage.getItem('skyline-rush-guide-seen'))).toBe('1');
  await second.page.locator('#startup-enter').click();
  await openLobbyTracks(second.page);
  await expect(second.page.locator('#track-chooser [data-track="canyon"][aria-current="true"]').first()).toBeVisible();
  expect(second.problems).toEqual([]);
  await second.app.close();
});
