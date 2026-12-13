// Real-WebGL review stills of the Tokyo taxi in the Tokyo race scene, at desktop and both phone orientations.
// Usage (repo root): PLAYWRIGHT_PORT=5287 node assets-src/tokyo-taxi/capture/capture.mjs [outDir]
// Writes PNGs; the committed stills in scene-review/tokyo-taxi/ are `cwebp -q 88` of them.
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { mkdirSync } from 'node:fs';

const out = process.argv[2] ?? 'assets-src/tokyo-taxi/review/capture';
mkdirSync(out, { recursive: true });
// [name, viewport, hero yaw]: yaw 0 shows the tail (same heading as the player), PI*0.8 the nose three-quarter.
const SHOTS = [
  ['desktop-rear', [1440, 900], 0],
  ['desktop-front', [1440, 900], Math.PI * 0.8],
  ['phone-portrait', [390, 844], Math.PI * 0.8],
  ['phone-landscape', [844, 390], Math.PI * 0.8],
];
const server = await createServer({ logLevel: 'error', server: { host: '127.0.0.1', port: Number(process.env.PLAYWRIGHT_PORT) || 5287, strictPort: true } });
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ channel: 'chrome' });
  for (const [name, [width, height], yaw] of SHOTS) {
    const page = await (await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 })).newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(server.resolvedUrls.local[0] + 'assets-src/tokyo-taxi/capture/taxi-capture.html');
    await page.waitForFunction(() => !!window.taxiCapture);
    const info = await page.evaluate(() => window.taxiCapture({}));
    const load = await page.evaluate(y => window.taxiFrame(y), yaw);
    const gpu = await page.evaluate(() => { const gl = document.createElement('canvas').getContext('webgl2'); const i = gl?.getExtension('WEBGL_debug_renderer_info'); return i ? gl.getParameter(i.UNMASKED_RENDERER_WEBGL) : 'unknown'; });
    await page.screenshot({ path: `${out}/${name}.png` });
    console.log(name, `${width}x${height}`, JSON.stringify(info), 'frame draws', load.drawCalls, 'tris', load.triangles, 'gpu', gpu, errors.length ? 'ERRORS ' + errors.join(' | ') : 'no page errors');
    await page.context().close();
  }
} finally {
  await browser?.close();
  await server.close();
}
