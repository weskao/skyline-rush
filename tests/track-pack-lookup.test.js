import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';

// Execute the controller's real lookup with a counted manifest builder. No DOM,
// worker or CacheStorage is needed to isolate descriptor construction.
function fixture() {
  const source = readFileSync(new URL('../src/track-pack-ui.ts', import.meta.url), 'utf8');
  const start = source.indexOf('  const idOf = '), end = source.indexOf('  const labelOf = ', start);
  assert.ok(start >= 0 && end > start);
  let graphics = { quality: 'high', ultra: false }, builds = 0;
  const trackAssetPack = (id, quality, ultra) => {
    builds++;
    return ['coast', 'neon'].includes(id) ? { id, quality, ultra } : null;
  };
  const lookup = new Function('getGraphics', 'trackAssetPack', stripTypeScriptTypes(source.slice(start, end)) + '\nreturn packFor;')(() => graphics, trackAssetPack);
  return { lookup, get builds() { return builds; }, quality(quality, ultra = false) { graphics = { quality, ultra }; } };
}

test('repeated card and summary lookups reuse one descriptor per track', () => {
  const f = fixture();
  const coast = f.lookup('coast'), neon = f.lookup('neon');
  for (let i = 0; i < 100; i++) {
    assert.equal(f.lookup('coast'), coast);
    assert.equal(f.lookup('neon'), neon);
  }
  assert.equal(f.builds, 2);
  assert.equal(f.lookup(null), null);
});

test('quality changes release the old tier and preserve correct descriptors', () => {
  const f = fixture();
  const high = f.lookup('coast');
  f.quality('high', true);
  const ultra = f.lookup('coast');
  assert.equal(ultra.ultra, true);
  assert.notEqual(ultra, high);
  assert.equal(f.lookup('coast'), ultra);
  f.quality('low');
  assert.equal(f.lookup('coast').quality, 'low');
  f.quality('high');
  assert.notEqual(f.lookup('coast'), high, 'previous tiers are not retained');
  assert.equal(f.builds, 4);
  assert.equal(f.lookup('unknown'), null);
});
