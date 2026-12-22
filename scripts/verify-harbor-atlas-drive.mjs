// Whole Harbor Circuit race on the real game: real physics, real keyboard events, native chase camera, to the result.
// Records finish, wheel-centre probes, body occlusion, WebGL errors and a PNG read back after each station's own submit.
// Usage: HARBOR_VIEW=desktop|portrait|landscape HARBOR_MOTION=normal|reduce HARBOR_QUALITY=high HARBOR_LAPS=3 \
//   HARBOR_LANE=0 HARBOR_STATIONS=963,1466 HARBOR_OUT=<dir> node scripts/verify-harbor-atlas-drive.mjs
// Stations are unwrapped race metres (lap 2 at 1.466 km is 3466). Local Chrome says nothing about a phone.
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { clickLobbyOption } from '../tests/helpers/home-lobby.js';
import { carBodyBox } from './atlas-car-body.mjs';
import { watchDrive } from './atlas-drive-watch.mjs';

const env = (k, d) => process.env[k] ?? d;
const view = env('HARBOR_VIEW', 'desktop'), motion = env('HARBOR_MOTION', 'normal'), quality = env('HARBOR_QUALITY', 'high');
const laps = Number(env('HARBOR_LAPS', '3')), lane = Number(env('HARBOR_LANE', '0'));
const stations = env('HARBOR_STATIONS', '19,500,963,1003,1034,1438,1466,1478,1980,2019,3466').split(',').map(Number).sort((a, b) => a - b);
const VIEWS = { desktop: [1280, 720, false], portrait: [390, 844, true], landscape: [844, 390, true] };
if (!VIEWS[view] || !['normal', 'reduce'].includes(motion) || ![1, 3, 5].includes(laps) || !stations.every(Number.isFinite)) throw Error('bad HARBOR_VIEW / MOTION / LAPS / STATIONS');
const [width, height, touch] = VIEWS[view];
const tag = [view, motion, quality, `lane${lane}`].join('-'), out = join(env('HARBOR_OUT', '.harbor-drive'), tag);
mkdirSync(out, { recursive: true });

