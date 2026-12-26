// The full browser suite must have run at the version being released. 0.36.0's bump came with the release commit, whose
// run skips the browser suites, so a test that breaks only at the new version turned red after the release was out.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

/** A main checkout level with its origin, at `version`, with gh reporting a green run and pnpm only logged. */
function releaseRepo(t, version) {
  const root = mkdtempSync(join(tmpdir(), 'release-version-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const repo = join(root, 'repo'), log = join(root, 'log');
  mkdirSync(join(repo, 'scripts'), { recursive: true });
  mkdirSync(join(root, 'bin'));
  for (const [name, body] of [['gh', `echo "gh" >> "${log}"\necho "1 completed success https://ci.example/1"`], ['pnpm', `echo "pnpm $*" >> "${log}"`]]) {
    writeFileSync(join(root, 'bin', name), `#!/bin/sh\n${body}\n`);
    chmodSync(join(root, 'bin', name), 0o755);
  }
  // A git hook exports GIT_DIR; inherited, it would point these commands at the real repository.
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_')));
  Object.assign(env, { PATH: `${join(root, 'bin')}:${process.env.PATH}`, GITHUB_REPOSITORY: 'example/game' });
  const run = (command, ...args) => spawnSync(command, args, { cwd: repo, env, encoding: 'utf8' });
  const git = (...args) => {
    const result = run('git', '-c', 'user.name=Test', '-c', 'user.email=test@example.com', '-c', 'commit.gpgsign=false', ...args);
    assert.equal(result.status, 0, result.stderr);
  };
  const commit = (message, files) => {
    for (const [path, text] of Object.entries(files)) writeFileSync(join(repo, path), text);
    git('add', '-A');
    git('commit', '-qm', message);
  };
  git('init', '-qb', 'main');
  cpSync(new URL('../scripts/release-gate.sh', import.meta.url), join(repo, 'scripts/release-gate.sh'));
  commit('feat: game', { 'package.json': manifest(version), 'firestore.rules': '', 'scripts/check-release-notes.mjs': '', 'scripts/check-motorsport-release.mjs': '' });
  git('init', '-q', '--bare', join(root, 'origin.git'));
  git('remote', 'add', 'origin', join(root, 'origin.git'));
  git('push', '-q', 'origin', 'main');
  return { run, commit, steps: () => existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n') : [] };
}
const manifest = version => `${JSON.stringify({ name: 'game', version }, null, 2)}\n`;

test('the gate refuses a version that the CI-tested commit does not carry', t => {
  const { run, steps } = releaseRepo(t, '0.36.0');
  for (const version of ['0.37.0', 'v0.37.0']) {
    const { status, stderr } = run('bash', 'scripts/release-gate.sh', version);
    assert.notEqual(status, 0, `${version} was accepted`);
    assert.match(stderr, /package\.json is at 0\.36\.0, not 0\.37\.0/);
  }
  assert.deepEqual(steps(), [], 'refused before waiting for CI or running tests');
});

test('the gate passes a version its green commit already carries, and leaves the checkout alone', t => {
  const { run, steps } = releaseRepo(t, '0.37.0');
  const { status, stderr } = run('bash', 'scripts/release-gate.sh', 'v0.37.0');
  assert.equal(status, 0, stderr);
  assert.deepEqual(steps(), ['gh', 'pnpm test', 'pnpm run build']);
  assert.equal(run('git', 'status', '--porcelain').stdout, '');
});

/** Runs the shell step of the release-verified job, which every tag deploy needs. */
function verifyTag(t, releaseFiles) {
  const { run, commit } = releaseRepo(t, '0.37.0');
  commit('docs: release 0.38.0', releaseFiles);
  const workflow = read('.github/workflows/ci.yml');
  const job = workflow.slice(workflow.indexOf('\n  release-verified:\n'), workflow.indexOf('\n  deploy:\n'));
  const script = job.slice(job.indexOf('run: |\n') + 'run: |\n'.length).replace(/^ {10}/gm, '');
  writeFileSync(new URL(`file://${run('pwd').stdout.trim()}/../step.sh`), script);
  return run('bash', '-e', '../step.sh');
}

test('a tag whose release commit changes the version is never deployed: no browser run saw that version', t => {
  const { status, stdout } = verifyTag(t, { 'CHANGELOG.md': 'notes\n', 'package.json': manifest('0.38.0') });
  assert.notEqual(status, 0);
  assert.match(stdout, /::error::.*package\.json/);
});

test('a tag whose release commit writes only the changelog is vouched for by the main run', t => {
  const { status, stdout, stderr } = verifyTag(t, { 'CHANGELOG.md': 'notes\n' });
  assert.equal(status, 0, stdout + stderr);
  assert.match(stdout, /passed CI on main/);
});

test('/release commits the version before the merge into main, and shows the browser jobs before publishing', () => {
  const command = read('.claude/commands/release.md');
  const bump = command.indexOf('## Phase V'), preflight = command.indexOf('## Phase Q');
  assert.ok(bump > 0 && bump < preflight, 'the bump comes before the preflight integrates the candidate');
  assert.match(command.slice(bump, preflight), /Commit `package\.json` before the candidate is merged into `main`[^]*release-version\.sh" <version>/);
  assert.match(command.slice(command.indexOf('## Phases T, A and B')), /Before Phase B[^]*browser-tests/);
});
