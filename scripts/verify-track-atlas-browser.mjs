import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { TRACK_DETAIL_STATIONS } from '../src/track-detail-look.ts';

const tracks = process.argv.slice(2);
const pick = tracks.length ? tracks : Object.keys(TRACK_DETAIL_STATIONS);
if (pick.some(id => !Object.hasOwn(TRACK_DETAIL_STATIONS,id))) throw Error('Unknown atlas track');
const output = process.env.ATLAS_CAPTURE_DIR;
if (output) await mkdir(output, { recursive: true });
const software = process.env.ATLAS_SOFTWARE_WEBGL === '1';
const launch = process.env.ATLAS_CHROMIUM ? { executablePath: process.env.ATLAS_CHROMIUM } : { channel: 'chrome' };
const server = await createServer({ server: { host: '127.0.0.1', port: 0 } });
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ ...launch, args: ['--enable-unsafe-swiftshader', ...(software ? ['--use-angle=swiftshader'] : [])] });
  const summary = [];
  for (const id of pick) {
    const page = await browser.newPage({ viewport: { width:640,height:360 }, deviceScaleFactor: software ? .75 : 1 });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error' && message.text().startsWith('THREE.')) errors.push(message.text()); });
    try {
      await page.goto(server.resolvedUrls.local[0] + 'tests/fixtures/track-atlas-run.html');
      await page.waitForFunction(() => window.atlasReady);
      const rows = [];
      for (let station = 0; station < 4; station++) {
        const result = await page.evaluate(([track, index]) => window.atlasRun(track, index), [id, station]);
        rows.push({ station, ...result });
        if (output && result.mounted) await page.screenshot({ path: join(output, id + '-' + station + '.png') });
      }
      const report = { id, rows, errors };
      summary.push(report);
      if (output) await writeFile(join(output, id + '.json'), JSON.stringify(report, null, 2));
      console.log(id, JSON.stringify({ mounted: rows.filter(x=>x.mounted).length, framed:rows.filter(x=>x.inFrustum).length,
        draws:rows.map(row=>row.drawDelta), player:rows.every(row=>row.player), errors }));
    } finally { await page.close(); }
  }
  if (summary.some(r=>r.errors.length || r.rows.some(x=>!x.mounted || !x.inFrustum || !x.player || x.drawDelta<0 || x.drawDelta>2))) process.exitCode=1;
} finally {
  await browser?.close();
  await server.close();
}
