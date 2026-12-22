import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DESKTOP_TARGETS, parseDesktopTargets } from '../scripts/desktop/targets.mjs';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('a release names its desktop builds explicitly: a missing answer is an error, never a default', () => {
  assert.deepEqual(parseDesktopTargets('none', 'linux'), []);
  assert.deepEqual(parseDesktopTargets('mac', 'darwin'), ['mac']);
  for (const value of [undefined, '', 'windows', 'mac,', 'none,mac', 'toString']) {
    assert.throws(() => parseDesktopTargets(value, 'darwin'), /RELEASE_DESKTOP/, `accepted ${value}`);
  }
});

test('a desktop build this computer cannot make is refused by name', () => {
  assert.throws(() => parseDesktopTargets('mac', 'linux'), /mac.*darwin/);
});

/** Runs the real release.sh with every publishing step replaced by a line in a log. */
function runRelease(t, { desktop, platform = 'darwin', failing = '' }) {
  const root = mkdtempSync(join(tmpdir(), 'release-flow-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const log = join(root, 'log');
  const stub = (path, name) => {
    mkdirSync(join(path, '..'), { recursive: true });
    writeFileSync(path, `#!/bin/sh\necho "${name} $*" >> "${log}"\ncase "$*" in *"${failing || 'never-fails'}"*) exit 1;; esac\n`);
    chmodSync(path, 0o755);
  };
  mkdirSync(join(root, 'scripts'));
  cpSync(new URL('../scripts/release.sh', import.meta.url), join(root, 'scripts/release.sh'));
  cpSync(new URL('../scripts/desktop/targets.mjs', import.meta.url), join(root, 'scripts/desktop/targets.mjs'));
  stub(join(root, 'scripts/release-gate.sh'), 'gate');
  stub(join(root, 'scripts/release-back-merge.sh'), 'back-merge');
  stub(join(root, '.claude/scripts/release.sh'), 'release');
  stub(join(root, 'bin/make'), 'make');
  const env = { ...process.env, HOME: root, PATH: `${join(root, 'bin')}:${process.env.PATH}`,
    NODE_OPTIONS: `--import=data:text/javascript,Object.defineProperty(process,'platform',{value:'${platform}'})` };
  delete env.RELEASE_PLATFORM;
  delete env.RELEASE_DESKTOP;
  if (desktop !== undefined) env.RELEASE_DESKTOP = desktop;
  const result = spawnSync('bash', [join(root, 'scripts/release.sh'), '1.2.3'], { env, encoding: 'utf8' });
  const steps = existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n').map(line => line.replace(/-C \S+ /, '')) : [];
  return { ...result, steps };
}
const WEB_RELEASE = ['gate 1.2.3', 'release 1.2.3', 'back-merge ', 'make publish-vercel RELEASE_REF=v1.2.3'];

test('release.sh stops before the gate until the desktop question is answered', t => {
  for (const options of [{}, { desktop: 'windows' }, { desktop: 'mac', platform: 'linux' }]) {
    const { status, stderr, steps } = runRelease(t, options);
    assert.notEqual(status, 0);
    assert.match(stderr, /RELEASE_DESKTOP/);
    assert.deepEqual(steps, []);
  }
});

test('release.sh builds no desktop app for "none"', t => {
  const { status, stderr, steps } = runRelease(t, { desktop: 'none' });
  assert.equal(status, 0, stderr);
  assert.deepEqual(steps, WEB_RELEASE);
});

test('release.sh builds the Mac app last, after the web release is published', t => {
  const { status, stderr, steps } = runRelease(t, { desktop: 'mac' });
  assert.equal(status, 0, stderr);
  assert.deepEqual(steps, [...WEB_RELEASE, 'make desktop-mac']);
});

test('a failed desktop build says the web release is already out and how to retry', t => {
  const { status, stderr } = runRelease(t, { desktop: 'mac', failing: 'desktop-mac' });
  assert.notEqual(status, 0);
  assert.match(stderr, /v1\.2\.3 is published.*make desktop-mac/s);
});

test('/release asks about every desktop target on every run, and -y never answers for the user', () => {
  const command = read('.claude/commands/release.md');
  const phase = command.slice(command.indexOf('## Phase M'), command.indexOf('## Phase W'));
  assert.match(phase, /AskUserQuestion/);
  assert.match(phase, /`-y`[^.]*never skip/);
  assert.match(phase, /RELEASE_DESKTOP=none/);
  for (const id of Object.keys(DESKTOP_TARGETS)) assert.ok(phase.includes(`RELEASE_DESKTOP=${id}`), `no option for ${id}`);
  assert.match(command, /Phases F, D, M and W above/);
});

test('every desktop target has a make command', () => {
  const makefile = read('Makefile');
  for (const id of Object.keys(DESKTOP_TARGETS)) assert.match(makefile, new RegExp(`^desktop-${id}:.*## `, 'm'));
});
