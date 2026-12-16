import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

// Two branches can each grow a file within the 400-line limit and break it only once merged
// (2026-12-17, GaragePanel.vue and garage-stage.ts). The merge commit itself is refused.
const hooks = resolve('.githooks');
const local = spawnSync('git', ['rev-parse', '--local-env-vars'], { encoding: 'utf8' }).stdout.split('\n');

function repo(t, sizeCheck) {
  const dir = mkdtempSync(join(tmpdir(), 'merge-module-size-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  // A stand-in `node` plays tests/module-size.test.js: exit 0 passes, anything else fails.
  writeFileSync(join(dir, 'node'), `#!/bin/sh\necho "fake module size" >&2\nexit ${sizeCheck}\n`, { mode: 0o755 });
  const env = { ...process.env, PATH: `${dir}:${process.env.PATH}`, ALLOW_MAIN_MERGE: '' };
  for (const name of local) if (name) delete env[name];
  const git = (...args) => spawnSync('git', args, { cwd: dir, encoding: 'utf8', env });
  git('init', '-q', '-b', 'develop');
  git('config', 'user.email', 'test@example.com');
  git('config', 'user.name', 'Test');
  git('config', 'core.hooksPath', hooks);
  writeFileSync(join(dir, 'a.txt'), 'base');
  mkdirSync(join(dir, 'tests'));
  writeFileSync(join(dir, 'tests', 'module-size.test.js'), '');
  git('add', 'a.txt', 'tests');
  git('commit', '-q', '-m', 'root');
  git('checkout', '-q', '-b', 'feature/x');
  writeFileSync(join(dir, 'b.txt'), 'feature');
  git('add', 'b.txt');
  git('commit', '-q', '-m', 'feature');
  git('checkout', '-q', 'develop');
  return { dir, git };
}

test('a clean merge whose tree breaks module size is not committed', (t) => {
  const { git } = repo(t, 1);
  const merge = git('merge', '--no-ff', '-q', 'feature/x');
  assert.notEqual(merge.status, 0);
  assert.match(merge.stderr, /merge: BLOCKED/);
  assert.match(merge.stderr, /\.claude\/rules\/module-size\.md/);
  assert.equal(git('rev-parse', '-q', '--verify', 'MERGE_HEAD').status, 0, 'the merge stays open for the split');
});

test('committing a resolved conflict runs the same check', (t) => {
  const { dir, git } = repo(t, 1);
  writeFileSync(join(dir, 'b.txt'), 'develop');
  git('add', 'b.txt');
  git('commit', '-q', '--no-verify', '-m', 'develop edit');
  assert.notEqual(git('merge', '-q', 'feature/x').status, 0); // conflict
  writeFileSync(join(dir, 'b.txt'), 'resolved');
  git('add', 'b.txt');
  const commit = git('commit', '-q', '--no-edit');
  assert.notEqual(commit.status, 0);
  assert.match(commit.stderr, /merge: BLOCKED/);
});

test('merges within the limit and ordinary commits pass', (t) => {
  const { git } = repo(t, 0);
  assert.equal(git('merge', '--no-ff', '-q', 'feature/x').status, 0);
  const failing = repo(t, 1);
  writeFileSync(join(failing.dir, 'c.txt'), 'plain');
  failing.git('add', 'c.txt');
  assert.equal(failing.git('commit', '-q', '-m', 'not a merge').status, 0, 'only merge commits are checked');
});
