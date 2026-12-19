import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

const script = 'scripts/assets/check-blend-version.py';

test('the Blender release is defined once in the Makefile as an overridable variable', () => {
  const makefile = readFileSync('Makefile', 'utf8');
  const lines = makefile.split('\n').filter(line => /^BLENDER_VERSION\b/.test(line));
  assert.equal(lines.length, 1);
  assert.match(lines[0], /^BLENDER_VERSION \?= \d+\.\d+$/);
  assert.match(makefile, /--version \$\(BLENDER_VERSION\)/, 'blender-check reads the one Makefile value');
});

test('the .blend checker reads 4.x and 5.x headers and flags a master saved in another release', () => {
  const dir = mkdtempSync(join(tmpdir(), 'blend-version-'));
  const legacy = join(dir, 'legacy.blend'), modern = join(dir, 'modern.blend');
  writeFileSync(legacy, Buffer.from('BLENDER-v403RENDH' + '\0'.repeat(32)));
  writeFileSync(modern, Buffer.from('BLENDER17-01v0503' + '\0'.repeat(32)));
  const run = (...args) => spawnSync('python3', [script, ...args], { encoding: 'utf8' });
  assert.equal(run('--version', '5.3', '--files', modern).status, 0);
  const stale = run('--version', '5.3', '--files', legacy, modern);
  assert.equal(stale.status, 1);
  assert.match(stale.stdout, /legacy\.blend: saved in Blender 4\.3, expected 5\.3/);
  assert.equal(run('--version', '4.3', '--files', legacy).status, 0);
  const fromMakefile = execFileSync('python3', ['-c',
    `import runpy; print(runpy.run_path(${JSON.stringify(script)})['makefile_version']())`], { encoding: 'utf8' }).trim();
  assert.match(readFileSync('Makefile', 'utf8'), new RegExp(`^BLENDER_VERSION \\?= ${fromMakefile.replace('.', '\\.')}$`, 'm'));
});

test('preserving the original scan checks only the edited master until the scan itself changes', () => {
  execFileSync('python3', ['-c', `
import runpy, subprocess, tempfile
from pathlib import Path
check = runpy.run_path('${script}')['changed_blends']
with tempfile.TemporaryDirectory() as directory:
    root = Path(directory)
    check.__globals__['ROOT'] = root
    def git(*args):
        subprocess.run(['git', *args], cwd=root, check=True, capture_output=True)
    git('init')
    master, scan = root / 'car.blend', root / 'car-tripo.blend'
    master.write_bytes(b'original')
    git('add', '.')
    git('-c', 'user.name=Test', '-c', 'user.email=test@example.org', 'commit', '-m', 'original')
    master.rename(scan)
    master.write_bytes(b'game')
    git('add', '.')
    assert check('HEAD') == [master]
    scan.write_bytes(b'modified')
    assert set(check('HEAD')) == {scan, master}
`]);
});
