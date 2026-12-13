import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// 2026-11-09: a commit of another session's RED tests (tracks never registered) was pushed and CI went red with 15
// failures. The pre-push hook now runs `pnpm test` whenever a pushed range touches code or tests.
const hook = new URL('../.githooks/pre-push', import.meta.url).pathname;
// This file itself runs inside that hook: never let a hook's GIT_DIR steer the scratch repos below into the real one.
const local = execFileSync('git', ['rev-parse', '--local-env-vars'], { encoding: 'utf8' }).split('\n').filter(Boolean);
const clean = Object.fromEntries(Object.entries(process.env).filter(([key]) => !local.includes(key)));

function push(changedFile, pnpmExit, lfsExit = 0) {
  const repo = mkdtempSync(join(tmpdir(), 'pre-push-')), bin = join(repo, '.bin'), log = join(repo, 'pnpm.log');
  const git = (...args) => execFileSync('git', args, { cwd: repo, encoding: 'utf8', env: clean }).trim();
  git('init', '-q');
  git('config', 'user.email', 'test@example.com');
  git('config', 'user.name', 'Test');
  writeFileSync(join(repo, 'README.md'), 'base\n');
  git('add', '.');
  git('commit', '-qm', 'base');
  const base = git('rev-parse', 'HEAD');
  mkdirSync(join(repo, changedFile, '..'), { recursive: true });
  writeFileSync(join(repo, changedFile), 'change\n');
  git('add', '.');
  git('commit', '-qm', 'change');
  const head = git('rev-parse', 'HEAD');
  mkdirSync(bin);
  // node stands in for the module-size check; pnpm records what it was asked to run.
  writeFileSync(join(bin, 'node'), '#!/bin/sh\nexit 0\n');
  writeFileSync(join(bin, 'pnpm'), `#!/bin/sh\necho "$*" >> "${log}"\n[ -n "$GIT_DIR" ] && echo "GIT_DIR=$GIT_DIR" >> "${log}"\nexit ${pnpmExit}\n`);
  // git-lfs records its arguments and the ref lines it receives on stdin.
  writeFileSync(join(bin, 'git-lfs'), `#!/bin/sh\necho "lfs $*" >> "${log}"\nsed 's/^/lfs-stdin /' >> "${log}"\nexit ${lfsExit}\n`);
  chmodSync(join(bin, 'node'), 0o755);
  chmodSync(join(bin, 'pnpm'), 0o755);
  chmodSync(join(bin, 'git-lfs'), 0o755);
  copyFileSync(hook, join(repo, 'pre-push'));
  const run = spawnSync('sh', ['pre-push', 'origin', 'url'], {
    cwd: repo, encoding: 'utf8', input: `refs/heads/f ${head} refs/heads/f ${base}\n`,
    // git exports GIT_DIR to every hook (a worktree's own gitdir); a test that spawns git must not inherit it.
    env: { ...clean, GIT_DIR: join(repo, '.git'), PATH: `${bin}:${process.env.PATH}`, SKIP_LAYOUT_GATE: '' },
  });
  let calls = '';
  try { calls = readFileSync(log, 'utf8'); } catch { /* pnpm never ran */ }
  return { status: run.status, calls, refs: `refs/heads/f ${head} refs/heads/f ${base}` };
}

// 2026-12-13: core.hooksPath replaces the pre-push hook git-lfs installs, so LFS objects were never uploaded and
// GitHub rejected a push that added two .blend files (GH008 unknown LFS objects).
test('pre-push uploads LFS objects for the pushed refs, on every push', () => {
  for (const file of ['src/feature.ts', 'docs/note.md']) {
    const { status, calls, refs } = push(file, 0);
    assert.match(calls, /^lfs pre-push origin url$/m, file);
    assert.ok(calls.includes(`lfs-stdin ${refs}\n`), file);
    assert.equal(status, 0, file);
  }
});

test('pre-push blocks a push whose LFS upload fails', () => {
  const { status, calls } = push('docs/note.md', 0, 1);
  assert.match(calls, /^lfs pre-push origin url$/m);
  assert.notEqual(status, 0);
});

test('pre-push blocks a push whose code change fails the unit tests', () => {
  const { status, calls } = push('src/feature.ts', 1);
  assert.match(calls, /^test$/m);
  assert.notEqual(status, 0);
});

test('pre-push lets a push through when the unit tests pass', () => {
  for (const file of ['src/feature.ts', 'tests/feature.test.js', 'package.json']) {
    const { status, calls } = push(file, 0);
    assert.match(calls, /^test$/m, file);
    assert.equal(status, 0, file);
  }
});

test('pre-push skips the unit tests for a docs-only push', () => {
  const { status, calls } = push('docs/note.md', 1);
  assert.doesNotMatch(calls, /^test$/m);
  assert.equal(status, 0);
});

test('pre-push runs the unit tests without the hook\'s GIT_DIR (git-spawning tests once rewrote the real repo)', () => {
  const { calls } = push('src/feature.ts', 0);
  assert.match(calls, /^test$/m);
  assert.doesNotMatch(calls, /GIT_DIR=/);
});
