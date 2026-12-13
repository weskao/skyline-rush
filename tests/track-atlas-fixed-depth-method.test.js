import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import * as fixed from '../scripts/atlas-fixed-poses.mjs';

test('direct opaque depth is supported for fixed chase views, but not re-entry, gallery or cockpit', () => {
  const resolve = fixed.resolveAtlasDepthMethod;
  assert.equal(typeof resolve, 'function');
  assert.equal(resolve(undefined, false, false), 'color');
  assert.equal(resolve('direct', true, false), 'direct');
  assert.equal(resolve('direct', false, true), 'direct');
  assert.throws(() => resolve('direct', false, false), /Direct depth requires a full replay or a fixed chase pose/);
  assert.throws(() => resolve('albedo', false, true), /Unknown atlas depth method/);

  const script = new URL('../scripts/verify-track-atlas-browser.mjs', import.meta.url);
  const result = spawnSync(process.execPath, [script.pathname, 'cosmic'], {
    encoding: 'utf8', timeout: 10000, env: {
      ...process.env, ATLAS_DEPTH_METHOD: 'direct', ATLAS_FIXED_M: '1610', ATLAS_FIXED_CAMERA: 'cockpit',
    },
  });
  assert.ifError(result.error);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Direct depth requires a full replay or a fixed chase pose/);
});

test('fixed direct depth self-checks the probe and records its method separately from the screenshot', () => {
  const runner = readFileSync(new URL('../scripts/verify-track-atlas-browser.mjs', import.meta.url), 'utf8');
  const fixture = readFileSync(new URL('./fixtures/track-atlas-run.html', import.meta.url), 'utf8');
  const block = runner.slice(runner.indexOf('await page.goto'), runner.indexOf('if (reentry) {'));
  assert.match(block, /depthMethod\s*===\s*'direct'[\s\S]*?atlasCoverageSelfCheck[\s\S]*?atlasFixedPose/);
  assert.match(block, /fixed-poses\.json[^;]*depthMethod/);
  assert.match(fixture, /atlasFixedPose\s*=[^\n]*depthMethod='color'/);
  assert.match(fixture, /depth:.*depthMethod==='direct'\s*\?\s*measureDirectOpaqueAvatarCoverage/s);
});
