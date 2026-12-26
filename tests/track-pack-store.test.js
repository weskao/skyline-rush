import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createTrackPackStore, assetCacheKey, ASSET_CACHE, INDEX_CACHE, PACK_CACHE } from '../src/track-pack-store.ts';

class MemoryCache {
  values = new Map();
  url(key) { return typeof key === 'string' ? key : key.url; }
  async match(key) { return this.values.get(this.url(key))?.clone(); }
  async put(key, response) { this.values.set(this.url(key), response.clone()); }
  async delete(key) { return this.values.delete(this.url(key)); }
  async keys() { return [...this.values.keys()].map(url => new Request(url)); }
}
class MemoryStorage {
  caches = new Map();
  async open(name) { if (!this.caches.has(name)) this.caches.set(name, new MemoryCache()); return this.caches.get(name); }
}
const sha = text => createHash('sha256').update(text).digest('hex');
const pack = (version = '1.0.0', payload = 'track-data') => ({
  trackId: 'coast', version, tier: 'high', preset: 'track', signature: `${version}:${sha(payload)}`,
  assets: [{ url: 'models/coast-scenery/coast-scenery.glb', sha256: sha(payload), bytes: payload.length }],
});
const create = (storage, requests, payload = 'track-data') => createTrackPackStore({ storage,
  baseUrl: 'https://game.example/skyline-rush/',
  fetchAsset: async request => {
    requests.push(String(request));
    return new Response(payload, { status: 200, headers: { 'content-type': 'model/gltf-binary' } });
  },
});

test('download once, verify real Cache Storage bytes and reuse after reload', async () => {
  const storage = new MemoryStorage(), requests = [], bundle = pack();
  const store = create(storage, requests);
  assert.equal(await store.status(bundle), 'missing');
  const progress = [];
  await store.download(bundle, item => progress.push(item));
  assert.equal(requests.length, 1);
  assert.equal(await store.status(bundle), 'ready');
  assert.deepEqual(progress.map(item => item.done), [1]);
  await create(storage, requests).download(bundle);
  assert.equal(requests.length, 1, 'already verified assets are reused');
  const cache = await storage.open(ASSET_CACHE);
  await cache.delete(assetCacheKey('https://game.example/skyline-rush/', bundle.assets[0], bundle.version));
  assert.equal(await store.status(bundle), 'missing', 'evicted files are not reported as downloaded');
});

test('installed pack verification overlaps cache reads without opening a request for every asset at once', async () => {
  const storage = new MemoryStorage(), store = create(storage, []);
  const bundle = pack();
  bundle.assets = Array.from({ length: 24 }, (_, i) => ({ ...bundle.assets[0], url: `models/part-${i}.glb` }));
  await store.download(bundle);
  let inFlight = 0, peak = 0;
  for (const name of [ASSET_CACHE, INDEX_CACHE]) {
    const cache = await storage.open(name);
    const match = cache.match.bind(cache);
    cache.match = async key => {
      peak = Math.max(peak, ++inFlight);
      try {
        await new Promise(resolve => setImmediate(resolve));
        return await match(key);
      } finally { inFlight--; }
    };
  }
  assert.equal(await store.status(bundle), 'ready');
  assert.ok(peak > 1 && peak <= 4, `peak concurrent Cache reads: ${peak}`);
});

test('the first invalid asset still determines status when a later read fails', async () => {
  const storage = new MemoryStorage(), store = create(storage, []);
  const bundle = pack(), first = bundle.assets[0], second = { ...first, url: 'models/later.glb' };
  bundle.assets = [first, second];
  await store.download(bundle);
  const assets = await storage.open(ASSET_CACHE);
  const base = 'https://game.example/skyline-rush/';
  await assets.delete(assetCacheKey(base, first, bundle.version));
  const match = assets.match.bind(assets);
  assets.match = async key => {
    if (key === assetCacheKey(base, second, bundle.version)) throw Error('temporary read failure');
    return match(key);
  };
  assert.equal(await store.status(bundle), 'missing');
});

test('changing only map version reuses checksummed assets without network', async () => {
  const storage = new MemoryStorage(), requests = [], store = create(storage, requests);
  await store.download(pack());
  assert.equal(await store.status(pack('1.0.1')), 'update');
  await store.download(pack('1.0.1'));
  assert.equal(requests.length, 1);
  assert.equal(await store.status(pack('1.0.1')), 'ready');
});

