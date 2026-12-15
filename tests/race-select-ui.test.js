import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setupRaceSelectUI } from '../src/race-select-ui.ts';

test('home race selection (modes, rules, track picker, route maps) has one controller', () => {
  assert.equal(typeof setupRaceSelectUI, 'function');
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  for (const moved of [/function showTracks/, /function ensureRouteMaps/, /const raceRules/, /let selectedMode/, /\[data-race-preset\]/, /#recent-custom-runs/, /LAST_TRACK_KEY/])
    assert.doesNotMatch(main, moved);
});

test('the track picker renders in small steps instead of one long function', () => {
  const source = readFileSync(new URL('../src/race-select-ui.ts', import.meta.url), 'utf8');
  for (const step of ['renderModeRules', 'renderTrackButtons', 'renderRouteInfo', 'showGhost']) assert.match(source, new RegExp(`function ${step}\\(`));
});

test('13B the mode gallery markup is separate from Home; scripts only wire its one true choice per mode', async () => {
  const { MODES } = await import('../src/race-config.ts');
  const { readdirSync } = await import('node:fs');
  const src = new URL('../src/', import.meta.url), read = name => readFileSync(new URL(name, src), 'utf8');
  const app = read('App.vue');
  const gallery = read('ModeGallery.vue');
  assert.match(app, /<\/main>\s*<ModeGallery \/>/);
  for (const mode of MODES)
    assert.equal(gallery.split(`data-race-mode="${mode}"`).length - 1, 1, `ModeGallery.vue renders exactly one ${mode} button`);
  // Scripts never build or bind mode buttons outside the race-select controller: main.js stays screen flow.
  const scripts = readdirSync(src).filter(name => /\.(js|ts)$/.test(name));
  for (const name of scripts) {
    const code = read(name);
    // Building markup (a button template, a data attribute set in code), not a selector such as [data-race-mode="${x}"].
    assert.doesNotMatch(code, /<button[^>`]*data-race-mode|(?<!body)\.dataset\.raceMode\s*=(?!=)|setAttribute\(\s*['"]data-race-mode/, `${name} must not create mode buttons`);
    if (name !== 'race-select-ui.ts') assert.doesNotMatch(code, /\[data-race-mode\][^\n]*addEventListener|race-mode-tabs/, `${name} must not wire the mode picker`);
  }
});

test('reselecting the current mode avoids race recreation without swallowing daily exit or Event Lab', () => {
  const source = readFileSync(new URL('../src/race-select-ui.ts', import.meta.url), 'utf8');
  const block = source.slice(source.indexOf("  for (const button of document.querySelectorAll<HTMLElement>('button[data-race-mode]')) button.addEventListener"),
    source.indexOf("  for (const button of document.querySelectorAll<HTMLElement>('[data-race-preset]')) button.addEventListener"))
    .replaceAll('querySelectorAll<HTMLElement>', 'querySelectorAll').replaceAll('button.dataset.raceMode!', 'button.dataset.raceMode');
  const fixture = new Function(`
    let selectedMode = 'classic', upcomingSelection = 'preview', daily = false, changes = 0, labs = 0;
    let beforeCircuit;
    const CIRCUIT_ID = 'harbor-circuit';
    const race = { mode: 'classic', phase: 'ready', trackId: 'neon' }, getRace = () => race;
    const options = { getDaily: () => daily };
    const eventLab = { open() { labs++; } };
    const buttons = Object.fromEntries(['classic', 'time', 'circuit', 'eventlab'].map(mode => [mode, {
      dataset: { raceMode: mode }, addEventListener(_type, fn) { this.click = fn; }
    }]));
    const document = { querySelectorAll: () => Object.values(buttons) };
    function changeRaceSelection() { changes++; daily = false; race.mode = selectedMode; }
    ${block}
    return { click: mode => buttons[mode].click(), race, daily: () => { daily = true; },
      state: () => [selectedMode, changes, labs, upcomingSelection, daily], circuitRecall: () => beforeCircuit };
  `)();
  fixture.click('classic');
  assert.deepEqual(fixture.state(), ['classic', 0, 0, 'preview', false]);
  fixture.click('time');
  for (let i = 0; i < 20; i++) fixture.click('time');
  assert.deepEqual(fixture.state(), ['time', 1, 0, 'preview', false]);
  fixture.daily(); fixture.click('time');
  assert.deepEqual(fixture.state(), ['time', 2, 0, 'preview', false]);
  fixture.race.mode = 'classic'; fixture.click('time');
  assert.deepEqual(fixture.state(), ['time', 3, 0, 'preview', false]);
  fixture.click('eventlab'); fixture.click('eventlab');
  assert.deepEqual(fixture.state(), ['time', 3, 2, 'preview', false]);
  fixture.race.phase = 'racing'; fixture.click('circuit');
  assert.deepEqual(fixture.state(), ['time', 3, 2, 'preview', false]);
  fixture.race.phase = 'ready'; fixture.click('circuit');
  assert.deepEqual(fixture.state(), ['circuit', 4, 2, null, false]);
  assert.deepEqual(fixture.circuitRecall(), { trackId: 'neon', preview: 'preview' });
});
