import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { watchDrive } from '../scripts/atlas-drive-watch.mjs';

const quick = { stallMs: 40, limitMs: 400, everyMs: 1, errors: [], finished: snap => snap.done };

test('a drive that finishes is not stopped', async () => {
  let frames = 0;
  const { snap, stopped } = await watchDrive({ ...quick, read: async () => ({ frames: ++frames, done: frames === 5 }) });
  assert.deepEqual([snap.frames, stopped], [5, null]);
});

test('a page error, a stalled frame counter and an endless race each end the drive', async () => {
  const errors = [];
  let frames = 0;
  const failed = await watchDrive({ ...quick, errors, read: async () => { if (++frames === 3) errors.push('pageerror: probe threw'); return { frames }; } });
  assert.equal(failed.stopped, 'pageerror: probe threw');
  assert.match((await watchDrive({ ...quick, read: async () => ({ frames: 25 }) })).stopped, /no new frame .* after frame 25/);
  assert.match((await watchDrive({ ...quick, read: async () => ({ frames: ++frames }) })).stopped, /did not finish/);
});

test('a car held in place ends the drive while frames still arrive', async () => {
  let frames = 0;
  const { stopped } = await watchDrive({ ...quick, read: async () => ({ frames: ++frames, distance: 2589 }) });
  assert.match(stopped, /held at 2589 m/);
});

test('a page that stops answering ends the drive', async () => {
  await assert.rejects(watchDrive({ ...quick, read: () => new Promise(() => {}) }), /stopped answering/);
});

test('both drives use the watch and turn a stop into a written summary and a failing exit', () => {
  for (const track of ['tokyo', 'harbor']) {
    const source = readFileSync(new URL(`../scripts/verify-${track}-atlas-drive.mjs`, import.meta.url), 'utf8');
    assert.match(source, /await watchDrive\(\{/);
    assert.match(source, /catch \(error\) \{[^}]*writeFileSync\([^}]*summary\.json[^}]*\}[^}]*process\.exitCode = 1;/s);
    assert.doesNotMatch(source, /3_000_000/);
  }
});
