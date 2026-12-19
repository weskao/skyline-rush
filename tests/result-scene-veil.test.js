import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const stylesheet = name => readFileSync(new URL('../src/' + name, import.meta.url), 'utf8');
const results = stylesheet('result-fullscreen.css');
const podium = stylesheet('motorsport-reference-finish.css');
const phase = 'body[data-phase="finished"]:not([data-tutorial]) #race-overlay.race-overlay:not([hidden])';

test('one result-only scene veil covers both fold orientations and preserves foreground opacity', () => {
  const open = results.indexOf(phase + ' {');
  assert.ok(open >= 0, 'the paint applies to every result pane, never Pause');
  const rule = results.slice(open, results.indexOf('}', open));
  assert.match(rule, /backdrop-filter: none/);
  assert.match(rule, /background:\s*linear-gradient\(var\(--result-scene-axis\),/);
  assert.doesNotMatch(rule, /(?:^|[;\n])\s*(?:opacity|position|pointer-events):/);
  assert.match(podium, /--result-scene-decoration:.*\n/);
  assert.doesNotMatch(podium, /#race-overlay[^\s{]*\s*\{\s*background:/);
});

const luminance = rgb => rgb.map(channel => channel / 255)
  .map(channel => channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4)
  .reduce((sum, channel, index) => sum + channel * [.2126, .7152, .0722][index], 0);

test('even white scenery behind translucent areas keeps normal-size result copy at 4.5:1', () => {
  const tint = results.match(/--result-scene-ink:\s*(\d+) (\d+) (\d+)/)?.slice(1).map(Number);
  assert.ok(tint, 'a single RGB tint under all text');
  const alphas = [...results.matchAll(/--result-scene-(edge|reading)-alpha:\s*([.\d]+);/g)];
  assert.ok(alphas.filter(match => match[1] === 'edge').length >= 3, 'wide, default and compact viewports');
  for (const [, region, value] of alphas) {
    const alpha = Number(value);
    const brightestScene = tint.map(channel => channel * alpha + 255 * (1 - alpha));
    const copy = luminance([177, 194, 205]); // #b1c2cd, small result rank suffix
    assert.ok((copy + .05) / (luminance(brightestScene) + .05) >= 4.5, region + ' contrast');
    assert.ok(alpha <= .90, region + ' still shows the scene');
  }
});

test('result transparency falls back to a solid surface for both accessibility preferences', () => {
  assert.match(results, /@media \(prefers-reduced-transparency: reduce\)\s*\{[\s\S]*?background:\s*#[\da-f]{6};/);
  assert.match(results, /@media \(forced-colors: active\)\s*\{[\s\S]*?background:\s*Canvas;/);
});
