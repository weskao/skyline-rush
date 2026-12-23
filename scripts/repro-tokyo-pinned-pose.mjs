// Pin the car at one pose in the real Tokyo race and report body occlusion + a screenshot (local Chrome).
// FLY=1 holds Space (the camera only runs the rail chase for a flying or corridor car). SHOT=<name> prefixes the screenshots.
// Q=low|medium|high|ultra; PRESET=Daylight|Rain|... picks that weather in Custom race (default: the classic race's wet night).
// LOADS='["","tokyo-road-decals/decals_"]' does one fresh page load per entry and answers the files it matches 3 s late.
// Usage: V=desktop|portrait|landscape M=normal|reduce OUT=<dir> [FLY=1] POSES='[{"distance":2598.7,"x":0,"altitude":5.5,"speed":32}]' node scripts/repro-tokyo-pinned-pose.mjs
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { clickLobbyOption } from '../tests/helpers/home-lobby.js';

const VIEWS = { desktop: [1280, 720, false], portrait: [390, 844, true], landscape: [844, 390, true] };
const [view, motion, out] = [process.env.V ?? 'landscape', process.env.M ?? 'normal', process.env.OUT ?? '/tmp/claude-501/pin'];
const poses = JSON.parse(process.env.POSES ?? '[{"distance":2598.7,"x":0,"altitude":5.54,"speed":32}]');
const quality = process.env.Q ?? 'high', preset = process.env.PRESET, loads = JSON.parse(process.env.LOADS ?? '[""]');
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const commit = git('rev-parse', '--short', 'HEAD') + (git('status', '--short', '--', 'src', 'public') && '+uncommitted');
const [width, height, touch] = VIEWS[view];
mkdirSync(out, { recursive: true });
const server = await createServer({ logLevel: 'error', server: { host: '127.0.0.1', port: 0, watch: null, hmr: false } });
await server.listen();
const browser = await chromium.launch({ channel: 'chrome', args: [] });
try {
  const results = [];
  for (const [load, hold] of loads.entries()) {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, reducedMotion: motion === 'reduce' ? 'reduce' : 'no-preference' });
  await context.addInitScript(quality => {
    sessionStorage.setItem('skyline-rush-startup-skip', '1');
    localStorage.setItem('skyline-rush-opening-v1', '1'); localStorage.setItem('skyline-rush-guide-seen', '1');
    localStorage.setItem('skyline-rush-whats-new-seen-v1', '999.0.0');
    localStorage.setItem('skyline-rush-unlocked', JSON.stringify(['tokyo']));
    localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality, preset: 'cinematic', enabled: true }));
    localStorage.setItem('skyline-rush-vfx-v2', JSON.stringify({ quality, preset: 'cinematic', enabled: true }));
  }, quality);
  const page = await context.newPage(), errors = [], late = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 300)); });
  if (hold) await page.route(new RegExp(hold), async r => { late.push(r.request().url().split('/').at(-1)); await new Promise(f => setTimeout(f, 3000)); await r.continue(); });
  for (const [file, anchor, rep] of [
    ['main.js', 'let race = createRace();', 'let race = createRace(); window.gameplay = { get race() { return race; } };'],
    ['world.js', 'scene.add(player);', 'scene.add(player); window.gameScene = { scene, player, camera };'],
  ]) await page.route(u => u.pathname === `/src/${file}`, async r => {
    const response = await r.fetch(); let src = await response.text();
    src = src.replace(anchor, rep);
    const three = /from\s+["']([^"']*three\.js[^"']*)["']/.exec(src)?.[1];
    if (file === 'world.js' && three) src = `import * as __T from ${JSON.stringify(three)}; window.__THREE = __T;\n` + src;
    await r.fulfill({ response, body: src });
  });
  await page.goto(server.resolvedUrls.local[0]);
  if (await page.locator('#music-prompt').isVisible().catch(() => false)) await page.locator('#music-no').click();
  await clickLobbyOption(page, '[data-track="tokyo"]');
  if (preset) {
    await clickLobbyOption(page, 'button[data-race-mode="custom"]');
    await page.locator('#race-mode-rules > summary').click();
    const picker = page.locator('#race-visual-preset + .custom-select');
    await picker.getByRole('combobox').click();
    await picker.getByRole('option', { name: preset, exact: true }).click();
  }
  await page.locator('#start-button').click();
  await page.waitForFunction(() => document.body.dataset.phase === 'racing', null, { timeout: 240_000 });
  await page.evaluate(() => { const { race } = window.gameplay; race.traffic = []; race.pickups = []; race.rings = []; });
  if (process.env.FLY === '1') await page.keyboard.down('Space');
  for (const [i, pose] of poses.entries()) {
    await page.evaluate(state => {
      cancelAnimationFrame(window.pin);
      const { race } = window.gameplay;
      Object.assign(race.player, { tokyoShortcut: undefined, verticalSpeed: 0, ...state });
      const pin = () => { for (const k of Object.keys(state)) race.player[k] = state[k]; window.pin = requestAnimationFrame(pin); };
      pin();
    }, pose);
    await page.evaluate(async () => { for (let n = 0; n < 40; n++) await new Promise(requestAnimationFrame); });
    const r = await page.evaluate(() => {
      const { scene, player, camera } = window.gameScene, T = window.__THREE;
      const ray = new T.Raycaster(), box = new T.Box3().setFromObject(player), cam = camera.getWorldPosition(new T.Vector3());
      const solids = []; scene.traverseVisible(o => { if (o.isMesh && !player.getObjectById(o.id) && o.material && !o.material.transparent && o.material.depthWrite !== false) solids.push(o); });
      const names = {}; let blocked = 0, n = 0;
      for (const fx of [.15, .5, .85]) for (const fy of [.25, .6, .9]) {
        n++; const p = new T.Vector3(box.min.x + (box.max.x - box.min.x) * fx, box.min.y + (box.max.y - box.min.y) * fy, box.min.z + (box.max.z - box.min.z) * (fx < .5 ? .3 : .7));
        const d = p.clone().sub(cam); const len = d.length(); ray.set(cam, d.normalize()); ray.far = len - .15;
        const hit = ray.intersectObjects(solids, false)[0];
        if (hit) { blocked++; const k = (hit.object.name || hit.object.parent?.name || '?') + '@' + hit.distance.toFixed(2); names[k] = (names[k] ?? 0) + 1; }
      }
      return { frac: +(blocked / n).toFixed(2), names, cam: cam.toArray().map(v => +v.toFixed(2)), distance: window.gameplay.race.player.distance };
    });
    const shot = `${process.env.SHOT ?? ''}${loads.length > 1 ? `load${load + 1}-` : ''}${view}-${motion}-${i}.jpg`;
    await page.screenshot({ path: join(out, shot), type: 'jpeg', quality: 80 });
    results.push({ pose, ...r, load: load + 1, late, shot, quality, preset: preset ?? 'track', commit, errors });
  }
  await context.close();
  }
  writeFileSync(join(out, `${process.env.SHOT ?? ''}${view}-${motion}.json`), JSON.stringify(results, null, 1));
  console.log(JSON.stringify(results));
} finally { await browser.close(); await server.close(); }
