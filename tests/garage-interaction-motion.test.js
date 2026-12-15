import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FEEDBACK_SOUNDS } from '../src/feedback-sounds.ts';

const source = file => readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8');
const motion = source('garage-interaction-feedback.css');
const gate = '@media (prefers-reduced-motion: no-preference) and (forced-colors: none)';
const gated = motion.slice(motion.indexOf(gate));
const keyframes = name => motion.match(new RegExp(`@keyframes ${name} \\{([\\s\\S]*?)\\n\\}`))?.[1];

test('Garage press, selection and equip motion only plays behind the reduced-motion and VFX gates', () => {
  assert.ok(motion.includes(gate));
  assert.match(gated, /body:not\(\.vfx-comfort, \[data-vfx-enabled="false"\]\) #garage-screen \{/);
  for (const rule of [
    /button:not\(:disabled, \.garage-hud-tab, \.garage-skin-preview-hitarea, \.garage-skin-action, \.demo-item-preview, \.rim-card\):active \{[^}]*filter: brightness\(/,
    /:is\(\.store-action-button:enabled, \.garage-mission-claim\):active \{[^}]*box-shadow: [^}]*#ff8248/,
    /\[aria-pressed="true"\]:not\([^{]*\.demo-item-preview[^{]*\{[^}]*animation: garage-select-pop var\(--dur-slow\) var\(--ease-out\)/,
    /\.garage-skin-card\[data-preview-active="true"\][^{]*\{[^}]*animation: garage-select-pop/,
    /\.garage-state-pill\[data-garage-tone="equipped"\] \{[^}]*animation: garage-equip-in var\(--dur-slow\)/,
  ]) {
    assert.match(gated, rule);
    assert.doesNotMatch(motion.slice(0, motion.indexOf(gate)), rule, 'motion must not run outside the gate');
  }
});

test('wheel rim cards and equipped badges do not play the Garage flare', () => {
  assert.match(gated, /\[aria-pressed="true"\]:not\([^)]*\.rim-card/);
  assert.doesNotMatch(gated, /\.rim-card-state\[data-state="equipped"\][^{]*\{[^}]*animation:/);
});

test('Garage press, selection and equip keyframes move paint only, never layout or hit boxes', () => {
  for (const name of ['garage-select-pop', 'garage-equip-in']) {
    const body = keyframes(name);
    assert.ok(body, name);
    assert.match(body, /box-shadow|filter|opacity/);
    assert.doesNotMatch(body, /transform|translate|scale|rotate|width|height|inset|margin|padding|top|left/, name);
  }
  assert.match(keyframes('garage-select-pop'), /#6de6f4/, 'selection flare stays cyan');
  assert.match(keyframes('garage-equip-in'), /#ff8248|#ffe2d4|brightness/, 'equip flare is the warm action colour');
});

test('Garage presses have a sound for every outcome, through the shared SFX bus', () => {
  const clickAudio = source('ui-click-audio.ts');
  for (const owner of ['.garage-mission-claim', '.demo-confirm .demo-primary'])
    assert.ok(clickAudio.includes(`'${owner}'`), `${owner} owns its sound`);
  const board = source('GarageMissionBoard.vue');
  assert.match(board, /inject<\(name: string\) => void>\('game-audio-cue', \(\) => \{\}\)/);
  assert.match(board, /if \(result\.status !== 'completed'\) cue\('action-unavailable'\)/);
});

test('every Garage sound cue names a sound the audio engine can play', () => {
  const engine = source('audio.js');
  const known = name => name in FEEDBACK_SOUNDS || engine.includes(`name === '${name}'`) || name === 'ui';
  const files = ['GarageMissionBoard.vue', 'GarageSkinCatalog.vue', 'GarageWheelRims.vue', 'Wave3DemoStore.vue',
    'Wave3DemoEntry.vue', 'AcquisitionReveal.vue', 'access/GaragePlaytestEquip.vue'];
  const cues = files.flatMap(file => [...source(file).matchAll(/\bcue\('([a-z0-9-]+)'\)/g)].map(([, name]) => [file, name]));
  assert.ok(cues.length >= 15);
  for (const [file, name] of cues) assert.ok(known(name), `${file}: ${name}`);
});
