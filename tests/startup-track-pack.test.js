import test from 'node:test';
import assert from 'node:assert/strict';
import { ensureStartupTrackPack } from '../src/startup-track-pack.ts';

for (const initial of ['missing', 'update']) test(`startup waits for ${initial} pack and verification`, async () => {
  let status = initial, release, installs = 0;
  const states = [];
  const pending = ensureStartupTrackPack({ status: async () => status, updateRequired: async () => initial === 'update' && status !== 'ready',
    install: async report => { installs++; report({ done: 1, total: 2 }); await new Promise(resolve => { release = resolve; }); report({ done: 2, total: 2 }); status = 'ready'; },
  }, (phase, percent) => states.push([phase, percent]));
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(installs, 1);
  assert.deepEqual(states, [['checking', 0], [initial === 'update' ? 'updating' : 'downloading', 0], [initial === 'update' ? 'updating' : 'downloading', 50]]);
  release();
  assert.equal(await pending, 'ready');
  assert.deepEqual(states.at(-1), ['verifying', 100]);
});

test('current verified pack never downloads again', async () => {
  assert.equal(await ensureStartupTrackPack({ status: async () => 'ready', updateRequired: async () => false,
    install: async () => assert.fail('unexpected transfer') }), 'ready');
});

test('adding startup assets and retrying an asset only redistributes remaining progress', async () => {
  let status = 'missing';
  const percentages = [];
  let verify = false;
  await ensureStartupTrackPack({ status: async () => status, updateRequired: async () => false,
    install: async report => {
      for (const [done, total] of [[1, 2], [1, 4], [0, 4], [1, 4], [2, 4], [4, 4]]) report({ done, total });
      assert.deepEqual(percentages, [0, 50, 50, 50, 50, 67, 99]);
      assert.equal(verify, false, 'verification starts after installation resolves');
      status = 'ready';
    },
  }, (phase, percent) => {
    if (phase === 'downloading') percentages.push(percent);
    if (phase === 'verifying') verify = true;
  });
  assert.equal(verify, true);
});

test('stale other tier is updated even when current tier is ready', async () => {
  let stale = true;
  assert.equal(await ensureStartupTrackPack({ status: async () => 'ready', updateRequired: async () => stale,
    install: async () => { stale = false; } }), 'ready');
  assert.equal(stale, false);
});

test('failed or incomplete installation never reports ready', async () => {
  for (const install of [async () => { throw Error('network'); }, async () => {}]) {
    await assert.rejects(ensureStartupTrackPack({ status: async () => 'missing', updateRequired: async () => false, install }));
  }
});

test('unavailable persistent storage keeps the existing online fallback', async () => {
  assert.equal(await ensureStartupTrackPack({ status: async () => 'unavailable', updateRequired: async () => false,
    install: async () => assert.fail('unavailable cache') }), 'unavailable');
});