test('new bytes at an old URL never reuse a stale hash', async () => {
  const storage = new MemoryStorage(), requests = [];
  await create(storage, requests).download(pack());
  const changed = pack('1.0.1', 'new-data');
  assert.equal(await create(storage, requests).status(changed), 'update');
  await create(storage, requests, 'new-data').download(changed);
  assert.equal(requests.length, 2);
  assert.equal(await create(storage, requests).status(changed), 'ready');
  assert.equal(await create(storage, requests).status(pack()), 'update');
});

test('invalid content or interrupted network cannot mark pack ready', async () => {
  const storage = new MemoryStorage(), requests = [], bundle = pack();
  const broken = create(storage, requests, 'wrong-data');
  await assert.rejects(broken.download(bundle), /checksum/i);
  assert.equal(await broken.status(bundle), 'missing');
  await create(storage, requests).download(bundle);
  assert.equal(await broken.status(bundle), 'ready');
});

test('different maps share the same verified file without a second network transfer', async () => {
  const storage = new MemoryStorage(), requests = [], store = create(storage, requests);
  const one = pack(), two = { ...pack(), trackId: 'spiral', signature: 'spiral:one' };
  await store.download(one);
  await store.download(two);
  assert.equal(requests.length, 1);
  assert.equal(await store.status(one), 'ready');
  assert.equal(await store.status(two), 'ready');
});

test('map update frees unused old bytes without evicting assets shared by another map', async () => {
  const storage = new MemoryStorage(), requests = [], store = create(storage, requests);
  const original = pack(), shared = { ...pack(), trackId: 'spiral', signature: 'spiral:v1' };
  await store.download(original);
  await store.download(shared);
  await create(storage, requests, 'new-data').download(pack('1.0.1', 'new-data'));
  const cache = await storage.open(ASSET_CACHE);
  const oldKey = assetCacheKey('https://game.example/skyline-rush/', original.assets[0], original.version);
  assert.ok(await cache.match(oldKey), 'older bytes still belong to the second map');
  await store.download({ ...pack('1.0.2', 'new-data'), trackId: 'spiral', signature: 'spiral:v2' });
  assert.equal(await cache.match(oldKey), undefined, 'old hash is unreferenced and reclaimed');
});

test('a shared unchecksummed HDRI is reused across independently updated map versions', async () => {
  const storage = new MemoryStorage(), requests = [], store = create(storage, requests);
  const shared = { url: 'environments/sky/shared.hdr', sha256: '', bytes: 10, revision: 'shared-hdri-v1' };
  const coast = { ...pack(), assets: [shared], signature: 'coast-v1' };
  const neon = { ...pack('2.0.0'), trackId: 'neon', assets: [shared], signature: 'neon-v2' };
  await store.download(coast);
  await store.download(neon);
  assert.equal(requests.length, 1, 'independent map release does not re-download the shared HDRI');
  assert.equal(await store.status(coast), 'ready');
  assert.equal(await store.status(neon), 'ready');
  const replaced = { ...neon, signature: 'neon-v3', assets: [{ ...shared, revision: 'shared-hdri-v2' }] };
  assert.equal(await store.status(replaced), 'update', 'changing the shared resource revision invalidates the receipt');
});

test('first-time online play needs no mandatory download, but an installed old release does', async () => {
  const storage = new MemoryStorage(), requests = [], service = create(storage, requests);
  assert.equal(await service.updateRequired(pack('1.0.1')), false);
  await service.download(pack());
  assert.equal(await service.updateRequired(pack('1.0.1')), true);
  await service.download(pack('1.0.1'));
  assert.equal(await service.updateRequired(pack('1.0.1')), false);
});
test('quality-switch does not bypass a mandatory old map version', async () => {
  const storage = new MemoryStorage(), service = create(storage, []);
  await service.download({ ...pack(), tier: 'low', signature: 'low:v1' });
  assert.equal(await service.updateRequired({ ...pack('1.0.1'), tier: 'high' }), true);
  await service.download(pack('1.0.1'));
  assert.equal(await service.updateRequired(pack('1.0.1')), false);
});
test('same-release art signature change also requires an update', async () => {
  const storage = new MemoryStorage(), service = create(storage, []);
  await service.download(pack());
  assert.equal(await service.updateRequired({ ...pack(), signature: 'art-changed' }), true);
});
test('failed update cannot clear a previous mandatory update', async () => {
  const storage = new MemoryStorage(), requests = [];
  await create(storage, requests).download(pack());
  await assert.rejects(create(storage, requests, 'wrong-data').download(pack('1.0.1', 'new-data')), /checksum/i);
  assert.equal(await create(storage, requests).updateRequired(pack('1.0.1', 'new-data')), true);
});

