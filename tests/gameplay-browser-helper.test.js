import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { Group } from 'three';
import { captureHooks, dressedAs, widenModelDeadline } from './helpers/gameplay-browser.js';

test('the per-worker dev server compiles the Home module graph before the first test navigates', () => {
  // Cold, its first page load spent 7.6-11.5 s compiling 1,287 modules (2.1-3.7 s warm), the whole 10 s Home wait.
  const source = readFileSync(new URL('./helpers/gameplay-browser.js', import.meta.url), 'utf8');
  const fixture = source.slice(source.indexOf('gameplayURL: ['), source.indexOf("}, { scope: 'worker' }],"));
  const warm = fixture.search(/await Promise\.all\(\[[^\]]*'\/src\/startup-entry\.ts'[^\]]*'\/src\/main\.js'[^\]]*\]\.map\([^)]*server\.warmupRequest/);
  const idle = fixture.indexOf('await server.waitForRequestsIdle()');
  assert.ok(warm > 0 && idle > warm && idle < fixture.indexOf('await use('), 'warm startup-entry and main.js, then wait idle, before use()');
});

test('module rewrites route by RegExp, so the ~1,300 other module requests never pause for the test process', async () => {
  // A function matcher pauses every request until the test process, whose event loop also runs Vite, answers it;
  // a RegExp is matched in the browser, so only the rewritten module makes that round trip.
  const routes = [];
  const page = { addInitScript: async () => {}, route: async (match, handler) => routes.push(match) };
  await captureHooks(page);
  await widenModelDeadline(page, true);
  assert.equal(routes.length, 3);
  for (const match of routes) assert.ok(match instanceof RegExp, `route matcher ${match} is not a RegExp`);
  const [main, world, loader] = routes;
  const host = 'http://127.0.0.1:5173';
  assert.ok(main.test(`${host}/src/main.js`) && main.test(`${host}/src/main.js?t=1`));
  assert.ok(!main.test(`${host}/src/main.json`) && !main.test(`${host}/src/x/main.js`) && !main.test(`${host}/src/domain.js`));
  assert.ok(world.test(`${host}/src/world.js`) && loader.test(`${host}/src/asset-model-loader.ts`));
});

test('model polling distinguishes a scene still loading after navigation from a procedural car', async () => {
  const window = {};
  // Run the real page.evaluate callback against successive scene states without launching Chrome.
  const page = { evaluate: async callback => runInNewContext(`(${callback})()`, { window }) };
  assert.equal(await dressedAs(page), undefined);
  const player = new Group();
  window.gameScene = { player };
  assert.equal(await dressedAs(page), null);
  const model = new Group();
  model.userData.garageModel = 'cyan-widebody-gt';
  player.add(model);
  assert.equal(await dressedAs(page), 'cyan-widebody-gt');
});
