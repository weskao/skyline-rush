import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { CATALOGS } from '../src/i18n.ts';

const repo = fileURLToPath(new URL('..', import.meta.url));
const desktopConfig = async () => (await import('../vite.desktop.config.js')).default({ command: 'build', mode: 'production' });

/** Bundles one module exactly as the desktop build resolves it, then loads the result. */
async function loadForDesktop(entry) {
  const { resolve: aliases, define } = await desktopConfig();
  const [{ output }] = await build({
    configFile: false, logLevel: 'silent', resolve: aliases, define,
    build: { write: false, copyPublicDir: false, minify: false, lib: { entry: join(repo, entry), formats: ['es'] } },
  });
  const { code } = output.find(chunk => chunk.type === 'chunk');
  return import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
}

test('the desktop bundle is built beside the web one, never over it', async () => {
  const config = await desktopConfig();
  assert.equal(resolve(repo, config.build.outDir), join(repo, 'dist-desktop/web'));
});

test('the desktop build refuses to ship Firebase', async () => {
  const guard = (await desktopConfig()).plugins.flat().find(plugin => plugin.name === 'desktop-offline');
  const run = id => guard.generateBundle.call({ error(message) { throw new Error(message); } }, {},
    { 'index.js': { type: 'chunk', moduleIds: [id] } });
  assert.throws(() => run('/repo/node_modules/@firebase/auth/dist/index.js'), /Firebase/);
  assert.doesNotThrow(() => run('/repo/src/main.js'));
});

test('main.js reaches cloud services only through the build seam', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(main, /from '#cloud-services'/);
  assert.doesNotMatch(main, /cloud-save/);
});

test('on desktop nobody is signed in and cloud calls fail instead of pretending', async () => {
  const { watchCloudUser, signInToCloud, syncCloudProgress, deleteCloudProgress } = await import('../src/cloud-save-local.ts');
  const users = [];
  watchCloudUser(user => users.push(user));
  assert.deepEqual(users, [null]);
  for (const call of [signInToCloud, syncCloudProgress, deleteCloudProgress]) await assert.rejects(call());
});

test('desktop tracks load from the app, even where a service worker exists', async t => {
  const worker = { controller: null, addEventListener() {}, register: () => assert.fail('registered a download worker') };
  for (const [name, value] of Object.entries({ isSecureContext: true, caches: {}, navigator: { serviceWorker: worker } })) {
    const before = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { value, configurable: true });
    t.after(() => before ? Object.defineProperty(globalThis, name, before) : delete globalThis[name]);
  }
  const { createTrackPackWorker } = await loadForDesktop('src/track-pack-worker.ts');
  const packs = createTrackPackWorker('app://skyline-rush/', () => {});
  await packs.ensure();
  assert.equal(packs.state, 'unavailable');
});

test('desktop copy never sends the player to a browser or a sign-in', async () => {
  const desktop = await loadForDesktop('src/i18n.ts');
  // Hidden on desktop by src/host-desktop.css, or reachable only while signed in.
  const unseen = /^cloud\.(?!title|imported$|importFailed$|panelImport|panelBackup)|^track\.setupUnavailable$/;
  for (const locale of ['en', 'zh-TW']) {
    assert.deepEqual(Object.keys(desktop.CATALOGS[locale]), Object.keys(CATALOGS[locale]), 'an override must replace an existing key');
    for (const [key, text] of Object.entries(desktop.CATALOGS[locale])) {
      if (!unseen.test(key)) assert.doesNotMatch(text, /browser|瀏覽器|reload|重新載入|sign in|請登入|雲端|cloud save/i, `${locale} ${key}`);
    }
  }
});

test('the release bundle audit can check another output folder', t => {
  const root = mkdtempSync(join(tmpdir(), 'desktop-audit-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'dist-desktop/web'), { recursive: true });
  writeFileSync(join(root, 'dist-desktop/web/index.js'), 'SKYLINE_RUSH_DEV_UNLOCK_ALL_ONLY');
  const audit = spawnSync(process.execPath, [join(repo, 'scripts/assert-production-locked.mjs'), 'dist-desktop/web'],
    { cwd: root, encoding: 'utf8' });
  assert.equal(audit.status, 1);
  assert.match(audit.stderr, /development unlock code in dist-desktop\/web\/index\.js/);
});
