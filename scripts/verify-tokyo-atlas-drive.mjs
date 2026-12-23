// Whole-course Tokyo Afterdark drive on the real game: real physics, real keyboard events, default chase camera.
// Routes: main | A | B | flight (hold FLY over the lower rail span, then rejoin the main road).
// Records finish, wheel-centre probes, body occlusion, WebGL errors and JPEG captures at the acceptance stations.
// TOKYO_FLY_M=<metres> flies shortcut A or B at that height above its own road (the output folder gets -fly<metres>m).
// TOKYO_STOP_M makes a diagnostic-only run. The default flight steering (x=0) samples outside the corridor;
// A full flight acceptance uses TOKYO_FLIGHT_X=7.5 TOKYO_FLIGHT_FROM=2300 and requires a gap-free native physics trace
// through the gate and a main-route touchdown.
// PNGs and their rendered poses are read after the same renderer submit.
// TOKYO_SHOT_TOLERANCE_M defaults to ±2 m; stations without a qualifying frame are reported as missing.
// Usage: TOKYO_ROUTE=main TOKYO_VIEW=desktop TOKYO_MOTION=normal TOKYO_QUALITY=high TOKYO_OUT=<dir> \
//   node scripts/verify-tokyo-atlas-drive.mjs
// Local Chrome on this machine's own GPU backend (renderer string recorded); it says nothing about a phone's GPU, thermals or fps.
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { clickLobbyOption } from '../tests/helpers/home-lobby.js';
import { tokyoDriveVerdict, isFlightCorridorSample, holdFly, flightHeight, shortcutHeight } from './tokyo-drive-verdict.mjs';
import { SHORTCUT_HALF_WIDTH, SHORTCUT_TOLERANCE } from '../src/game.js';
import { stationFrameUpdates } from './tokyo-station-frames.mjs';
import { carBodyBox } from './atlas-car-body.mjs';
import { watchDrive } from './atlas-drive-watch.mjs';
import { TOKYO_SHORTCUTS } from '../src/tokyo-shortcuts.ts';

const env = (k, d) => process.env[k] ?? d;
const route = env('TOKYO_ROUTE', 'main'), view = env('TOKYO_VIEW', 'desktop'), motion = env('TOKYO_MOTION', 'normal');
const quality = env('TOKYO_QUALITY', 'high'), out = env('TOKYO_OUT', '.tokyo-drive');
const flightX = Number(env('TOKYO_FLIGHT_X', '0')), flightFrom = Number(env('TOKYO_FLIGHT_FROM', '2450'));
const stopAfterM = Number(env('TOKYO_STOP_M', '0')); // 0 = run to the result screen
const flyM = Number(env('TOKYO_FLY_M', '0')); // 0 = drive the shortcut on its road
const dpr = Number(env('TOKYO_DPR', '1'));
const stations = [...new Set(env('TOKYO_STATIONS', '700,2528,2533,2650,3580,3800,4870,5000,8075,8081,8090').split(',').map(Number))].sort((a,b)=>a-b);
const captureShortcut = TOKYO_SHORTCUTS.find(shortcut => shortcut.id === route);
const shotTolerance = Number(env('TOKYO_SHOT_TOLERANCE_M', '2'));
if (!stations.every(s=>Number.isFinite(s)&&s>0) || !(shotTolerance>0&&Number.isFinite(shotTolerance))) throw Error('bad TOKYO_STATIONS / TOKYO_SHOT_TOLERANCE_M');
const VIEWS = { desktop: [1280, 720, false], portrait: [390, 844, true], landscape: [844, 390, true] };
if (!VIEWS[view] || !['main', 'A', 'B', 'flight'].includes(route) || !['normal', 'reduce'].includes(motion)) throw Error('bad TOKYO_ROUTE / VIEW / MOTION');
const [width, height, touch] = VIEWS[view];
if (flyM && !(flyM > 0 && ['A', 'B'].includes(route))) throw Error('TOKYO_FLY_M needs route A or B');
const tag = `${route}-${view}-${motion}-${quality}${flyM ? `-fly${flyM}m` : ''}`;
mkdirSync(join(out, tag), { recursive: true });

