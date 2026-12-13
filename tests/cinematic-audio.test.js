import assert from 'node:assert/strict';
import test from 'node:test';
import { OPENING } from '../src/cinematic-shots.ts';
import { OPENING_CUES } from '../src/cinematic-audio.ts';
import { FEEDBACK_SOUNDS, FEEDBACK_TEXTURES } from '../src/feedback-sounds.ts';

test('cinematic accents have authored sound and short bounded tails instead of reusing race signals', () => {
  const shots = new Set(OPENING.map(shot => shot.id));
  assert.equal(Object.keys(OPENING_CUES).length, 9);
  for (const [shot, cue] of Object.entries(OPENING_CUES)) {
    assert.ok(shots.has(shot));
    assert.match(cue, /^cinematic-/);
    assert.ok(FEEDBACK_SOUNDS[cue]?.length);
    for (const [, , duration, delay, volume] of FEEDBACK_SOUNDS[cue]) {
      assert.ok(duration + delay <= .42 && volume <= .05, cue);
    }
    assert.ok((FEEDBACK_TEXTURES[cue]?.[2] ?? 0) <= .42, cue);
  }
});