test('a new pack cannot publish assets against an older cleanup receipt snapshot', async () => {
  const storage = new MemoryStorage();
  const store = createTrackPackStore({ storage, baseUrl: 'https://game.example/', fetchAsset: async () => new Response('track') });
  const one = { trackId: 'coast', version: '1.0.0', tier: 'low', preset: 'track', signature: 'coast', assets: [{ url: 'coast.jpg', sha256: '', bytes: 5 }] };
  const two = { ...one, trackId: 'neon', signature: 'neon', assets: [{ ...one.assets[0], url: 'neon.jpg' }] };
  const receipts = await storage.open(PACK_CACHE), keys = receipts.keys.bind(receipts);
  let snapshotTaken, releaseSnapshot;
  const snapshot = new Promise(resolve => { snapshotTaken = resolve; });
  const release = new Promise(resolve => { releaseSnapshot = resolve; });
  let first = true;
  receipts.keys = async () => {
    const saved = await keys();
    if (first) { first = false; snapshotTaken(); await release; }
    return saved;
  };
  const previous = store.download(one);
  await snapshot;
  const next = store.download(two);
  // Allow the new install to run while the earlier cleanup is suspended.
  await new Promise(resolve => setImmediate(resolve));
  releaseSnapshot();
  await Promise.all([previous, next]);
  assert.equal(await store.status(one), 'ready');
  assert.equal(await store.status(two), 'ready');
});

test('remaining size counts only missing cache keys and discloses unknown file sizes', async () => {
  const storage = new MemoryStorage(), requests = [], store = create(storage, requests);
  const cached = pack();
  await store.download(cached);
  const bundle = { ...cached, assets: [...cached.assets,
    { url: 'missing.glb', sha256: '', bytes: 2500000 }, { url: 'teaser.jpg', sha256: '', bytes: 0 }] };
  assert.deepEqual(await store.remainingSize(bundle), { bytes: 2500000, unknown: 1 });
  assert.deepEqual(await store.remainingSize(bundle, { 'teaser.jpg': 178548 }), { bytes: 2678548, unknown: 0 });
  assert.deepEqual(await store.remainingSize(cached), { bytes: 0, unknown: 0 });
  assert.equal(requests.length, 1, 'a size estimate does not download assets');
});

test('superseded size estimates stop cache reads without downloading anything', async () => {
  const storage = new MemoryStorage(), requests = [], store = create(storage, requests);
  const controller = new AbortController(), cache = await storage.open(ASSET_CACHE);
  const bundle = { ...pack(), assets: [{ url: 'old.glb', bytes: 3 }, { url: 'never-read.glb', bytes: 5 }] };
  let reads = 0;
  cache.match = async () => { reads++; controller.abort(); return undefined; };
  await assert.rejects(store.remainingSize(bundle, {}, controller.signal), { name: 'AbortError' });
  assert.equal(reads, 1);
  assert.equal(requests.length, 0);
});

const transportPack = {
  ...pack(), signature: 'transport-test',
  assets: ['first', 'second', 'third', 'fourth'].map(name => ({ url: name + '.bin', sha256: sha(name), bytes: name.length })),
};
const turn = () => new Promise(resolve => setImmediate(resolve));
const until = async (predicate) => {
  for (let i = 0; i < 100; i++) {
    if (predicate()) return;
    await new Promise(resolve => setTimeout(resolve, 10));
  }
  assert.ok(predicate(), 'expected the next download or progress update');
};

