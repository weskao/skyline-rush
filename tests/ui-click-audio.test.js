import test from 'node:test';
import assert from 'node:assert/strict';
import { FEEDBACK_SOUNDS, STINGERS } from '../src/feedback-sounds.ts';
import { setupMenuClickAudio, trackInteractionCues } from '../src/ui-click-audio.ts';

test('menu feedback is short, distinct and does not duck game music', () => {
  const cues = Object.entries(FEEDBACK_SOUNDS).filter(([name]) => name.startsWith('menu-'));
  assert.equal(cues.length, 4);
  assert.equal(new Set(cues.map(([, [[hz]]]) => hz)).size, 4);
  for (const [name, notes] of cues) {
    assert.equal(notes.length, 1);
    const [,, duration, delay, volume] = notes[0];
    assert.ok(duration < .09 && !delay && volume < .03);
    assert.ok(!STINGERS.has(name));
  }
});

test('delegated clicks preserve an existing cue, mute, and the original click target', t => {
  let capture, bubble, enabled = true;
  class Button {
    constructor({ inactive, action } = {}) { Object.assign(this, { inactive, action }); }
    closest(selector) { return selector.startsWith('button') || (selector.startsWith(':disabled') && this.inactive) ? this : null; }
    matches(selector) { return this.action && selector.includes(this.action); }
  }
  for (const [name, value] of Object.entries({
    Element: Button,
    document: { addEventListener: (_, listener) => { capture = listener; } },
    window: { addEventListener: (_, listener) => { bubble = listener; } },
  })) {
    const old = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { value, configurable: true });
    t.after(() => { if (old) Object.defineProperty(globalThis, name, old); else delete globalThis[name]; });
  }
  const calls = [], sound = trackInteractionCues((...args) => calls.push(args));
  const capturedCue = sound.cue;
  setupMenuClickAudio(sound, () => enabled);
  function activate(target = new Button(), handler = () => {}, isTrusted = true) {
    const event = { target, isTrusted };
    capture(event); handler(); bubble(event);
  }
  activate();
  activate(new Button({ action:'#mode-gallery-back' }));
  activate(new Button({ action:'[aria-pressed]' }));
  activate(new Button({ action:'#mode-gallery-done' }));
  activate(new Button({ action:'#track-choose-confirm' }));
  activate(new Button({ inactive:true }));
  activate(undefined, () => capturedCue('pause', .1));
  activate(undefined, () => capturedCue('acquisition-stop'));
  activate(undefined, () => { enabled = false; });
  activate();
  enabled = true;
  activate(undefined, undefined, false);
  assert.deepEqual(calls.map(([name]) => name), ['menu-tap','menu-back','menu-select','menu-confirm','pause','acquisition-stop','menu-tap']);
  assert.deepEqual(calls[4], ['pause', .1]);
});
