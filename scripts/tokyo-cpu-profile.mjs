// CPU self-time and allocation sampling (CDP) over a continuous fixed-step Tokyo drive on real WebGL.
// Usage: node scripts/tokyo-cpu-profile.mjs [track=tokyo] [quality=high] [frames=3000]
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const [id = 'tokyo', quality = 'high', frames = '3000'] = process.argv.slice(2);
const server = await createServer({ logLevel: 'error', server: { host: '127.0.0.1', port: Number(process.env.PLAYWRIGHT_PORT) || 5311, strictPort: true } });
let browser;
const short = url => url.replace(/^.*\/(src|node_modules\/\.vite\/deps|tests)\//, '$1/').replace(/\?.*$/, '');
try {
  await server.listen();
  browser = await chromium.launch({ channel: 'chrome' });
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 })).newPage();
  await page.goto(server.resolvedUrls.local[0] + 'tests/fixtures/draw-attribution.html?perf=deep&seed=12345');
  await page.waitForFunction(() => !!window.drawAttribution);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
  await cdp.send('Profiler.start'); await cdp.send('HeapProfiler.startSampling', { samplingInterval: 16384, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
  await page.evaluate(o => window.drawAttribution(o), { id, phase: 'racing', quality, frames: Number(frames), settle: 240 });
  const { profile } = await cdp.send('Profiler.stop'), heap = (await cdp.send('HeapProfiler.stopSampling')).profile;
  const self = new Map(), total = profile.samples.length, hits = new Map();
  for (const sample of profile.samples) hits.set(sample, (hits.get(sample) ?? 0) + 1);
  for (const node of profile.nodes) {
    const f = node.callFrame, key = `${f.functionName || '(anonymous)'} ${short(f.url)}:${f.lineNumber + 1}`;
    self.set(key, (self.get(key) ?? 0) + (hits.get(node.id) ?? 0));
  }
  console.log(`## CPU self time, ${id} ${quality}, ${frames} frames (${total} samples)`);
  for (const [key, n] of [...self].sort((a, b) => b[1] - a[1]).slice(0, 40)) console.log((n / total * 100).toFixed(2).padStart(6) + '%', key);
  // Inclusive time under the chunk stream, by its direct and second-level callees.
  const byId = new Map(profile.nodes.map(n => [n.id, n])), under = new Map();
  const inclusive = node => (hits.get(node.id) ?? 0) + (node.children ?? []).reduce((sum, id) => sum + inclusive(byId.get(id)), 0);
  const micros = total ? (profile.endTime - profile.startTime) / total : 0;
  for (const node of profile.nodes) if (node.callFrame.functionName === (process.env.PROFILE_ROOT ?? 'streamScenery')) {
    under.set('(all)', (under.get('(all)') ?? 0) + inclusive(node));
    for (const id of node.children ?? []) { const child = byId.get(id);
      under.set(child.callFrame.functionName, (under.get(child.callFrame.functionName) ?? 0) + inclusive(child));
      for (const id2 of child.children ?? []) { const g = byId.get(id2), key = child.callFrame.functionName + ' > ' + g.callFrame.functionName; under.set(key, (under.get(key) ?? 0) + inclusive(g)); } }
  }
  console.log(`\n## Inclusive under ${process.env.PROFILE_ROOT ?? 'streamScenery'} (ms over the run)`);
  for (const [key, n] of [...under].sort((a, b) => b[1] - a[1]).slice(0, 28)) console.log((n * micros / 1000).toFixed(1).padStart(8), key);
  const alloc = new Map();
  (function walk(node, path) {
    const f = node.callFrame, key = `${f.functionName || '(anonymous)'} ${short(f.url)}:${f.lineNumber + 1}`;
    if (node.selfSize) alloc.set(key + '  <- ' + path.slice(-2).join(' <- '), (alloc.get(key + '  <- ' + path.slice(-2).join(' <- ')) ?? 0) + node.selfSize);
    for (const child of node.children ?? []) walk(child, [...path, f.functionName || '(anonymous)']);
  })(heap.head, []);
  const bytes = [...alloc.values()].reduce((a, b) => a + b, 0);
  console.log(`\n## Sampled allocations: ${(bytes / 1048576).toFixed(1)} MiB over the run (${(bytes / Number(frames) / 1024).toFixed(1)} KiB/frame incl. load and settle)`);
  for (const [key, n] of [...alloc].sort((a, b) => b[1] - a[1]).slice(0, 30)) console.log((n / 1048576).toFixed(2).padStart(8) + ' MiB', key);
} finally { await browser?.close(); await server.close(); }