const server = await createServer({ logLevel: 'error', server: { host: '127.0.0.1', port: 0, watch: null, hmr: false } });
await server.listen();
// Transform the module graph before the browser opens, so a cold cache is not spent out of the lobby's own timeout.
await server.warmupRequest('/src/main.js');
await server.waitForRequestsIdle();
const base = server.resolvedUrls.local[0];
const browser = await chromium.launch({ channel: 'chrome', args: [] });
const errors = [];
try {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, deviceScaleFactor: dpr, reducedMotion: motion === 'reduce' ? 'reduce' : 'no-preference' });
  await context.addInitScript(q => {
    sessionStorage.setItem('skyline-rush-startup-skip', '1');
    localStorage.setItem('skyline-rush-opening-v1', '1');
    localStorage.setItem('skyline-rush-guide-seen', '1');
    localStorage.setItem('skyline-rush-whats-new-seen-v1', '999.0.0');
    localStorage.setItem('skyline-rush-unlocked', JSON.stringify(['tokyo']));
    localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: q, preset: 'cinematic', enabled: true }));
    localStorage.setItem('skyline-rush-vfx-v2', JSON.stringify({ quality: q, preset: 'cinematic', enabled: true }));
  }, quality);
  const page = await context.newPage();
  await page.addInitScript({ content: `(() => {
    const pick = (${stationFrameUpdates.toString()});
    window.__tokyoFlightSample = (${isFlightCorridorSample.toString()}); window.__tokyoHoldFly = (${holdFly.toString()}); window.__tokyoFlightHeight = (${flightHeight.toString()}); window.__tokyoShortcutHeight = (${shortcutHeight.toString()});
    window.__carBodyBox = (${carBodyBox.toString()});
    const stations = ${JSON.stringify(stations)}, tolerance = ${JSON.stringify(shotTolerance)};
    const shortcut = ${JSON.stringify(captureShortcut ?? null)};
    const records = Object.create(null);
    let frame = 0, painted = 0;
    const straddles = window.__tokyoStraddles = {}; // painted distances either side of each station: explains a missed one
    window.__tokyoStationFrames = records;
    window.__tokyoAfterDraw = () => {
      const game = window.gameplay, scene = window.gameScene;
      if (!scene || game?.race.phase !== 'racing') return;
      frame++;
      const { player, renderer, camera } = scene;
      // A flagged probe asks for the next submitted frame, so a reading can be looked at instead of guessed.
      const wanted = window.__tk?.wanted;
      if (wanted) { window.__tk.witnesses.push({ name: wanted, image: renderer.domElement.toDataURL('image/png') }); window.__tk.wanted = null; }
      const distance = player.userData.roadDistance;
      for (const station of stations) if (painted < station && station <= distance) straddles[station] = [+painted.toFixed(2), +distance.toFixed(2)];
      painted = distance;
      const branch = game.race.player.tokyoShortcut ?? null;
      const targets = pick(stations, records, distance, tolerance, shortcut, branch);
      if (!targets.length) return;
      const image = renderer.domElement.toDataURL('image/png');
      const witness = {
        frame, distance, altitude: player.userData.altitude,
        playerWorld: player.position.toArray(), cameraWorld: camera.position.toArray(),
        gameDistance: game.race.player.distance, branch, image,
      };
      for (const station of targets) records[station] = witness;
    };
  })()` });
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 300)); });
  for (const [file, anchor, replacement] of [
    ['main.js', 'let race = createRace();', 'let race = createRace(); window.gameplay = { get race() { return race; } };'],
    ['world.js', 'scene.add(player);', 'scene.add(player); window.gameScene = { scene, player, renderer, camera, get rivals() { return rivals; } };'],
  ]) await page.route(u => u.pathname === `/src/${file}`, async r => {
    const response = await r.fetch({ maxRetries: 1 });
    let src = await response.text();
    if (src.split(anchor).length !== 2) throw Error(`anchor missing in ${file}`);
    src = src.replace(anchor, replacement);
    if (file === 'main.js') {
      const submit = 'if (drawn) afterRendererSubmit(renderStarted, world.deepPerf, presentation.afterDraw);';
      if (src.split(submit).length !== 2) throw Error('renderer witness anchor missing');
      src = src.replace(submit, submit + ' if (drawn) window.__tokyoAfterDraw?.();');
      const simulate = 'stepRace(race, input, SIM_STEP);';
      if (src.split(simulate).length !== 2) throw Error('native simulation witness anchor missing');
      src = src.replace(simulate, simulate + ' window.__tokyoAfterStep?.(race, SIM_STEP);');
    }
    const three = /from\s+["']([^"']*three\.js[^"']*)["']/.exec(src)?.[1];
    if (file === 'world.js' && three) src = `import * as __T from ${JSON.stringify(three)}; window.__THREE = __T;\n` + src;
    await r.fulfill({ response, body: src });
  });
  await page.goto(base);
  if (await page.locator('#music-prompt').isVisible().catch(() => false)) await page.locator('#music-no').click();
  // Pick Tokyo in the real Track Chooser and start the race.
  try { await clickLobbyOption(page, '[data-track="tokyo"]'); } catch (error) {
    await page.screenshot({ path: join(out, tag, 'lobby-failure.jpg'), type: 'jpeg' }); // what Home showed instead
    throw error;
  }
  await page.locator('#start-button').click();
  await page.waitForFunction(() => document.body.dataset.phase === 'racing', null, { timeout: 240_000 });

  await page.evaluate(({ route, flyM, flightX, flightFrom, halfWidth, altitudeTolerance }) => {
    const { race } = window.gameplay, { scene, player, camera } = window.gameScene, T = window.__THREE;
    const held = new Set();
    const key = (code, down) => { if (down === held.has(code)) return; down ? held.add(code) : held.delete(code); window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, bubbles: true, cancelable: true })); };
    const tk = window.__tk = { frames: 0, log: [], probes: [], maxAlt: 0, flew: 0, entered: null, done: false, wheelBad: 0, wheelN: 0, occ: [], occN: 0, occMax: 0, occBad: 0, flightStart: null, flightEnd: null, minX: 0, maxX: 0, resets: 0, lastDist: 0, branchTransitions: [], flight: { runs: [] }, wanted: null, witnesses: [] };
    let previousBranch = null, previousFlightSample = null, flightTick = 0;
    const lane = -7, branch = { A: [1950, 2830], B: [7210, 8080] }[route];
    const flightGate = race.sections.find(section => section.type === 'shortcut');
    if (flightGate) tk.flight.gate = { from: flightGate.from, to: flightGate.to };
    const ray = T ? new T.Raycaster() : null;
    const tmp = T ? new T.Vector3() : null, dir = new T.Vector3(), box = new T.Box3();
    const wheelNodes = [];
    // Outermost wheel group only (a wheel's own rim, bolt and tyre children are not separate probes).
    player.traverse(o => { if (/wheel/i.test(o.name) && !/well/i.test(o.name) && !(o.parent && o.parent !== player && /wheel/i.test(o.parent.name))) wheelNodes.push(o); });
    window.__tk.wheelNames = wheelNodes.map(w => w.name);
    const solids = () => { const list = []; scene.traverse(o => { if (!o.isMesh || !o.visible) return; for (let p = o; p; p = p.parent) if (!p.visible || p === player) return; const m = Array.isArray(o.material) ? o.material : [o.material]; if (m.some(x => !x || x.transparent || x.depthWrite === false || x.visible === false)) return; list.push(o); }); return list; };
    const part = new T.Box3();
    const witness = kind => { if (tk.witnesses.length < 16) tk.wanted ??= `event-${Math.round(race.player.distance)}m-${kind}`; };
    function probe() {
      if (!ray) return;
      const meshes = solids(); camera.updateMatrixWorld(true);
      // Body occlusion: nine points on the player's box, camera ray stops short of each point.
      window.__carBodyBox(player, box, part); tk.bodySize ??= box.getSize(new T.Vector3()).toArray().map(v => +v.toFixed(2));
      const pts = []; for (const fx of [.15, .5, .85]) for (const fy of [.25, .6, .9]) pts.push(new T.Vector3(box.min.x + (box.max.x - box.min.x) * fx, box.min.y + (box.max.y - box.min.y) * fy, box.min.z + (box.max.z - box.min.z) * (fx < .5 ? .3 : .7)));
      let blocked = 0, by = null; const cam = camera.getWorldPosition(new T.Vector3());
      for (const p of pts) {
        dir.copy(p).sub(cam); const d = dir.length(); ray.set(cam, dir.normalize()); ray.far = d - 0.15;
        const hit = ray.intersectObjects(meshes, false)[0];
        if (hit) { blocked++; by ??= { name: hit.object.name || hit.object.parent?.name || hit.object.geometry?.type || '?', at: +hit.distance.toFixed(2), of: +d.toFixed(2) }; }
      }
      const frac = blocked / pts.length; tk.occN++; tk.occMax = Math.max(tk.occMax, frac);
      if (frac > 0.34) { tk.occBad++; tk.occ.push({ d: +race.player.distance.toFixed(1), frac: +frac.toFixed(2), by }); witness('hidden'); }
      // Wheel-centre probes: the centre must sit above the first opaque surface below it.
      // Cast from 1 m up: higher is a pickup or a flying rival passing over, not a surface the wheel sank into.
      for (const w of wheelNodes) {
        w.getWorldPosition(tmp); ray.set(new T.Vector3(tmp.x, tmp.y + 1, tmp.z), new T.Vector3(0, -1, 0)); ray.far = 12;
        const hit = ray.intersectObjects(meshes, false)[0]; tk.wheelN++;
        if (hit && hit.point.y > tmp.y + 0.02) { tk.wheelBad++; tk.probes.push({ d: +race.player.distance.toFixed(1), pen: +(hit.point.y - tmp.y).toFixed(3), what: hit.object.name || hit.object.parent?.name || '?', wheel: w.name, x: +race.player.x.toFixed(2), speed: +race.player.speed.toFixed(1), contacts: race.player.collisions ?? 0 }); witness('wheel'); }
      }
    }
    window.__tokyoAfterStep = (steppedRace, stepSeconds) => {
      if (steppedRace !== race || race.phase !== 'racing' || !flightGate) return;
      const p = race.player;
      // inShortcut is computed before integration. Check the pose after each native tick, not each paint.
      const inside = window.__tokyoFlightSample(p, flightGate, halfWidth, altitudeTolerance);
      const sample = { tick: ++flightTick, elapsed: race.elapsed, distance: p.distance, speed: p.speed,
        x: p.x, altitude: p.altitude ?? 0, inside };
      tk.flight.stepSeconds = stepSeconds;
      if (inside && !previousFlightSample?.inside) {
        tk.flight.runs.push({ beforeEntry: previousFlightSample?.distance, enter: p.distance, last: p.distance,
          exit: null, trace: previousFlightSample ? [previousFlightSample] : [] });
        tk.flight.touchdown = null;
      }
      const active = tk.flight.runs.at(-1);
      if (inside) {
        active.last = p.distance;
        active.trace.push(sample);
      } else if (previousFlightSample?.inside) {
        active.exit = p.distance;
        active.trace.push(sample);
      }
      if (active?.exit != null && !p.tokyoShortcut && p.distance >= flightGate.to && sample.altitude === 0) {
        tk.flight.touchdown ??= p.distance;
      }
      previousFlightSample = sample;
    };
    function step() {
      const p = race.player; tk.frames++;
      tk.phase = race.phase; tk.distance = p.distance; tk.x = p.x; tk.altitude = p.altitude ?? 0; tk.speed = p.speed; tk.branch = p.tokyoShortcut ?? null; tk.elapsed = race.elapsed;
      tk.maxAlt = Math.max(tk.maxAlt, tk.altitude);
      if (race.phase !== 'racing') { for (const c of [...held]) key(c, false); if (race.phase === 'finished') tk.done = true; requestAnimationFrame(step); return; }
      const previousDistance = tk.lastDist;
      if (p.distance + 5 < previousDistance) tk.resets++; tk.lastDist = p.distance;
      if (tk.branch !== previousBranch) {
        if (previousBranch) tk.branchTransitions.at(-1).exit = p.distance;
        if (tk.branch) tk.branchTransitions.push({ id: tk.branch, enter: p.distance, exit: null });
        previousBranch = tk.branch;
      }
      let target = 0, fly = false;
      if (branch && p.distance > branch[0] - 330 && p.distance < branch[0] && !p.tokyoShortcut) target = lane;
      if (branch && p.tokyoShortcut) { tk.entered ??= +p.distance.toFixed(1); target = 0; if (flyM) { fly = window.__tokyoHoldFly(p, window.__tokyoShortcutHeight(p, flyM, race.roofs)); if ((p.altitude ?? 0) > 1) tk.flew++; } }
      if (route === 'flight' && p.distance > flightFrom && p.distance < 3300) {
        target = flightX; tk.flightStart ??= +p.distance.toFixed(1);
        fly = window.__tokyoHoldFly(p, window.__tokyoFlightHeight(flightGate, race.roofs)); if ((p.altitude ?? 0) > 1) tk.flew++;
      } else if (route === 'flight' && tk.flightStart && !tk.flightEnd && p.distance >= 3300) tk.flightEnd = +p.distance.toFixed(1);
      const err = target - p.x;
      key('ArrowUp', true); key('ArrowRight', err > 0.7); key('ArrowLeft', err < -0.7); key('Space', fly);
      tk.minX = Math.min(tk.minX, p.x); tk.maxX = Math.max(tk.maxX, p.x);
      if (tk.frames % 25 === 0) probe();
      requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }, { route, flyM, flightX, flightFrom, halfWidth: SHORTCUT_HALF_WIDTH, altitudeTolerance: SHORTCUT_TOLERANCE });

  // Node side: poll progress. Only the after-draw hook captures station frames.
  let logged = -30_000;
  const { snap, stopped } = await watchDrive({
    errors, finished: s => s.done || (stopAfterM && s.d >= stopAfterM),
    read: () => page.evaluate(() => { const t = window.__tk; return { d: t.distance, distance: t.distance, x: t.x, a: t.altitude, s: t.speed, b: t.branch, ph: t.phase, done: t.done, frames: t.frames }; }),
    report(s, ms) { if (ms - logged >= 30_000) { logged = ms; console.log(`[${tag}] ${s.ph} ${s.d?.toFixed(0)} m x=${s.x?.toFixed(1)} alt=${s.a?.toFixed(1)} v=${s.s?.toFixed(0)} br=${s.b} frames=${s.frames} t=${(ms / 1000).toFixed(0)}s`); } },
  });
  if (stopped && !errors.includes(stopped)) errors.push(stopped);
  let resultsVisible = false;
  if (snap.done) {
    const results = page.locator('#race-overlay');
    await results.waitFor({ state: 'visible', timeout: 10_000 }).catch(() => {});
    resultsVisible = await results.isVisible();
    if (resultsVisible) await page.screenshot({ path: join(out, tag, 'result.jpg'), type: 'jpeg', quality: 80 });
  }
  const records = await page.evaluate(() => window.__tokyoStationFrames);
  const straddles = await page.evaluate(() => window.__tokyoStraddles);
  const shots = [], missingStations = [];
  for (const station of stations) {
    const record = records[station];
    if (!record || !record.image.startsWith('data:image/png;base64,')) { missingStations.push(station); continue; }
    const { image, ...pose } = record, file = `${String(station).padStart(5, '0')}m.png`;
    writeFileSync(join(out, tag, file), Buffer.from(image.split(',')[1], 'base64'));
    shots.push({ station, ...pose, deltaMetres: pose.distance-station, file });
  }
  const tk = await page.evaluate(() => { const t = window.__tk; return { ...t, wanted: null, probes: t.probes.slice(0, 40), occ: t.occ.slice(0, 80) }; });
  for (const { name, image } of tk.witnesses) writeFileSync(join(out, tag, name + '.png'), Buffer.from(image.split(',')[1], 'base64'));
  const renderer = await page.evaluate(() => { const gl = window.gameScene.renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'); return x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : 'unknown'; });
  const sha = execFileSync('git', ['rev-parse', '--short', 'HEAD']).toString().trim();
  const summary = { tag, route, flyM, view, motion, quality, viewport: [width, height], dpr, commit: sha, finished: tk.done, phase: tk.phase, distance: tk.distance, elapsed: tk.elapsed, frames: tk.frames,
    wheelNodes: tk.wheelNames, wheelProbes: tk.wheelN, wheelPenetrations: tk.wheelBad, bodySize: tk.bodySize, occlusionSamples: tk.occN, occlusionMaxFraction: tk.occMax, occlusionFramesOver34pct: tk.occBad, occlusionEvents: tk.occ.slice(0, 40),
    resultsVisible, branchTransitions: tk.branchTransitions, flight: tk.flight, branchEntered: tk.entered, flightStart: tk.flightStart, flightEnd: tk.flightEnd, flightFramesAirborne: tk.flew, maxAltitude: +tk.maxAlt.toFixed(2), minX: +tk.minX.toFixed(2), maxX: +tk.maxX.toFixed(2),
    resets: tk.resets, penetrationSamples: tk.probes, shots, missingStations, straddles, shotTolerance, errors, source: 'local-chrome', renderer };
  const partial = stopAfterM > 0;
  const routeVerdict = tokyoDriveVerdict({ ...summary, partial });
  writeFileSync(join(out, tag, 'summary.json'), JSON.stringify({ ...summary, routeVerdict }, null, 2));
  if (stopped || !partial && (!routeVerdict.complete || missingStations.length)) {
    console.error(tag + ': ' + [...routeVerdict.issues, ...(missingStations.length?['missing rendered station frames: '+missingStations.map(m => `${m} (painted ${straddles[m]})`).join(', ')]:[])].join('; '));
    process.exitCode = 1;
  }
  const flight = { ...summary.flight, runs: summary.flight.runs.map(({ trace, ...run }) => ({ ...run, nativeSamples: trace.length })) };
  console.log(JSON.stringify({ ...summary, flight, routeVerdict, penetrationSamples: summary.penetrationSamples.length, shots: shots.length }));
} catch (error) {
  writeFileSync(join(out, tag, 'summary.json'), JSON.stringify({ tag, finished: false, errors: [...errors, String(error)] }, null, 2));
  console.error(error);
  process.exitCode = 1;
} finally { await browser.close(); await server.close(); }
