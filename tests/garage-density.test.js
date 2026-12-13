import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const css = readFileSync(new URL('../src/garage-section-layout.css', import.meta.url), 'utf8');
const store = readFileSync(new URL('../src/wave3-demo-store.css', import.meta.url), 'utf8');
const rule = selector => css.match(new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\{([^}]*)\\}`))?.[1] ?? '';

// Mirrors the CSS arithmetic: store panel width, the three-column showroom at ≥730px
// (16% filters, 27% checkout, two 10px gaps) and auto-fill cards of at least 138px with 10px gaps.
const columns = (viewport, vw, max) => {
  const panel = Math.min(Math.max(580, viewport * vw), max) - 30;
  const catalog = panel * (1 - .16 - .27) - 20;
  return Math.floor((catalog + 10) / 148);
};

test('ultrawide Trial Shop gives the catalog more width than the 16:9 desktop panel', () => {
  const body = rule('#garage-screen[data-garage-layout="ultrawide"] .garage-layout[data-demo-store]');
  assert.match(body, /grid-template-columns:\s*minmax\(0, 1fr\) clamp\(580px, 60vw, 1600px\)/);
  assert.match(css, /clamp\(580px, 67vw, 1050px\)/, 'desktop panel unchanged');
  assert.match(store, /minmax\(min\(100%, 138px\), 1fr\)/);
  for (const width of [2100, 2560, 3440]) assert.ok(columns(width, .6, 1600) >= 4, `${width}px`);
  assert.ok(columns(2100, .67, 1050) < 4, 'the old cap left ultrawide at three columns');
  for (const width of [1440, 1920]) assert.ok(columns(width, .67, 1050) >= 3, `${width}px desktop`);
});
