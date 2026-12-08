// Continuous fixed-step drive of one World Tour track on real WebGL: per-frame CPU submit, rAF interval, draw calls,
// triangles, programs, GPU resources and JS heap, summarised per 500 m, plus the worst frames and (with --at) the
// per-source draw attribution at one station. One fixed step and one draw per rAF; not production frame pacing.
// Usage: node scripts/tokyo-profile.mjs [track=tokyo] [quality=high] [--frames 9000] [--at <metres>] [--json <file>]
// PROFILE_VIEWPORT=1280x720 PROFILE_DPR=1 PLAYWRIGHT_PORT=5311
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { writeFileSync } from 'node:fs';

const args = process.argv.slice(2), flag = name => { const i = args.indexOf(name); return i < 0 ? null : args.splice(i, 2)[1]; };
const frames = Number(flag('--frames') ?? 9000), at = flag('--at'), out = flag('--json');
const [id = 'tokyo', quality = 'high'] = args;
const [width, height] = (process.env.PROFILE_VIEWPORT ?? '1280x720').split('x').map(Number);
const quantile = (values, q) => { const s = [...values].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(s.length * q))] ?? 0; };
const server = await createServer({ logLevel: 'error', server: { host: '127.0.0.1', port: Number(process.env.PLAYWRIGHT_PORT) || 5311, strictPort: true } });
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ channel: 'chrome', args: ['--enable-precise-memory-info'] });
  const page = await (await browser.newContext({ viewport: { width, height }, deviceScaleFactor: Number(process.env.PROFILE_DPR ?? 1) })).newPage();
  await page.goto(server.resolvedUrls.local[0] + 'tests/fixtures/draw-attribution.html?perf=deep&seed=12345');
  await page.waitForFunction(() => !!window.drawAttribution);
  const result = await page.evaluate(o => window.drawAttribution(o), { id, phase: 'racing', quality, frames, trace: true, settle: 240 });
  // The first frame after the settle run also pays the warm-up; a station (--at) stops the drive there instead.
  let rows = result.rows.slice(1);
  if (at) {
    const stop = rows.findIndex(r => r[0] >= Number(at));
    await page.goto(page.url()); await page.waitForFunction(() => !!window.drawAttribution);
    const station = await page.evaluate(o => window.drawAttribution(o), { id, phase: 'racing', quality, frames: stop + 2, settle: 240 });
    const tally = {};
    for (const call of station.calls) { const key = call.pass + ' | ' + call.source; tally[key] = (tally[key] ?? 0) + 1; }
    console.log(`\n## ${id} ${quality} at ${at} m: ${station.calls.length} draws`);
    for (const [key, n] of Object.entries(tally).sort((a, b) => b[1] - a[1]).slice(0, 45)) console.log(String(n).padStart(4), key);
    const swapped = station.calls.filter(c => c.swapped), cameras = new Set(station.calls.map(c => c.camera));
    console.log(`cameras ${cameras.size}; draws whose material changed program in this frame: ${swapped.length}`,
      JSON.stringify(Object.entries(swapped.reduce((m, c) => (m[c.pass + ' ' + (c.name || c.source)] = (m[c.pass + ' ' + (c.name || c.source)] ?? 0) + 1, m), {})).sort((x, y) => y[1] - x[1]).slice(0, 20)));
    for (const name of new Set(swapped.map(c => c.name || c.source))) console.log('  ', name, JSON.stringify([...new Set(station.calls
      .filter(c => (c.name || c.source) === name).map(c => [c.camera.slice(0, 4), c.attributes, c.instanced ? 'instanced' : '', c.receiveShadow ? 'receive' : '', c.swapped ? 'SWAP' : ''].join(' ')))]));
    // Name what differs between the two programs a swapping material alternates between (three's cache-key fields).
    for (const mat of new Set(swapped.map(c => c.mat))) {
      const keys = [...new Set(station.calls.filter(c => c.mat === mat).map(c => c.key))].map(k => k.split(','));
      if (keys.length > 1) console.log('  key diff', station.calls.find(c => c.mat === mat).name, station.calls.filter(c => c.mat === mat).map(c => c.source).slice(0, 3).join(' ; '),
        JSON.stringify(keys[0].map((v, i) => v === keys[1][i] ? null : [i, v.slice(0, 40), (keys[1][i] ?? '').slice(0, 40)]).filter(Boolean).slice(0, 6)));
    }
    const passes = {}; for (const c of station.calls) passes[c.pass + ' ' + c.camera.slice(0, 4)] = (passes[c.pass + ' ' + c.camera.slice(0, 4)] ?? 0) + 1;
    console.log('draws per pass and camera', JSON.stringify(passes));
  }
  console.log(`\n## ${id} ${quality} ${width}x${height}: ${rows.length} frames to ${result.endDistance.toFixed(0)} m, GPU ${result.gpu}`);
  console.log('| from m | frames | submit p50 | p95 | max | interval p95 | draws p50 | max | triangles max | programs | geometries | textures |');
  console.log('| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |');
  for (let from = 0; from < result.endDistance; from += 500) {
    const part = rows.filter(r => r[0] >= from && r[0] < from + 500); if (!part.length) continue;
    const col = i => part.map(r => r[i]), max = i => Math.max(...col(i));
    console.log(`| ${from} | ${part.length} | ${quantile(col(2), .5).toFixed(2)} | ${quantile(col(2), .95).toFixed(2)} | ${max(2).toFixed(1)} | ${quantile(col(1), .95).toFixed(1)} | ${quantile(col(3), .5)} | ${max(3)} | ${max(4)} | ${max(5)} | ${max(6)} | ${max(7)} |`);
  }
  const submit = rows.map(r => r[2]), grown = rows.reduce((sum, r, i) => sum + Math.max(0, i ? r[8] - rows[i - 1][8] : 0), 0);
  console.log(`all: submit p50 ${quantile(submit, .5).toFixed(2)} p95 ${quantile(submit, .95).toFixed(2)} p99 ${quantile(submit, .99).toFixed(2)} max ${Math.max(...submit).toFixed(1)} ms; ` +
    `frames over 8 ms ${submit.filter(v => v > 8).length}, over 16.7 ms ${submit.filter(v => v > 16.7).length}; heap growth ${(grown / rows.length / 1024).toFixed(1)} KiB/frame (estimate)`);
  console.log('worst submits (m: ms):', rows.map((r, i) => [r[0], r[2], i]).sort((a, b) => b[1] - a[1]).slice(0, 14).map(r => `${r[0].toFixed(0)}: ${r[1].toFixed(1)}`).join(', '));
  if (out) writeFileSync(out, JSON.stringify({ id, quality, width, height, gpu: result.gpu, rows }));
} finally { await browser?.close(); await server.close(); }
