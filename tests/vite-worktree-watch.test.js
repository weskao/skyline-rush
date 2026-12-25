import test from 'node:test';
import assert from 'node:assert/strict';
import { matchesGlob } from 'node:path';
import { fileURLToPath } from 'node:url';
import config from '../vite.config.js';

test('Vite ignores sibling worktrees while keeping this checkout live', () => {
  const ignored = config({ command: 'serve', mode: 'development' }).server?.watch?.ignored ?? [];
  for (const [path, excluded] of [
    ['.claude/worktrees/sibling/index.html', true],
    ['.claude/worktrees/sibling/tsconfig.json', true],
    ['.claude/worktrees/sibling/src/main.js', true],
    ['.pnpm-store/v11/files/cache', true],
    ['.codegraph/index.db', true],
    ['.artifacts/build/index.html', true],
    ['artifacts/run/screen.png', true],
    ['test-results/run/trace.zip', true],
    ['playwright-report/index.html', true],
    ['public/artifacts/index.html', false], ['tests/fixtures/index.html', false],
    ['index.html', false], ['tsconfig.json', false], ['src/main.js', false],
    ['.claude/rules/touch-input.md', false],
  ]) {
    const absolute = fileURLToPath(new URL('../' + path, import.meta.url));
    assert.equal(ignored.some(pattern => matchesGlob(absolute, pattern)), excluded, path);
  }
});