test('a standalone track overlaps only two verified transfers and does not publish an incomplete pack', async () => {
  const storage = new MemoryStorage(), queue = [], progress = [], control = new AbortController();
  let peak = 0;
  const pending = new Map();
  const store = createTrackPackStore({ storage, baseUrl: 'https://game.example/', fetchAsset: (request, { signal }) => {
    const name = new URL(request).pathname.split('/').pop().split('.')[0];
    queue.push(name);
    return new Promise((resolve, reject) => {
      const stop = () => { pending.delete(name); reject(signal.reason); };
      signal.addEventListener('abort', stop, { once: true });
      pending.set(name, () => { pending.delete(name); signal.removeEventListener('abort', stop); resolve(new Response(name)); });
      peak = Math.max(peak, pending.size);
    });
  } });
  const task = store.download(transportPack, state => progress.push(state.done), control.signal);
  try {
    await turn();
    assert.deepEqual(queue, ['first', 'second'], 'the second request need not wait for the first response');
    assert.equal(await store.status(transportPack), 'missing');
    assert.deepEqual(await (await storage.open(INDEX_CACHE)).keys(), []);
    pending.get('second')();
    await until(() => pending.has('third'));
    assert.deepEqual(progress, [1]);
    pending.get('third')();
    await until(() => pending.has('fourth'));
    pending.get('fourth')();
    await until(() => progress.length === 3);
    assert.equal(await store.status(transportPack), 'missing');
    assert.deepEqual(await (await storage.open(INDEX_CACHE)).keys(), []);
    pending.get('first')();
    assert.deepEqual(await task, { done: 4, total: 4, downloaded: 4, reused: 0 });
    assert.deepEqual(progress, [1, 2, 3, 4]);
    assert.equal(peak, 2);
    assert.equal(await store.status(transportPack), 'ready');
  } finally {
    control.abort();
    await task.catch(() => {});
  }
});

test('a bad checksum aborts a sibling transfer and never publishes a partial receipt', async () => {
  const storage = new MemoryStorage();
  const started = [];
  let aborted = false, retry = false;
  const store = createTrackPackStore({ storage, baseUrl: 'https://game.example/', fetchAsset: (request, { signal }) => {
    const name = new URL(request).pathname.split('/').pop().split('.')[0];
    started.push(name);
    if (retry) return Promise.resolve(new Response(name));
    if (name === 'first') return Promise.resolve(new Response('incorrect'));
    return new Promise((_, reject) => signal.addEventListener('abort', () => {
      aborted = true; reject(signal.reason);
    }, { once: true }));
  } });
  await assert.rejects(store.download(transportPack), /checksum/i);
  assert.deepEqual(started, ['first', 'second']);
  assert.equal(aborted, true);
  assert.equal(await store.status(transportPack), 'missing');
  assert.deepEqual(await (await storage.open(INDEX_CACHE)).keys(), []);
  retry = true;
  await store.download(transportPack);
  assert.equal(await store.status(transportPack), 'ready');
});

test('cancellation during an asset body does not commit a selected pack', async () => {
  const storage = new MemoryStorage(), control = new AbortController();
  let release;
  const held = new Promise(resolve => { release = resolve; });
  const started = [];
  const store = createTrackPackStore({ storage, baseUrl: 'https://game.example/', fetchAsset: async request => {
    const name = new URL(request).pathname.split('/').pop().split('.')[0];
    started.push(name);
    const response = new Response(name);
    const read = response.arrayBuffer.bind(response);
    response.arrayBuffer = async () => { await held; return read(); };
    return response;
  } });
  const task = store.download(transportPack, undefined, control.signal);
  try { await until(() => started.length === 2); }
  finally { control.abort(); release(); await assert.rejects(task, { name: 'AbortError' }); }
  assert.deepEqual(started, ['first', 'second']);
  assert.equal(await store.status(transportPack), 'missing');
  assert.deepEqual(await (await storage.open(INDEX_CACHE)).keys(), []);
});

test('individual installs share one ten-file budget and a queued cancellation never starts a request', async () => {
  const storage = new MemoryStorage();
  const started = [];
  const controls = Array.from({ length: 6 }, () => new AbortController());
  const store = createTrackPackStore({ storage, baseUrl: 'https://game.example/', fetchAsset: (request, { signal }) => {
    started.push(new URL(request).pathname);
    return new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true }));
  } });
  const jobs = controls.map((control, index) => store.download({
    ...transportPack, trackId: 'track-' + index, signature: 'asset-window-' + index,
    assets: transportPack.assets.map(asset => ({ ...asset, url: index + '/' + asset.url })),
  }, undefined, control.signal));
  const settled = Promise.allSettled(jobs);
  try {
    await until(() => started.length >= 10);
    assert.equal(started.length, 10);
    assert.equal(started.some(url => url.startsWith('/5/')), false);
    controls.at(-1).abort();
    await assert.rejects(jobs.at(-1), { name: 'AbortError' });
    assert.equal(started.length, 10);
  } finally {
    controls.forEach(control => control.abort());
    await settled;
  }
});