const server = await createServer({ logLevel: 'error', server: { host: '127.0.0.1', port: 0, watch: null, hmr: false } });
await server.listen();
// Transform the module graph before the browser opens, so a cold cache is not spent out of the lobby's own timeout.
await server.warmupRequest('/src/main.js');
await server.waitForRequestsIdle();
const browser = await chromium.launch({ channel: 'chrome' });
const errors = [];
try {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, reducedMotion: motion === 'reduce' ? 'reduce' : 'no-preference' });
  await context.addInitScript(q => {
    sessionStorage.setItem('skyline-rush-startup-skip', '1');
    for (const [key, value] of [['opening-v1', '1'], ['guide-seen', '1'], ['whats-new-seen-v1', '999.0.0']]) localStorage.setItem('skyline-rush-' + key, value);
    for (const key of ['vfx', 'vfx-v2']) localStorage.setItem('skyline-rush-' + key, JSON.stringify({ quality: q, preset: 'cinematic', enabled: true }));
  }, quality);
  await context.addInitScript({ content: `window.__carBodyBox = (${carBodyBox.toString()});` });
  const page = await context.newPage();
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 300)); });
  for (const [file, ...edits] of [
    ['main.js', ['let race = createRace();', 'let race = createRace(); window.gameplay = { get race() { return race; } };'],
      ['if (drawn) afterRendererSubmit(renderStarted, world.deepPerf, presentation.afterDraw);', 'if (drawn) { afterRendererSubmit(renderStarted, world.deepPerf, presentation.afterDraw); window.__harborAfterDraw?.(); }']],
    ['world.js', ['scene.add(player);', 'scene.add(player); window.gameScene = { scene, player, renderer, camera };']],
  ]) await page.route(u => u.pathname === `/src/${file}`, async route => {
    const response = await route.fetch({ maxRetries: 1 });
    let source = await response.text();
    for (const [anchor, replacement] of edits) {
      if (source.split(anchor).length !== 2) throw Error(`anchor missing in ${file}: ${anchor}`);
      source = source.replace(anchor, replacement);
    }
    const three = /from\s+["']([^"']*three\.js[^"']*)["']/.exec(source)?.[1];
    if (file === 'world.js' && three) source = `import * as __T from ${JSON.stringify(three)}; window.__THREE = __T;\n` + source;
    await route.fulfill({ response, body: source });
  });
  await page.goto(server.resolvedUrls.local[0]);
  await clickLobbyOption(page, 'button[data-race-mode="circuit"]');
  await page.locator('#circuit-rules > summary').click();
  const picker = page.locator('#circuit-laps + .custom-select');
  await picker.getByRole('combobox').click();
  await picker.getByRole('option', { name: String(laps), exact: true }).click();
  await page.locator('#start-button').click();
  await page.waitForFunction(() => document.body.dataset.phase === 'racing', null, { timeout: 240_000 });

  await page.evaluate(({ lane, stations }) => {
    const { player, renderer, camera, scene } = window.gameScene, T = window.__THREE, held = new Set();
    const key = (code, down) => { if (down === held.has(code)) return; down ? held.add(code) : held.delete(code); window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, bubbles: true, cancelable: true })); };
    const tk = window.__tk = { frames: 0, wheelProbes: 0, wheelHits: [], occSamples: 0, occEvents: [], contacts: [], resets: 0, minX: 0, maxX: 0, shots: {}, distance: 0, phase: '' };
    const wheels = [], box = new T.Box3(), at = new T.Vector3(), eye = new T.Vector3(), dir = new T.Vector3(), ray = new T.Raycaster();
    player.traverse(o => { if (/wheel/i.test(o.name) && !/well/i.test(o.name) && !(o.parent !== player && /wheel/i.test(o.parent?.name))) wheels.push(o); });
    const solids = () => { const list = []; scene.traverse(o => { if (!o.isMesh || !o.visible) return; for (let p = o; p; p = p.parent) if (!p.visible || p === player) return; if ([o.material].flat().every(m => m && m.visible && m.depthWrite && !m.transparent)) list.push(o); }); return list; };
    const part = new T.Box3();
    function probe(distance) {
      const meshes = solids(); camera.getWorldPosition(eye); window.__carBodyBox(player, box, part); tk.bodySize ??= box.getSize(new T.Vector3()).toArray().map(v => +v.toFixed(2));
      let blocked = 0, by = null;
      for (const fx of [.15, .5, .85]) for (const fy of [.25, .6, .9]) {
        at.set(box.min.x + (box.max.x - box.min.x) * fx, box.min.y + (box.max.y - box.min.y) * fy, (box.min.z + box.max.z) / 2);
        const reach = dir.copy(at).sub(eye).length(); ray.set(eye, dir.normalize()); ray.far = reach - .15;
        const hit = ray.intersectObjects(meshes, false)[0];
        if (hit) { blocked++; by ??= hit.object.name || hit.object.parent?.name || '?'; }
      }
      tk.occSamples++; if (blocked > 3) tk.occEvents.push({ distance, blocked, by, image: tk.occEvents.length < 8 ? renderer.domElement.toDataURL('image/png') : null });
      // Cast from 1 m up: higher is a pickup or a flying rival passing over, not a surface the wheel sank into.
      for (const wheel of wheels) {
        wheel.getWorldPosition(at); ray.set(eye.set(at.x, at.y + 1, at.z), dir.set(0, -1, 0)); ray.far = 12;
        const hit = ray.intersectObjects(meshes, false)[0]; tk.wheelProbes++;
        if (hit && hit.point.y > at.y + .02) tk.wheelHits.push({ distance, depth: hit.point.y - at.y, what: hit.object.name });
      }
    }
    window.__harborAfterDraw = () => {
      const { race } = window.gameplay, p = race.player; tk.phase = race.phase;
      if (race.phase !== 'racing') { for (const code of [...held]) key(code, false); return; }
      if (p.distance + 5 < tk.distance) tk.resets++;
      if ((p.collisions ?? 0) > tk.contacts.length) tk.contacts.push({ distance: p.distance, x: p.x, kind: p.impact?.kind });
      tk.frames++; tk.distance = p.distance; tk.minX = Math.min(tk.minX, p.x); tk.maxX = Math.max(tk.maxX, p.x);
      for (const station of stations) if (!tk.shots[station] && p.distance >= station) tk.shots[station] = { distance: p.distance, x: p.x, elapsed: race.elapsed, image: renderer.domElement.toDataURL('image/png') };
      const drift = lane - p.x;
      key('ArrowUp', true); key('ArrowRight', drift > .7); key('ArrowLeft', drift < -.7);
      if (tk.frames % 25 === 0) probe(p.distance);
    };
  }, { lane, stations });

  let logged = -30_000;
  const { snap: now, stopped } = await watchDrive({
    errors, finished: snap => snap.phase === 'finished',
    read: () => page.evaluate(() => ({ phase: window.__tk.phase, distance: window.__tk.distance, frames: window.__tk.frames })),
    report(snap, ms) { if (ms - logged >= 30_000) { logged = ms; console.log(`[${tag}] ${snap.phase} ${snap.distance.toFixed(0)} m, ${(ms / 1000).toFixed(0)} s`); } },
  });
  if (stopped && !errors.includes(stopped)) errors.push(stopped);
  const results = page.locator('#race-overlay');
  await results.waitFor({ state: 'visible', timeout: 10_000 }).catch(() => {});
  const resultsVisible = await results.isVisible();
  if (resultsVisible) await page.screenshot({ path: join(out, 'result.jpg'), type: 'jpeg', quality: 80 });
  const { shots, ...track } = await page.evaluate(() => window.__tk);
  for (const [station, shot] of Object.entries(shots)) { writeFileSync(join(out, station.padStart(5, '0') + 'm.png'), Buffer.from(shot.image.split(',')[1], 'base64')); delete shot.image; }
  track.occEvents.forEach((event, i) => { if (event.image) writeFileSync(join(out, `hidden-${i}-${Math.round(event.distance)}m.png`), Buffer.from(event.image.split(',')[1], 'base64')); delete event.image; });
  const renderer = await page.evaluate(() => { const gl = window.gameScene.renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'); return x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : 'unknown'; });
  const { collisions = 0, falls = 0 } = await page.evaluate(() => window.gameplay.race.player);
  const commit = execFileSync('git', ['rev-parse', '--short', 'HEAD']).toString().trim();
  const issues = [now.phase !== 'finished' && 'did not finish', !resultsVisible && 'no result screen', track.wheelHits.length && 'wheels below the surface',
    track.occEvents.length && 'car hidden', track.resets && 'vehicle reset', errors.length && 'page errors', Object.keys(shots).length < stations.length && 'missing stations'].filter(Boolean);
  const summary = { tag, commit, laps, viewport: [width, height], renderer, resultsVisible, collisions, falls, ...track, shots, errors, issues };
  writeFileSync(join(out, 'summary.json'), JSON.stringify(summary, null, 2));
  console.log(JSON.stringify(summary));
  if (issues.length) process.exitCode = 1;
} catch (error) {
  writeFileSync(join(out, 'summary.json'), JSON.stringify({ tag, finished: false, errors: [...errors, String(error)] }, null, 2));
  console.error(error);
  process.exitCode = 1;
} finally { await browser.close(); await server.close(); }
