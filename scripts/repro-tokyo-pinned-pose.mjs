// Pin the car at one pose in the real Tokyo race and report body occlusion + a screenshot (local Chrome, high tier).
// FLY=1 holds Space (the camera only runs the rail chase for a flying or corridor car). SHOT=<name> prefixes the screenshots.
// Usage: V=desktop|portrait|landscape M=normal|reduce OUT=<dir> [FLY=1] POSES='[{"distance":2598.7,"x":0,"altitude":5.5,"speed":32}]' node scripts/repro-tokyo-pinned-pose.mjs
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { clickLobbyOption } from '../tests/helpers/home-lobby.js';

const VIEWS = { desktop: [1280, 720, false], portrait: [390, 844, true], landscape: [844, 390, true] };
const [view, motion, out] = [process.env.V ?? 'landscape', process.env.M ?? 'normal', process.env.OUT ?? '/tmp/claude-501/pin'];
const poses = JSON.parse(process.env.POSES ?? '[{"distance":2598.7,"x":0,"altitude":5.54,"speed":32}]');
const [width, height, touch] = VIEWS[view];
mkdirSync(out, { recursive: true });
const server = await createServer({ logLevel: 'error', server: { host: '127.0.0.1', port: 0, watch: null, hmr: false } });
await server.listen();
const browser = await chromium.launch({ channel: 'chrome', args: [] });
try {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, reducedMotion: motion === 'reduce' ? 'reduce' : 'no-preference' });
  await context.addInitScript(() => {
    sessionStorage.setItem('skyline-rush-startup-skip', '1');
    localStorage.setItem('skyline-rush-opening-v1', '1'); localStorage.setItem('skyline-rush-guide-seen', '1');
    localStorage.setItem('skyline-rush-whats-new-seen-v1', '999.0.0');
    localStorage.setItem('skyline-rush-unlocked', JSON.stringify(['tokyo']));
    localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'high', preset: 'cinematic', enabled: true }));
    localStorage.setItem('skyline-rush-vfx-v2', JSON.stringify({ quality: 'high', preset: 'cinematic', enabled: true }));
  });
  const page = await context.newPage();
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
  await page.locator('#start-button').click();
  await page.waitForFunction(() => document.body.dataset.phase === 'racing', null, { timeout: 240_000 });
  await page.evaluate(() => { const { race } = window.gameplay; race.traffic = []; race.pickups = []; race.rings = []; });
  if (process.env.FLY === '1') await page.keyboard.down('Space');
  const results = [];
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
      const solids = []; scene.traverse(o => { if (o.isMesh && o.visible && !player.getObjectById(o.id) && o.material && !o.material.transparent && o.material.depthWrite !== false) solids.push(o); });
      const names = {}; let blocked = 0, n = 0;
      for (const fx of [.15, .5, .85]) for (const fy of [.25, .6, .9]) {
        n++; const p = new T.Vector3(box.min.x + (box.max.x - box.min.x) * fx, box.min.y + (box.max.y - box.min.y) * fy, box.min.z + (box.max.z - box.min.z) * (fx < .5 ? .3 : .7));
        const d = p.clone().sub(cam); const len = d.length(); ray.set(cam, d.normalize()); ray.far = len - .15;
        const hit = ray.intersectObjects(solids, false)[0];
        if (hit) { blocked++; const k = (hit.object.name || hit.object.parent?.name || '?') + '@' + hit.distance.toFixed(2); names[k] = (names[k] ?? 0) + 1; }
      }
      return { frac: +(blocked / n).toFixed(2), names, cam: cam.toArray().map(v => +v.toFixed(2)), distance: window.gameplay.race.player.distance };
    });
    await page.screenshot({ path: join(out, `${process.env.SHOT ?? ''}${view}-${motion}-${i}.jpg`), type: 'jpeg', quality: 80 });
    results.push({ pose, ...r });
  }
  writeFileSync(join(out, `${process.env.SHOT ?? ''}${view}-${motion}.json`), JSON.stringify(results, null, 1));
  console.log(JSON.stringify(results));
} finally { await browser.close(); await server.close(); }
