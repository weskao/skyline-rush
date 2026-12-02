import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../src/track-pack-ui.ts', import.meta.url), 'utf8');
const body = source.slice(source.indexOf('  async function publishCached('), source.indexOf('  async function install('))
  .replace('pack: TrackAssetPack): Promise<void>', 'pack)').replace('new Promise<void>', 'new Promise');

for (const mode of ['ack', 'timeout', 'post-error']) test('track worker notification releases its channel: ' + mode, async () => {
  const timers = new Map(), ports = [];
  let seq = 0, message;
  const port = () => {
    const value = { onmessage: null, closes: 0, close() { this.closes++; } };
    ports.push(value);
    return value;
  };
  const channel = class { port1 = port(); port2 = port(); };
  const navigator = { serviceWorker: { controller: {
    postMessage(payload, transfer) {
      message = payload;
      assert.equal(transfer[0], ports[1]);
      if (mode === 'post-error') throw Error('worker unavailable');
    },
  } } };
  const publish = new Function('navigator', 'MessageChannel', 'setTimeout', 'clearTimeout', 'baseUrl',
    body + '\nreturn publishCached;')(navigator, channel, fn => { timers.set(++seq, fn); return seq; },
    id => timers.delete(id), 'https://example.test/');
  const pending = publish({ assets: [{ url: 'track.bin' }] });
  assert.deepEqual(message.urls, ['https://example.test/track.bin']);
  if (mode === 'post-error') await assert.rejects(pending, /worker unavailable/);
  else {
    const ack = ports[0].onmessage, timeout = [...timers.values()][0];
    if (mode === 'ack') ack(); else timeout();
    await pending;
    // Even a previously queued callback must not repeat cleanup.
    ack(); timeout();
  }
  assert.equal(timers.size, 0, 'no outstanding timer');
  assert.equal(ports[0].onmessage, null, 'release message handler');
  assert.equal(ports[0].closes, 1);
  assert.equal(ports[1].closes, mode === 'post-error' ? 1 : 0, 'only close an untransferred port');
});
