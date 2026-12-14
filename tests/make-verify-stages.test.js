import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';

const WORLD_TOUR = 'exec playwright test --config=playwright.world-tour.config.js';

// Runs `make verify` against a stub pnpm that logs each call and fails the named stages.
function verify(failing) {
  const bin = mkdtempSync(join(tmpdir(), 'verify-stages-'));
  const log = join(bin, 'calls.log');
  try {
    const cases = failing.map(stage => `  "${stage}") exit 1 ;;`).join('\n');
    writeFileSync(join(bin, 'pnpm'), `#!/bin/sh\nprintf "%s\\n" "$*" >> "${log}"\ncase "$*" in\n${cases}\nesac\nexit 0\n`, { mode: 0o755 });
    writeFileSync(log, '');
    const result = spawnSync('make', ['-o', 'node_modules', 'verify'], {
      cwd: new URL('..', import.meta.url), env: { ...process.env, PATH: bin + delimiter + process.env.PATH, PLAYWRIGHT_PORT: '5199' },
      encoding: 'utf8',
    });
    return { status: result.status, calls: readFileSync(log, 'utf8').split('\n').filter(Boolean), stderr: result.stderr };
  } finally {
    rmSync(bin, { recursive: true, force: true });
  }
}

test('make verify still runs the World Tour stage after the main browser suite fails, then fails', () => {
  const { status, calls } = verify(['run test:browser']);
  assert.ok(calls.includes('run test:browser'));
  assert.ok(calls.includes(WORLD_TOUR), 'a red browser suite must not hide the World Tour result');
  assert.notEqual(status, 0, 'the gate stays red when the browser suite fails');
});

test('make verify fails when only the World Tour stage fails', () => {
  const { status, calls } = verify([WORLD_TOUR]);
  assert.ok(calls.includes('run test:browser') && calls.includes(WORLD_TOUR));
  assert.notEqual(status, 0);
});

test('make verify passes when every stage passes', () => {
  const { status, calls, stderr } = verify([]);
  assert.equal(status, 0, stderr);
  assert.deepEqual(calls, ['run typecheck', 'test', 'run test:browser', WORLD_TOUR]);
});