test('simultaneous independent packs reuse a verified in-flight asset body', async () => {
  const storage = new MemoryStorage(), requests = [];
  let release;
  const held = new Promise(resolve => { release = resolve; });
  const coast = pack(), other = { ...coast, trackId: 'spiral', signature: 'shared-in-flight' };
  const store = createTrackPackStore({ storage, baseUrl: 'https://game.example/', fetchAsset: async url => {
    requests.push(url); await held; return new Response('track-data');
  } });
  const tasks = [store.download(coast), store.download(other)];
  const result = Promise.all(tasks);
  try {
    await turn();
    assert.equal(requests.length, 1, 'the other pack must join the existing download');
    assert.equal(await store.status(other), 'missing', 'an in-flight download is not an installed pack');
  } finally { release(); await result; }
  assert.deepEqual((await result).map(progress => [progress.downloaded, progress.reused]), [[1, 0], [0, 1]]);
  assert.equal(await store.status(coast), 'ready');
  assert.equal(await store.status(other), 'ready');
});

test('a live follower retries only after the shared producer is cancelled', async () => {
  const storage = new MemoryStorage(), author = new AbortController(), requests = [];
  const coast = pack(), other = { ...coast, trackId: 'spiral', signature: 'shared-abort-retry' };
  const store = createTrackPackStore({ storage, baseUrl: 'https://game.example/', fetchAsset: async (url, { signal }) => {
    requests.push(url);
    if (requests.length > 1) return new Response('track-data');
    return new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true }));
  } });
  const owner = store.download(coast, undefined, author.signal);
  const result = assert.rejects(owner, { name: 'AbortError' });
  await until(() => requests.length === 1);
  const follower = store.download(other);
  try {
    await turn();
    assert.equal(requests.length, 1, 'a live follower must wait until cancellation rather than duplicating eagerly');
  } finally { author.abort(); await result; await follower; }
  assert.equal(requests.length, 2, 'the later request replaced the cancelled producer');
  assert.equal(await store.status(coast), 'missing');
  assert.equal(await store.status(other), 'ready');
});

test('cancelling a shared-file follower does not cancel the producer or mark the follower ready', async () => {
  const storage = new MemoryStorage(), reader = new AbortController();
  const coast = pack(), other = { ...coast, trackId: 'spiral', signature: 'cancel-only-follower' };
  let finish;
  const held = new Promise(resolve => { finish = resolve; });
  const signals = [];
  const store = createTrackPackStore({ storage, baseUrl: 'https://game.example/', fetchAsset: async (_url, { signal }) => {
    signals.push(signal);
    await held;
    signal.throwIfAborted();
    return new Response('track-data');
  } });
  const owner = store.download(coast);
  await until(() => signals.length === 1);
  const follower = store.download(other, undefined, reader.signal);
  const result = assert.rejects(follower, { name: 'AbortError' });
  try {
    await turn();
    assert.equal(signals.length, 1);
    reader.abort();
    await result;
    assert.equal(signals[0].aborted, false);
    assert.equal(await store.status(other), 'missing');
  } finally { reader.abort(); finish(); await owner; await result; }
  assert.equal(await store.status(coast), 'ready');
});

test('a shared checksum failure reaches both packs without accepting or re-fetching corrupt bytes', async () => {
  const storage = new MemoryStorage();
  let finish, requests = 0;
  const held = new Promise(resolve => { finish = resolve; });
  const coast = pack(), other = { ...coast, trackId: 'spiral', signature: 'shared-broken-asset' };
  const store = createTrackPackStore({ storage, baseUrl: 'https://game.example/', fetchAsset: async () => {
    requests++; await held; return new Response('corrupt-data');
  } });
  const tasks = [store.download(coast), store.download(other)];
  const settled = Promise.all(tasks.map(task => assert.rejects(task, /checksum/i)));
  await turn();
  finish();
  await settled;
  assert.equal(requests, 1);
  assert.equal(await store.status(coast), 'missing');
  assert.equal(await store.status(other), 'missing');
});
