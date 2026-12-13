import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';

test('the visual replay runner rejects malformed deterministic seeds before opening the browser', () => {
  const env = { ...process.env, ATLAS_RNG_SEED:'4294967296', ATLAS_QUALITY:'invalid' };
  const result=spawnSync(process.execPath, ['scripts/verify-track-atlas-browser.mjs','aurora'], { env, encoding:'utf8' });
  assert.equal(result.status,1);
  assert.match(result.stderr,/ATLAS_RNG_SEED requires an unsigned 32-bit decimal integer/);
});

test('seeded QA pages replay the same sequence without altering ordinary Node randomness', async () => {
  const { runInNewContext } = await import('node:vm');
  const { parseAtlasRngSeed, seedAtlasPageRng } = await import('../scripts/atlas-rng.mjs');
  assert.equal(parseAtlasRngSeed(undefined),null);
  assert.equal(parseAtlasRngSeed('4294967295'),4294967295);
  for (const raw of ['', '-1', '1.2', '1e5', '0x30', '10737418240'])
    assert.throws(()=>parseAtlasRngSeed(raw), /ATLAS_RNG_SEED/);
  const capture = seed=>runInNewContext(`(${seedAtlasPageRng})(${seed});[Math.random(),Math.random(),Math.random()]`);
  const random = Math.random;
  assert.deepEqual(Array.from(capture(0)),Array.from(capture(0)));
  assert.notDeepEqual(Array.from(capture(0)),Array.from(capture(1)));
  assert.equal(Math.random,random);
});
