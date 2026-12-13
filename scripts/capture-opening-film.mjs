// Hold the live opening film at authored times and save the real WebGL frame in every layout.
// Run: node scripts/capture-opening-film.mjs [--layouts desktop,phone-portrait] [--shots 05,08] [--quality medium] [--probe] [--live]
//   [--beats] [--out opening-effects]
// --probe also prints the camera, lens, view and car position of each held frame.
// --live does not hold the clock: frames are approximate in time but keep time-driven effects (smoke, sparks).
// --beats adds the staged effect beats (pickup ahead, its collect, the landing dust). A held frame keeps the burst the unheld frames before it fired.
// --out names the folder under artifacts/cinematics/ (default: opening).
// Output: artifacts/cinematics/<out, default opening>/<layout>/<shot>-<a|b|c>.png plus handoff.png and home.png.
import { createServer } from 'vite';
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { OPENING } from '../src/cinematic-shots.ts';
import { initialDeviceVisuals, QUALITY_STORAGE_KEY } from '../src/device-quality.ts';
import { installFilmProbe } from '../tests/helpers/film-probe.js';

const arg = name => process.argv.find(a => a.startsWith(`--${name}=`))?.split('=')[1] ?? process.argv[process.argv.indexOf(`--${name}`) + 1];
const only = name => (process.argv.some(a => a.startsWith(`--${name}`)) ? arg(name).split(',') : null);
const LAYOUTS = {
  desktop: { viewport: { width: 1440, height: 900 } },
  'phone-portrait': { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
  'phone-landscape': { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true },
  tablet: { viewport: { width: 820, height: 1180 }, hasTouch: true },
  'fold-book': { viewport: { width: 900, height: 700 },
    segments: [{ left: 0, top: 0, width: 438, height: 700 }, { left: 462, top: 0, width: 438, height: 700 }] },
  'fold-tabletop': { viewport: { width: 620, height: 840 },
    segments: [{ left: 0, top: 0, width: 620, height: 408 }, { left: 0, top: 432, width: 620, height: 408 }] },
};
const layouts = only('layouts') ?? Object.keys(LAYOUTS), shots = only('shots');
const folder = arg('out') ?? 'opening', quality = arg('quality') ?? 'medium', probe = process.argv.includes('--probe'), live = process.argv.includes('--live');
const visuals = { ...initialDeviceVisuals({ device: { cores: 4, memoryGiB: 8 } }).settings, quality, enabled: true, comfortable: false };

// Three held frames per shot: after its entry, at its middle and before its exit.
const stops = [];
let elapsed = 0;
for (const shot of OPENING) {
  if (!shots || shots.some(id => shot.id.startsWith(id))) {
    for (const [tag, at] of [['a', .14], ['b', .5], ['c', .9]]) stops.push({ name: `${shot.id}-${tag}`, ms: elapsed + shot.ms * at, shot: shot.id });
  }
  elapsed += shot.ms;
}
if (!shots) stops.push({ name: 'handoff', ms: elapsed - 50, shot: OPENING.at(-1).id });
if (process.argv.includes('--beats')) {
  const start = id => OPENING.slice(0, OPENING.findIndex(shot => shot.id === id)).reduce((sum, shot) => sum + shot.ms, 0);
  const take = OPENING.find(shot => shot.pickup), touchdown = OPENING.find(shot => shot.id === '10-skyline-reveal');
  stops.push({ name: 'beat-pickup-ahead', ms: start(take.id) - 300, shot: '08-nitro' },
    { name: 'beat-pickup-collect', ms: start(take.id) + take.pickup.at + 60, shot: take.id },
    { name: 'beat-landing-dust', ms: start(touchdown.id) + touchdown.impact.at(-1).at + 300, shot: touchdown.id });
  stops.sort((a, b) => a.ms - b.ms);
}

const root = new URL('../', import.meta.url);
const port = Number(process.env.PLAYWRIGHT_PORT || 5311);
const server = await createServer({ root: root.pathname, logLevel: 'error', server: { host: '127.0.0.1', port, strictPort: true } });
await server.listen();
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
let failed = false;
try {
  for (const name of layouts) {
    const { segments, ...device } = LAYOUTS[name];
    const out = new URL(`../artifacts/cinematics/${folder}/${name}${live ? '-live' : ''}/`, import.meta.url);
    mkdirSync(out, { recursive: true });
    const context = await browser.newContext({ ...device, deviceScaleFactor: 1, locale: 'en-US' });
    await context.addInitScript(([key, settings, panes]) => {
      localStorage.setItem('skyline-rush-guide-seen', '1');
      localStorage.setItem('skyline-rush-whats-new-seen-v1', '999.0.0');
      localStorage.setItem(key, settings);
      if (panes) Object.defineProperty(window, 'viewport', { configurable: true, value: { segments: panes } });
      // A film clock the capture can hold; render frames keep arriving while it is held.
      const real = performance.now.bind(performance);
      let offset = 0, held = null;
      const film = window.__film = {
        now: () => held ?? real() - offset,
        freeze() { held ??= real() - offset; },
        resume() { if (held !== null) { offset = real() - held; held = null; } },
      };
      performance.now = film.now;
    }, [QUALITY_STORAGE_KEY, JSON.stringify(visuals), segments ?? null]);
    await installFilmProbe(context);
    const page = await context.newPage();
    page.on('pageerror', error => { failed = true; console.error(`[${name}] page error: ${error.message}`); });
    await page.goto(server.resolvedUrls.local[0], { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'Enter game', exact: true }).click({ timeout: 120_000 });
    await page.locator('#cinematic-opening').waitFor({ timeout: 60_000 });
    for (const stop of stops) {
      // The film clock skips slow frames, so hold on the film time of the frame last submitted, not on wall time.
      await page.waitForFunction(([ms, hold]) => {
        const frame = window.__filmFrames?.at(-1);
        if (!frame?.film || frame.elapsed < ms) return false;
        if (hold) window.__film.freeze();
        return true;
      }, [stop.ms, !live], { polling: 'raf', timeout: 120_000 });
      if (!live) await page.waitForTimeout(160); // at least two submitted frames at the held film time
      const shown = await page.locator('#cinematic-opening').getAttribute('data-shot').catch(() => null);
      await page.screenshot({ path: new URL(`${stop.name}.png`, out).pathname });
      if (probe) console.log(stop.name, JSON.stringify(await page.evaluate(() => { const { projection, car, ...rest } = window.__filmFrames.at(-1); return { ...rest, car: car?.slice(12, 15) }; })));
      if (!live && shown !== stop.shot) { failed = true; console.error(`[${name}] ${stop.name}: showed ${shown}`); }
      await page.evaluate(() => window.__film.resume());
    }
    await page.locator('#cinematic-opening').waitFor({ state: 'detached', timeout: 60_000 });
    await page.waitForTimeout(200);
    await page.screenshot({ path: new URL('home.png', out).pathname });
    console.log(`[${name}] ${stops.length + 1} frames → ${out.pathname.slice(root.pathname.length)}`);
    await context.close();
  }
} finally {
  await browser.close();
  await server.close();
}
process.exit(failed ? 1 : 0);
