import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { conceptFor, sheetPlan } from '../scripts/motorsport-visual-sheet-plan.mjs';
import { evidenceSurfaces, evidenceViewports } from './helpers/motorsport-visual-matrix.mjs';

test('visual sheet uses the matching new HUD orientation and has a Settings concept', () => {
  const cases = [[1440, 900, 'desktop'], [1920, 1080, 'desktop'], [320, 568, 'portrait'],
    [390, 844, 'portrait'], [820, 1180, 'portrait'], [844, 390, 'landscape']];
  for (const [width, height, orientation] of cases)
    for (const surface of ['race', 'countdown', 'flight'])
      assert.match(conceptFor(surface, { width, height }), new RegExp(`/color-followup/race-hud-${orientation}\\.webp$`));
  assert.match(conceptFor('settings', evidenceViewports[0]), /\/color-followup\/settings-overhaul\.webp$/);
  for (const viewport of evidenceViewports) for (const surface of evidenceSurfaces)
    assert.ok(existsSync(conceptFor(surface, viewport)));
});

test('Mode points to its pinned capture even when Playwright directories differ', t => {
  const root = mkdtempSync(join(tmpdir(), 'motorsport-sheet-plan-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const side of ['baseline', 'redesign', 'candidate', 'mode-reference']) {
    const folder = join(root, side, `test-path-${side}`);
    mkdirSync(folder, { recursive: true });
    const records = (side === 'mode-reference' ? ['modes'] : evidenceSurfaces)
      .map(surface => ({ surface, screenshot: `${surface}.png` }));
    writeFileSync(join(folder, 'visual-records.json'), JSON.stringify({
      sha: `sha-of-${side}`, viewport: evidenceViewports[0], locale: 'zh-TW', records,
    }));
  }
  const sheets = sheetPlan(root);
  assert.equal(sheets.length, evidenceSurfaces.length);
  const mode = sheets.find(({ filename }) => filename === '1440x900-zh-TW-modes.png');
  assert.deepEqual(mode.captures[1], {
    side: 'mode-reference', sha: 'sha-of-mode-reference', path: 'mode-reference/test-path-mode-reference/modes.png',
  });
  assert.equal(sheets.find(({ filename }) => filename.endsWith('-race.png')).captures[1].side, 'redesign');
  writeFileSync(join(root, 'mode-reference/test-path-mode-reference/visual-records.json'), JSON.stringify({
    sha: 'broken-mode', viewport: evidenceViewports[0], locale: 'zh-TW', records: [],
  }));
  assert.throws(() => sheetPlan(root), /Missing or invalid screenshot: mode-reference\/1440x900-zh-TW\/modes/);
});
