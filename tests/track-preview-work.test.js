import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTrackPreviewWork } from '../src/track-preview-work.ts';

test('optional track work yields a painted frame and cancels a superseded selection', async () => {
  const frames = new Map();
  let id = 0;
  const work = createTrackPreviewWork(callback => (frames.set(++id, callback), id), id => { frames.delete(id); });
  const paint = () => { const queue = [...frames.values()]; frames.clear(); for (const tick of queue) tick(0); };
  const seen = [];
  work.schedule(async signal => { seen.push(['old', signal]); });
  paint();
  assert.deepEqual(seen, []);
  work.schedule(async signal => { seen.push(['new', signal]); await new Promise(() => {}); });
  paint();
  assert.deepEqual(seen, []);
  paint();
  assert.deepEqual(seen.map(([which]) => which), ['new']);
  assert.equal(seen[0][1].aborted, false);
  work.cancel();
  assert.equal(seen[0][1].aborted, true);
  assert.equal(frames.size, 0);
});
