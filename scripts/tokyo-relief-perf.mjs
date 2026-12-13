// Tokyo Afterdark render load at fixed stations, interleaved across checkouts (ABAB): draw calls, triangles, programs
// and the CPU time of one composed frame's submission, with the car pinned as scripts/capture-tokyo-relief.mjs pins it.
// CPU submission is not GPU time (performance.md); GPU time is not measured here.
// Run: node scripts/tokyo-relief-perf.mjs <label=checkout-dir> <label=checkout-dir> [...]   (RUNS=3 FRAMES=120)
// A checkout under .claude/worktrees/ resolves node_modules from the repository above it.
import { createServer } from 'vite';
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { clickLobbyOption } from '../tests/helpers/home-lobby.js';

const sides = process.argv.slice(2).map(arg => { const [label, dir] = arg.split('='); return { label, root: resolve(dir) }; });
if (sides.length < 2) throw Error('Usage: node scripts/tokyo-relief-perf.mjs <label=dir> <label=dir> [...]');
const RUNS = Number(process.env.RUNS ?? 3), FRAMES = Number(process.env.FRAMES ?? 120);
const STATIONS = [300, 3800, 4950, 5600], QUALITIES = ['high', 'medium'];
const median = values => values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)];

async function measure(browser, url, quality) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, reducedMotion: 'reduce', locale: 'en-US' });
  try {
    await context.addInitScript(level => {
      sessionStorage.setItem('skyline-rush-startup-skip', '1');
      localStorage.setItem('skyline-rush-guide-seen', '1');
      localStorage.setItem('skyline-rush-whats-new-seen-v1', '999.0.0');
      localStorage.setItem('skyline-rush-unlocked', JSON.stringify(['coast', 'tokyo']));
      localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: level, preset: 'cinematic', comfortable: true,
        bloom: 0.3, motionBlur: 0, afterimages: 0, shake: 0 }));
    }, quality);
    for (const [file, anchor, replacement] of [
      ['main.js', 'let race = createRace();', 'let race = createRace(); window.gameplay = { get race() { return race; } };'],
      ['world.js', 'scene.add(player);', 'scene.add(player); window.gameScene = { scene, player, renderer, camera, composer };'],
    ]) await context.route(route => route.pathname === `/src/${file}`, async route => {
      const response = await route.fetch(), source = await response.text();
      if (source.split(anchor).length !== 2) throw new Error(`Missing probe hook in ${file}`);
      await route.fulfill({ response, body: source.replace(anchor, replacement) });
    });
    const page = await context.newPage();
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.locator('#start-button').waitFor({ timeout: 120000 });
    await page.waitForFunction(() => document.body.dataset.phase === 'ready', null, { timeout: 120000 });
    if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
    await clickLobbyOption(page, '[data-track="tokyo"]');
    await page.locator('#start-button').click();
    await page.waitForFunction(() => document.body.dataset.phase === 'racing', null, { timeout: 120000 });
    await page.evaluate(() => {
      const { composer, renderer } = window.gameScene, render = composer.render.bind(composer);
      renderer.info.autoReset = false; // one total per composed frame, not per pass
      window.probe = { at: 0, samples: null };
      composer.render = (...args) => {
        const race = window.gameplay.race, probe = window.probe;
        if (race.phase === 'racing') {
          race.traffic = [];
          for (const rival of race.rivals) rival.distance = Math.min(rival.distance, 10);
          Object.assign(race.player, { distance: probe.at, x: 0, speed: 0, altitude: 0, verticalSpeed: 0, boosting: false });
        }
        renderer.info.reset();
        const started = performance.now(), result = render(...args), ms = performance.now() - started;
        probe.samples?.push({ ms, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, programs: renderer.info.programs.length });
        return result;
      };
    });
    const rows = [];
    for (const at of STATIONS) {
      await page.evaluate(station => { window.probe.at = station; window.probe.samples = null; }, at);
      await page.waitForTimeout(2500); // streaming and the chase camera settle
      await page.evaluate(() => { window.probe.samples = []; });
      await page.waitForFunction(count => window.probe.samples.length >= count, FRAMES, { timeout: 60000 });
      const samples = await page.evaluate(() => window.probe.samples);
      rows.push({ at, submitMs: median(samples.map(s => s.ms)), calls: median(samples.map(s => s.calls)),
        triangles: median(samples.map(s => s.triangles)), programs: samples.at(-1).programs });
    }
    const gpu = await page.evaluate(() => {
      const gl = window.gameScene.renderer.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info');
      return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'unknown';
    });
    return { rows, gpu };
  } finally { await context.close(); }
}

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const servers = [];
try {
  for (const side of sides) {
    side.sha = execFileSync('git', ['-C', side.root, 'rev-parse', '--short=8', 'HEAD'], { encoding: 'utf8' }).trim();
    side.dirty = execFileSync('git', ['-C', side.root, 'status', '--porcelain', '--untracked-files=no'], { encoding: 'utf8' }).trim() !== '';
    const server = await createServer({ root: side.root, logLevel: 'error', server: { host: '127.0.0.1', port: 0 } });
    await server.listen();
    servers.push(server);
    side.url = server.resolvedUrls.local[0];
    side.runs = [];
  }
  let gpu;
  for (let run = 0; run < RUNS; run++) for (const side of sides) for (const quality of QUALITIES) {
    const result = await measure(browser, side.url, quality);
    gpu = result.gpu;
    side.runs.push({ run, quality, rows: result.rows });
    console.error(`run ${run + 1}/${RUNS} ${side.label} ${quality}`);
  }
  console.log(`Environment: LOCAL-CHROME headless, 1280x720 DPR 1, renderer "${gpu}", ${RUNS} interleaved runs per side, ${FRAMES} frames per station.`);
  console.log(`Sides: ${sides.map(s => `${s.label} = ${s.sha}${s.dirty ? ' + uncommitted changes' : ''}`).join(', ')}\n`);
  console.log(`| Quality | Station | Metric | ${sides.map(s => s.label).join(' | ')} |`);
  console.log(`| --- | --- | --- | ${sides.map(() => '---').join(' | ')} |`);
  for (const quality of QUALITIES) for (const at of STATIONS) for (const [metric, digits] of [['calls', 0], ['triangles', 0], ['programs', 0], ['submitMs', 2]]) {
    const cells = sides.map(side => {
      const perRun = side.runs.filter(r => r.quality === quality).map(r => r.rows.find(row => row.at === at)[metric]);
      return metric === 'submitMs' ? `${median(perRun).toFixed(digits)} (${perRun.map(v => v.toFixed(digits)).join(', ')})` : [...new Set(perRun)].join(' / ');
    });
    console.log(`| ${quality} | ${at} m | ${metric} | ${cells.join(' | ')} |`);
  }
} finally {
  await browser.close();
  for (const server of servers) await server.close();
}
