// Real-WebGL draw-call attribution per pass and source, on the thermal-baseline fixture loop.
// Usage: node scripts/draw-attribution.mjs <track-id>:<home|racing> ... [--json]
// ATTR_VIEWPORT=1440x900 ATTR_DPR=1 ATTR_QUALITY=medium ATTR_FRAMES=1 ATTR_SETTLE=120 match another gate's view;
// with ATTR_QUALITY set it also prints triangles per pass and, for the scene pass, per source. ATTR_OCCLUSION=1
// adds the triangles of draws none of whose samples passed the depth test (submitted, never on screen).
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const json = process.argv.includes('--json');
const wanted = process.argv.slice(2).filter(a => !a.startsWith('--')).map(a => a.split(':'));
const server = await createServer({ server: { host: '127.0.0.1', port: Number(process.env.PLAYWRIGHT_PORT) || 5311, strictPort: true } });
let browser;
const tally = (rows, key) => Object.entries(rows.reduce((m, r) => (m[key(r)] = (m[key(r)] ?? 0) + 1, m), {}))
  .sort((a, b) => b[1] - a[1]);
try {
  await server.listen();
  browser = await chromium.launch({ channel: 'chrome' });
  const [width, height] = (process.env.ATTR_VIEWPORT ?? '390x844').split('x').map(Number);
  const options = { quality: process.env.ATTR_QUALITY ?? 'high', frames: Number(process.env.ATTR_FRAMES ?? 180), settle: Number(process.env.ATTR_SETTLE ?? 0), occlusion: !!process.env.ATTR_OCCLUSION };
  const sum = (rows, key) => Object.entries(rows.reduce((m, r) => (m[key(r)] = (m[key(r)] ?? 0) + r.triangles, m), {})).sort((a, b) => b[1] - a[1]);
  const page = await (await browser.newContext({ viewport: { width, height }, deviceScaleFactor: Number(process.env.ATTR_DPR ?? 3) })).newPage();
  const url = server.resolvedUrls.local[0] + 'tests/fixtures/draw-attribution.html?perf=deep&seed=12345';
  for (const [id, phase] of wanted) {
    await page.goto(url); await page.waitForFunction(() => !!window.drawAttribution);
    const result = await page.evaluate(o => window.drawAttribution(o), { id, phase, ...options });
    if (json) { console.log(JSON.stringify(result)); continue; }
    console.log(`\n## ${id} ${phase}: renderer.info ${result.drawCalls}, attributed ${result.calls.length}, programs ${result.programs}`);
    console.log('passes', JSON.stringify(tally(result.calls, r => r.pass)));
    if (process.env.ATTR_QUALITY) {
      console.log(`${options.quality} at ${result.endDistance.toFixed(1)} m: triangles per pass`, JSON.stringify(sum(result.calls, r => r.pass)));
      console.log('scene triangles per source', JSON.stringify(sum(result.calls.filter(r => r.pass === 'scene'), r => r.source)));
      if (options.occlusion) console.log('scene triangles in draws with no sample drawn, per source', JSON.stringify(sum(result.calls.filter(r => r.pass === 'scene' && !r.drawn), r => r.source)));
    }
    for (const pass of ['shadow', 'scene', 'post']) {
      const rows = result.calls.filter(r => r.pass === pass);
      if (rows.length) console.log(pass, JSON.stringify(tally(rows, r => r.source).slice(0, 40)));
    }
  }
} finally {
  await browser?.close(); await server.close();
}
