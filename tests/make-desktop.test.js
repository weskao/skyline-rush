import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';

function desktop(...args) {
  return spawnSync('make', ['-o', 'node_modules', 'desktop', ...args], {
    cwd: new URL('..', import.meta.url), encoding: 'utf8',
  });
}

test('the macOS desktop target builds the game and opens a window by default', () => {
  const { status, stdout, stderr } = desktop('-n', 'OS=', 'DESKTOP_SYSTEM=Darwin');
  assert.equal(status, 0, stderr);
  assert.match(stdout, /vite build --config vite\.desktop\.config\.js/);
  assert.match(stdout, /electron desktop[ \t]*$/m);
});

test('fullscreen=1 starts the macOS app in fullscreen', () => {
  const { status, stdout, stderr } = desktop('-n', 'OS=', 'DESKTOP_SYSTEM=Darwin', 'fullscreen=1');
  assert.equal(status, 0, stderr);
  assert.match(stdout, /electron desktop --fullscreen$/m);
});

test('Windows is detected and reports that its launcher is pending', () => {
  const { status, stdout, stderr } = desktop('OS=Windows_NT', 'DESKTOP_SYSTEM=Darwin');
  assert.notEqual(status, 0);
  assert.match(stderr, /Windows desktop support is planned/);
  assert.doesNotMatch(stdout, /vite build|electron desktop/);
});

test('other operating systems get a supported-platform message', () => {
  const { status, stderr } = desktop('OS=', 'DESKTOP_SYSTEM=Linux');
  assert.notEqual(status, 0);
  assert.match(stderr, /Desktop play currently requires macOS/);
});
