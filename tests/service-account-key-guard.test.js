import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';

// Public repo: the Firestore deploy key (docs/cloud-save.md) must never reach a commit.
test('service-account key file names are ignored', () => {
  for (const name of ['skyline-rush-weskao-sa.json', 'skyline-rush-weskao-0123456789ab.json', 'docs/my-service-account.json']) {
    const { status } = spawnSync('git', ['check-ignore', '--no-index', '-q', name]);
    assert.equal(status, 0, `${name} is not ignored`);
  }
});

test('pre-commit blocks a staged private key under any file name', (t) => {
  const repo = mkdtempSync(join(tmpdir(), 'key-guard-'));
  t.after(() => rmSync(repo, { recursive: true, force: true }));
  // Hooks export GIT_DIR, which would point these commands at the real repository.
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_')));
  const git = (...args) => execFileSync('git', args, { cwd: repo, env });
  const hook = () => spawnSync('sh', [resolve('.githooks/pre-commit')], { cwd: repo, env, encoding: 'utf8' });
  git('init', '-q', '-b', 'feature/key-guard');

  writeFileSync(join(repo, 'ok.json'), '{}\n');
  git('add', 'ok.json');
  assert.equal(hook().status, 0);

  // Assembled at run time so this file does not trip the guard itself.
  const fake = ['-----BEGIN', 'PRIVATE KEY-----'].join(' ');
  writeFileSync(join(repo, 'renamed.json'), `{"private_key":"${fake}\\nfake"}\n`);
  git('add', 'renamed.json');
  const blocked = hook();
  assert.equal(blocked.status, 1);
  assert.match(blocked.stderr, /renamed\.json/);
});
