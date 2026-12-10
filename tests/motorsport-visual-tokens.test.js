import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/motorsport-surfaces.css', import.meta.url), 'utf8');
const palette = Object.fromEntries([...css.matchAll(/--motorsport-([\w-]+): (#[0-9a-f]{6});/g)].map(([, key, hex]) => [key, hex]));
const luminance = hex => {
  assert.match(hex ?? '', /^#[0-9a-f]{6}$/);
  return [.2126, .7152, .0722].reduce((sum, weight, i) => {
    const c = parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16) / 255;
    return sum + weight * (c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);
  }, 0);
};
for (const [fg, bg] of [['action', 'base'], ['telemetry', 'panel'], ['warning', 'panel'], ['focus', 'panel'], ['disabled-ink', 'panel']]) {
  test(`motorsport ${fg} and ${bg} token contrast meets 4.5:1`, () => {
    const [a, b] = [luminance(palette[fg]), luminance(palette[bg])].sort((a, b) => a - b);
    assert.ok((b + .05) / (a + .05) >= 4.5);
  });
}
