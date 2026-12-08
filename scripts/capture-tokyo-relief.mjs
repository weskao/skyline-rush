// Real WebGL stills of Tokyo Afterdark's roadside relief at fixed stations (chase camera, High, 1280x720), plus one
// view along the rail deck top at the train's station. Serves the source through Vite with the browser specs' capture
// hooks (the production bundle exposes no race state).
// Run: node scripts/capture-tokyo-relief.mjs <before|after> [station | A2300 | name=eye>target ... | car:4100 | time:37]
// "car:4100" holds the car there under free-camera views; "time:37" holds race time (the deck train runs on it).
// Optional: view:desktop|wide|portrait|landscape (wide 1440x900; phone views 390x844 / 844x390 at DPR 3, touch), tier:low|medium|high|ultra,
// weather:day|night|rain|fog|dusk, out:<folder relative to the repo> (default the relief-pass folder).
// "A2300" / "B7600" put the car on that shortcut at the main-road station, chase camera as driven.
import { createServer } from 'vite';
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { clickLobbyOption } from '../tests/helpers/home-lobby.js';

const [label = 'after', ...only] = process.argv.slice(2);
const text = key => only.find(arg => arg.startsWith(`${key}:`))?.slice(key.length + 1);
const folder = (text('out') ?? 'docs/designs/3d-pipeline/track-profiles/tokyo/scene-review/relief-pass').replace(/\/?$/, '/');
const out = fileURLToPath(new URL(`../${folder}`, import.meta.url));
mkdirSync(out, { recursive: true });
const VIEWS = { desktop: { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 },
  wide: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  portrait: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  landscape: { viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true } };
const view = VIEWS[text('view') ?? 'desktop'], tier = text('tier') ?? 'high';
const weather = text('weather');
if (!view || !['low', 'medium', 'high', 'ultra'].includes(tier)) throw new Error('Bad view: or tier: argument');
// Any bare number argument (e.g. 4780) is one more station.
const STATIONS = [...new Set([300, 700, 1000, 2000, 2800, 3800, 4870, 5000, 5600, 7600, 8500, ...only.filter(arg => /^\d+$/.test(arg)).map(Number)])];
// The deck view: 4,900 m, 7 m above the road, 2 m right of centre, looking along the deck at the train's tail end at its station.
const DECK = { name: 'deck-4900', at: 4900, lateral: 2, height: 7, target: { at: 5010, lateral: -3, height: 7.2 } };
// More free-camera views, "name=at,lateral,height>at,lateral,height" (eye > target), e.g. stub-340=318,3,2.2>344,24,7.
const eyeOf = pose => { const [at, lateral, height] = pose.split(',').map(Number); return { at, lateral, height }; };
const option = key => { const value = text(key); return value === undefined ? undefined : Number(value); };
const car = option('car'), time = option('time');
const FREE = only.filter(arg => arg.includes('=')).map(arg => {
  const [name, pose] = arg.split('='), [eye, target] = pose.split('>').map(eyeOf);
  return { name, pin: { at: car ?? eye.at, time, eye: { ...eye, target } } };
});
const BRANCH = only.filter(arg => /^[AB]\d+$/.test(arg)).map(arg => ({ name: arg, pin: { at: Number(arg.slice(1)), branch: arg[0] } }));

