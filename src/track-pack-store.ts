/** Browser-persistent, content-addressed visual assets; HTTP cache alone does not prove a pack is installed. */
export const ASSET_CACHE = 'skyline-rush:track-assets:v1';
export const INDEX_CACHE = 'skyline-rush:track-asset-index:v1';
export const PACK_CACHE = 'skyline-rush:track-pack-receipts:v1';
const STATUS_BATCH_SIZE = 4;

export interface TrackPackAsset { url: string; sha256: string; bytes: number; revision?: string }
export interface TrackAssetPack {
  trackId: string; version: string; tier: 'low' | 'medium' | 'high' | 'ultra'; preset: string;
  signature: string; assets: readonly TrackPackAsset[];
}
export type PackStatus = 'missing' | 'update' | 'ready' | 'unavailable';
export interface PackProgress { done: number; total: number; downloaded: number; reused: number }
type AssetResult = 'downloaded' | 'reused';
type SharedTransfer = Promise<AssetResult | 'cancelled-producer'>;

/** The runtime requests a canonical path; the service worker resolves it through INDEX_CACHE. */
export function assetCacheKey(baseUrl: string, asset: TrackPackAsset, version: string): string {
  const url = new URL(asset.url, baseUrl);
  url.searchParams.set('__srpack', asset.sha256 || asset.revision || version);
  return url.href;
}

