import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { APP_ORIGIN, MIME_TYPES, serveAsset } from '../desktop/app-protocol.mjs';
import { confine, windowOptions } from '../desktop/window-policy.mjs';

function site(t) {
  const parent = mkdtempSync(join(tmpdir(), 'desktop-shell-'));
  t.after(() => rmSync(parent, { recursive: true, force: true }));
  const root = join(parent, 'web');
  mkdirSync(join(root, 'assets'), { recursive: true });
  writeFileSync(join(parent, 'private.txt'), 'outside the game');
  mkdirSync(join(parent, 'web-other'));
  writeFileSync(join(parent, 'web-other/private.txt'), 'outside the game');
  writeFileSync(join(root, 'index.html'), '<title>game</title>');
  writeFileSync(join(root, 'assets/my clip.mp4'), '0123456789');
  symlinkSync(join(parent, 'private.txt'), join(root, 'assets/link.txt'));
  return (path, init) => serveAsset(root, new Request(new URL(path, `${APP_ORIGIN}/`), init));
}

test('the app origin serves the game page and its files with their types', async t => {
  const get = site(t);
  const page = await get('/');
  assert.equal(page.status, 200);
  assert.match(page.headers.get('content-type'), /^text\/html/);
  assert.equal(await page.text(), '<title>game</title>');
  const clip = await get('/assets/my%20clip.mp4?v=2');
  assert.equal(clip.headers.get('content-type'), 'video/mp4');
  assert.equal(clip.headers.get('content-length'), '10');
  assert.equal(await clip.text(), '0123456789');
  const head = await get('/assets/my%20clip.mp4', { method: 'HEAD' });
  assert.equal(head.headers.get('content-length'), '10');
  assert.equal(await head.text(), '');
});

test('nothing outside the game folder is readable', async t => {
  const get = site(t);
  for (const path of ['/..%2fprivate.txt', '/..%2fweb-other/private.txt', '/assets/..%2f..%2fprivate.txt', '/assets/link.txt',
    '/missing.js', '/assets', '/%00', '/%E0%A4%A']) {
    assert.equal((await get(path)).status, 404, path);
  }
  assert.equal((await get('app://another-host/index.html')).status, 404);
  assert.equal((await get('/', { method: 'POST' })).status, 405);
});

test('video seeking gets the byte range it asked for', async t => {
  const get = site(t);
  const range = value => get('/assets/my%20clip.mp4', { headers: { range: value } });
  for (const [value, body, header] of [
    ['bytes=2-4', '234', 'bytes 2-4/10'], ['bytes=7-', '789', 'bytes 7-9/10'],
    ['bytes=-3', '789', 'bytes 7-9/10'], ['bytes=8-99', '89', 'bytes 8-9/10'],
  ]) {
    const part = await range(value);
    assert.equal(part.status, 206, value);
    assert.equal(part.headers.get('content-range'), header);
    assert.equal(part.headers.get('content-length'), String(body.length));
    assert.equal(await part.text(), body);
  }
  const beyond = await range('bytes=10-');
  assert.equal(beyond.status, 416);
  assert.equal(beyond.headers.get('content-range'), 'bytes */10');
  // Forms we do not split (several ranges, other units) fall back to the whole file, as HTTP allows.
  assert.equal((await range('bytes=0-1,4-5')).status, 200);
});

test('every file type the game ships has a content type', () => {
  const shipped = new Set(readdirSync(new URL('../public', import.meta.url), { recursive: true, withFileTypes: true })
    .filter(entry => entry.isFile() && !entry.name.startsWith('.')).map(entry => extname(entry.name)));
  for (const extension of [...shipped, '.html', '.css']) assert.ok(MIME_TYPES[extension], `no content type for ${extension}`);
});

test('the game page runs sandboxed, without Node or a preload bridge', () => {
  const { webPreferences } = windowOptions();
  assert.equal(webPreferences.sandbox, true);
  assert.equal(webPreferences.contextIsolation, true);
  assert.equal(webPreferences.nodeIntegration, false);
  assert.equal(webPreferences.preload, undefined);
});

test('the window starts in the requested display mode', () => {
  assert.equal(windowOptions().fullscreen, false);
  assert.equal(windowOptions(true).fullscreen, true);
});

test('starting windowed still allows the native fullscreen toggle', () => {
  assert.equal(windowOptions().fullscreenable, true);
});

test('the window stays on the game: it opens no other page, no second window and grants no permission', () => {
  const handlers = {};
  let openWindow, request, check;
  confine({
    on: (event, handler) => { handlers[event] = handler; },
    setWindowOpenHandler: handler => { openWindow = handler; },
    session: {
      setPermissionRequestHandler: handler => { request = handler; },
      setPermissionCheckHandler: handler => { check = handler; },
    },
  });
  const blocked = url => {
    let prevented = false;
    handlers['will-navigate']({ url, preventDefault: () => { prevented = true; } });
    return prevented;
  };
  assert.equal(blocked(`${APP_ORIGIN}/index.html`), false);
  for (const url of ['https://example.com/', 'file:///etc/hosts', `${APP_ORIGIN}.example/`, 'not a url']) assert.equal(blocked(url), true, url);
  assert.deepEqual(openWindow({ url: 'https://example.com/' }), { action: 'deny' });
  request(null, 'media', granted => assert.equal(granted, false));
  assert.equal(check(null, 'geolocation'), false);
});