const root = fileURLToPath(new URL('../', import.meta.url));
const server = await createServer({ root, logLevel: 'error', server: { host: '127.0.0.1', port: 0, watch: null } });
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const context = await browser.newContext({ ...view, reducedMotion: 'reduce', locale: 'en-US' });
  await context.addInitScript(tier => {
    sessionStorage.setItem('skyline-rush-startup-skip', '1');
    localStorage.setItem('skyline-rush-guide-seen', '1');
    localStorage.setItem('skyline-rush-whats-new-seen-v1', '999.0.0');
    localStorage.setItem('skyline-rush-unlocked', JSON.stringify(['coast', 'tokyo']));
    localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: tier === 'ultra' ? 'high' : tier, ultra: tier === 'ultra', preset: 'cinematic',
      comfortable: true, bloom: 0.3, motionBlur: 0, afterimages: 0, shake: 0 }));
  }, tier);
  for (const [file, anchor, replacement] of [
    ['main.js', 'let race = createRace();', 'let race = createRace(); window.gameplay = { get race() { return race; } };'],
    ['world.js', 'scene.add(player);', 'scene.add(player); window.gameScene = { scene, player, renderer, camera, composer };'],
  ]) await context.route(url => url.pathname === `/src/${file}`, async route => {
    const response = await route.fetch();
    const source = await response.text();
    if (source.split(anchor).length !== 2) throw new Error(`Missing capture hook in ${file}`);
    await route.fulfill({ response, body: source.replace(anchor, replacement) });
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(server.resolvedUrls.local[0], { waitUntil: 'domcontentloaded' });
  await page.locator('#start-button').waitFor({ timeout: 120000 });
  await page.waitForFunction(() => document.body.dataset.phase === 'ready', null, { timeout: 120000 });
  if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
  await clickLobbyOption(page, '[data-track="tokyo"]');
  if (weather) {
    await clickLobbyOption(page, 'button[data-race-mode="free"]');
    const rules = page.locator('#race-mode-rules');
    if (!await rules.evaluate(element => element.open)) await rules.locator('summary').click();
    const name = await page.locator(`#race-visual-preset option[value="${weather}"]`).textContent();
    const picker = page.locator('#race-visual-preset + .custom-select');
    await picker.getByRole('combobox').click();
    await picker.getByRole('option', { name, exact: true }).click();
  }
  await page.locator('#start-button').click();
  await page.waitForFunction(() => document.body.dataset.phase === 'racing', null, { timeout: 120000 });
  if (weather) {
    const applied = await page.evaluate(() => window.gameplay.race.session.presentation.visualPreset);
    if (applied !== weather) throw new Error(`Expected weather ${weather}, got ${applied}`);
  }
  await page.evaluate(async () => {
    const { trackFrame } = await import('/src/track-paths.ts');
    const { composer, camera } = window.gameScene;
    const render = composer.render.bind(composer);
    // Offsets from the rendered player car, so any scene origin shift applies to the free camera too.
    const at = ({ at, lateral, height }) => {
      const { point, right, up } = trackFrame('tokyo', at, true);
      const base = trackFrame('tokyo', window.reliefPin.at, true).point, car = window.gameScene.player.position;
      return [0, 1, 2].map(i => [car.x, car.y, car.z][i] + [point.x - base.x, point.y - base.y, point.z - base.z][i]
        + right[i] * lateral + up[i] * height);
    };
    // A still is a pinned pose: the car holds its station and an optional free camera replaces the chase view.
    composer.render = (...args) => {
      const race = window.gameplay.race, pin = window.reliefPin;
      if (pin && race.phase === 'racing') {
        race.traffic = [];
        if (pin.time !== undefined) race.elapsed = pin.time;
        for (const rival of race.rivals) rival.distance = Math.min(rival.distance, 10);
        Object.assign(race.player, { distance: pin.at, x: pin.x ?? 0, speed: 0, altitude: 0, verticalSpeed: 0, boosting: false,
          tokyoShortcut: pin.branch });
        if (pin.eye) {
          camera.position.set(...at(pin.eye));
          camera.lookAt(...at(pin.eye.target));
          camera.updateMatrixWorld(true);
        }
      }
      return render(...args);
    };
  });
  const shots = [...STATIONS.map(at => ({ name: String(at), pin: { at } })), { name: DECK.name, pin: { at: car ?? DECK.at, time, eye: DECK } }]
    .filter(shot => !only.length || only.includes(shot.name)).concat(BRANCH, FREE);
  for (const shot of shots) {
    await page.evaluate(pin => { window.reliefPin = pin; }, shot.pin);
    // Let streaming, the scenery window and the chase camera settle on the new station.
    await page.waitForFunction(at => Math.abs(window.gameplay.race.player.distance - at) < 1, shot.pin.at);
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${out}${label}-${shot.name}.png` });
    console.log(`${label}-${shot.name}.png`);
  }
  if (errors.length) throw new Error('Browser error(s): ' + errors.join(' | '));
} finally {
  if (browser) await browser.close();
  await server.close();
}
