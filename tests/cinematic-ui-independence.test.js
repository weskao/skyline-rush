import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';

const src = new URL('../src/', import.meta.url);
/**
 * Overlay and focus owners may touch the DOM; they never choose a camera.
 * - cinematic-opening.ts: opening Skip dialog, hint text and Home focus restore.
 * - cinematic-cut-light.ts: the editorial light dip element laid over the scene pane.
 */
const OVERLAY_OWNERS = new Set(['cinematic-opening.ts', 'cinematic-cut-light.ts']);
const FILM = readdirSync(src).filter(name => /^cinematic-.*\.ts$/.test(name) || name === 'world-cinematic-frames.ts' || name === 'acquisition-car-camera.ts');
const UI_COUPLING = [
  [/\bdocument\b/, 'document'], [/\bwindow\b/, 'window'], [/querySelector|getElementById|closest\(/, 'a DOM lookup'],
  [/classList|className|\.dataset\b/, 'class names or data attributes'], [/getBoundingClientRect|offset(Top|Left|Width|Height)|client(Width|Height)/, 'DOM geometry'],
  [/locales?\b|['"]\.\/i18n|\bt\(/, 'localized labels'], [/matchMedia|innerWidth|innerHeight/, 'viewport CSS state'],
];

test('film code chooses shots from semantic state and the normalized pane, never from UI layout', () => {
  assert.ok(FILM.length >= 10 && FILM.includes('cinematic-navigation.ts') && FILM.includes('acquisition-car-camera.ts'));
  for (const owner of OVERLAY_OWNERS) assert.ok(FILM.includes(owner), `${owner} is still an overlay owner`);
  for (const name of FILM.filter(name => !OVERLAY_OWNERS.has(name))) {
    const code = readFileSync(new URL(name, src), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
    for (const [pattern, what] of UI_COUPLING) assert.doesNotMatch(code, pattern, `${name} reads ${what}`);
  }
});

test('the guard catches a selector-driven shot', () => {
  const sample = "const garage = document.querySelector('#garage-screen'); if (garage.classList.contains('open')) shot = 'garage';";
  assert.ok(UI_COUPLING.some(([pattern]) => pattern.test(sample)));
});