export function createTrackPackStore({
  storage = globalThis.caches, baseUrl = new URL(import.meta.env?.BASE_URL ?? '/', globalThis.location?.href ?? 'http://localhost/').href,
  fetchAsset = globalThis.fetch,
}: { storage?: Pick<CacheStorage, 'open'>; baseUrl?: string; fetchAsset?: typeof fetch } = {}) {
  const working = new Map<string, Promise<PackProgress>>();
  const activeTransfers = new Map<string, SharedTransfer>();
  // Keep the existing Download All file budget even if several individual maps
  // are requested at once. A permit covers cache lookup, body, verify and write.
  const maxAssetOperations = 10;
  const transferQueue: Array<() => void> = [];
  let activeAssets = 0;
  let cleanup = Promise.resolve();
  const receiptKey = (pack: TrackAssetPack): string => new URL(
    `.skyline-packs/${encodeURIComponent(pack.trackId)}/${pack.tier}/${encodeURIComponent(pack.preset)}`, baseUrl,
  ).href;
  const sourceKey = (asset: TrackPackAsset): string => new URL(asset.url, baseUrl).href;
  const key = (pack: TrackAssetPack, asset: TrackPackAsset): string => assetCacheKey(baseUrl, asset, pack.version);

  async function status(pack: TrackAssetPack): Promise<PackStatus> {
    if (!storage) return 'unavailable';
    try {
      const receipts = await storage.open(PACK_CACHE);
      const stored = await receipts.match(receiptKey(pack));
      if (!stored) return 'missing';
      const receipt = await stored.json() as { signature?: string };
      if (receipt.signature !== pack.signature) return 'update';
      const [assets, index] = await Promise.all([storage.open(ASSET_CACHE), storage.open(INDEX_CACHE)]);
      // Bound the outstanding Cache Storage work while preserving manifest order on failure.
      for (let offset = 0; offset < pack.assets.length; offset += STATUS_BATCH_SIZE) {
        const results = await Promise.allSettled(pack.assets.slice(offset, offset + STATUS_BATCH_SIZE).map(async (asset): Promise<PackStatus> => {
          const assetKey = key(pack, asset);
          if (!await assets.match(assetKey)) return 'missing';
          const mapped = await index.match(sourceKey(asset));
          return mapped && await mapped.text() === assetKey ? 'ready' : 'update';
        }));
        const failure = results.find(result => result.status === 'rejected' || result.value !== 'ready');
        if (failure) return failure.status === 'rejected' ? 'unavailable' : failure.value;
      }
      return 'ready';
    } catch { return 'unavailable'; }
  }

  /** An existing installation must be updated before this track can enter a race.
   * An uninstalled track remains playable online without a forced initial download. */
  async function updateRequired(pack: TrackAssetPack): Promise<boolean> {
    if (!storage) return false;
    try {
      const receipts = await storage.open(PACK_CACHE);
      for (const tier of ['low', 'medium', 'high', 'ultra'] as const) {
        const saved = await receipts.match(receiptKey({ ...pack, tier }));
        if (!saved) continue;
        const record = await saved.json() as { version?: string; signature?: string };
        if (record.version !== pack.version || tier === pack.tier && record.signature !== pack.signature) return true;
      }
    } catch { /* Browsers can disable persistent storage; never block first-time online play. */ }
    return false;
  }

  async function withAssetPermit<T>(signal: AbortSignal, load: () => Promise<T>): Promise<T> {
    signal.throwIfAborted();
    if (activeAssets < maxAssetOperations) activeAssets++;
    else await new Promise<void>((resolve, reject) => {
      const ready = () => { signal.removeEventListener('abort', abort); resolve(); };
      const abort = () => {
        const at = transferQueue.indexOf(ready);
        if (at !== -1) transferQueue.splice(at, 1);
        reject(signal.reason);
      };
      transferQueue.push(ready);
      signal.addEventListener('abort', abort, { once: true });
    });
    try { signal.throwIfAborted(); return await load(); }
    finally {
      const next = transferQueue.shift();
      if (next) next(); // Hand off the same permit, without exposing a free slot.
      else activeAssets--;
    }
  }

  async function fetchVerifiedAsset(asset: TrackPackAsset, version: string, signal: AbortSignal): Promise<Response> {
    const url = new URL(asset.url, baseUrl);
    url.searchParams.set('__srpack_download', asset.sha256 || asset.revision || version);
    const response = await fetchAsset(url.href, { cache: 'reload', signal });
    if (response.status !== 200 || response.type === 'opaque') throw new Error(`Track asset download failed: ${asset.url} (${response.status})`);
    const bytes = await response.arrayBuffer();
    signal.throwIfAborted();
    if (asset.sha256) {
      const digest = await crypto.subtle.digest('SHA-256', bytes);
      const actual = Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2, '0')).join('');
      if (actual !== asset.sha256) throw new Error(`Track asset checksum mismatch: ${asset.url}`);
    }
    signal.throwIfAborted();
    return new Response(bytes, { status: 200,
      headers: { 'content-type': response.headers.get('content-type') ?? 'application/octet-stream' } });
  }

  function awaitSharedTransfer(task: SharedTransfer, signal: AbortSignal): SharedTransfer {
    signal.throwIfAborted();
    return new Promise((resolve, reject) => {
      const abort = () => reject(signal.reason);
      signal.addEventListener('abort', abort, { once: true });
      void task.then(resolve, reject).finally(() => signal.removeEventListener('abort', abort));
    });
  }

  async function ensureAsset(asset: TrackPackAsset, assetKey: string, version: string,
    assets: Cache, signal: AbortSignal): Promise<AssetResult> {
    while (true) {
      signal.throwIfAborted();
      const existing = activeTransfers.get(assetKey);
      if (existing) {
        // Never occupy a permit while waiting on a different pack's request.
        const result = await awaitSharedTransfer(existing, signal);
        if (result !== 'cancelled-producer' &&
          await withAssetPermit(signal, async () => !!await assets.match(assetKey))) return 'reused';
        continue; // Cancelled producer or evicted body: a live pack may try now.
      }
      const transfer: SharedTransfer = withAssetPermit(signal, async (): Promise<AssetResult> => {
        const cached = await assets.match(assetKey);
        signal.throwIfAborted();
        if (cached) return 'reused';
        const verified = await fetchVerifiedAsset(asset, version, signal);
        signal.throwIfAborted();
        await assets.put(assetKey, verified);
        return 'downloaded';
      }).catch((error: unknown) => {
        if (signal.aborted) return 'cancelled-producer' as const;
        throw error;
      }).finally(() => activeTransfers.delete(assetKey));
      activeTransfers.set(assetKey, transfer);
      const result = await transfer;
      signal.throwIfAborted();
      if (result !== 'cancelled-producer') return result;
    }
  }

  async function transferAssets(pack: TrackAssetPack, assets: Cache, filesAtOnce: 1 | 2,
    onProgress?: (state: PackProgress) => void, signal?: AbortSignal): Promise<PackProgress> {
    const controller = new AbortController();
    const abort = () => controller.abort(signal?.reason);
    signal?.throwIfAborted();
    signal?.addEventListener('abort', abort, { once: true });
    const progress: PackProgress = { done: 0, total: pack.assets.length, downloaded: 0, reused: 0 };
    let cursor = 0;
    const work = async () => {
      try {
        while (cursor < pack.assets.length) {
          controller.signal.throwIfAborted();
          const asset = pack.assets[cursor++]!;
          const assetKey = key(pack, asset);
          const result = await ensureAsset(asset, assetKey, pack.version, assets, controller.signal);
          controller.signal.throwIfAborted();
          progress[result]++;
          progress.done++;
          onProgress?.({ ...progress });
        }
      } catch (error) { controller.abort(error); }
    };
    try {
      // Drain cancelled sibling writes before cleanup or publishing the receipt.
      await Promise.all(Array.from({ length: Math.min(filesAtOnce, pack.assets.length) }, work));
      controller.signal.throwIfAborted();
      return progress;
    } finally { signal?.removeEventListener('abort', abort); }
  }

  async function install(pack: TrackAssetPack, filesAtOnce: 1 | 2,
    onProgress?: (state: PackProgress) => void, signal?: AbortSignal): Promise<PackProgress> {
    if (!storage) throw new Error('Track asset storage is unavailable');
    const assets = await storage.open(ASSET_CACHE), index = await storage.open(INDEX_CACHE);
    const progress = await transferAssets(pack, assets, filesAtOnce, onProgress, signal);
    signal?.throwIfAborted();
    // Publish each canonical path only after its verified body exists; commit the receipt last.
    for (const asset of pack.assets) await index.put(sourceKey(asset), new Response(key(pack, asset)));
    const receipts = await storage.open(PACK_CACHE);
    await receipts.put(receiptKey(pack), new Response(JSON.stringify({ signature: pack.signature, version: pack.version,
      keys: pack.assets.map(asset => key(pack, asset)) })));
    // A successful update supersedes older releases at other quality tiers too.
    for (const tier of ['low', 'medium', 'high', 'ultra'] as const) {
      if (tier === pack.tier) continue;
      const at = receiptKey({ ...pack, tier });
      const previous = await receipts.match(at);
      if (previous && (await previous.json() as { version?: string }).version !== pack.version) await receipts.delete(at);
    }
    return progress;
  }

  /** Reclaim only unreferenced bytes. Each installed pack retains shared content used by another map. */
  async function pruneUnused(): Promise<void> {
    if (!storage) return;
    const receipts = await storage.open(PACK_CACHE), assets = await storage.open(ASSET_CACHE);
    const referenced = new Set<string>();
    for (const request of await receipts.keys()) {
      const saved = await (await receipts.match(request))?.json() as { keys?: string[] } | undefined;
      for (const key of saved?.keys ?? []) referenced.add(key);
    }
    for (const request of await assets.keys()) if (!referenced.has(request.url)) await assets.delete(request);
    const index = await storage.open(INDEX_CACHE);
    for (const request of await index.keys()) {
      const mapped = await (await index.match(request))?.text();
      if (!mapped || !referenced.has(mapped)) await index.delete(request);
    }
  }

  async function remainingSize(pack: TrackAssetPack, staticBytes: Readonly<Record<string, number>> = {}, signal?: AbortSignal): Promise<{ bytes: number; unknown: number }> {
    signal?.throwIfAborted();
    const assets = storage ? await storage.open(ASSET_CACHE) : null;
    let bytes = 0, unknown = 0;
    for (const asset of pack.assets) {
      signal?.throwIfAborted();
      const cached = await assets?.match(key(pack, asset));
      signal?.throwIfAborted();
      if (cached) continue;
      const size = asset.bytes || staticBytes[asset.url] || 0;
      if (Number.isFinite(size) && size > 0) bytes += size;
      else unknown++;
    }
    return { bytes, unknown };
  }

  return {
    status, updateRequired, remainingSize,
    // A single selected pack overlaps two files. Download All already runs multiple maps.
    download(pack: TrackAssetPack, onProgress?: (state: PackProgress) => void,
      signal?: AbortSignal, filesAtOnce: 1 | 2 = 2): Promise<PackProgress> {
      const existing = working.get(pack.signature);
      if (existing) return existing;
      // New installs must not publish bytes while cleanup uses an older receipt snapshot.
      const task = cleanup.then(() => install(pack, filesAtOnce, onProgress, signal)).finally(async () => {
        if (working.get(pack.signature) === task) working.delete(pack.signature);
        if (!working.size) {
          cleanup = pruneUnused().catch(error => console.warn('Track cache cleanup skipped:', error));
          await cleanup;
        }
      });
      working.set(pack.signature, task);
      return task;
    },
  };
}
