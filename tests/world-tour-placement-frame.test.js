import assert from 'node:assert/strict';
import test from 'node:test';
import { Group } from 'three';
import { createSceneryKit } from '../src/world-tour-scenery.js';
import { trackFrame } from '../src/track-paths.ts';

test('one road frame provides both basis and origin when placing a World Tour prop', () => {
  const kit = createSceneryKit();
  try {
    for (const id of ['taipei','tokyo','alpine','coastal','cosmic']) {
      trackFrame(id,1300,true);
      const cost = sample => {
        const { sin, cos } = Math;
        let calls = 0;
        Math.sin = x => { calls++; return sin(x); };
        Math.cos = x => { calls++; return cos(x); };
        try { sample(); } finally { Math.sin = sin; Math.cos = cos; }
        return calls;
      };
      const prop = new Group();
      assert.equal(cost(() => kit.place(prop,id,1300,-40,0)), cost(() => trackFrame(id,1300,true)), id);
      const f = trackFrame(id,1300,true);
      assert.deepEqual(prop.position.toArray(), [f.point.x-40*f.right[0],f.point.y-40*f.right[1],f.point.z-40*f.right[2]], id);
    }
  } finally { kit.dispose(); }
});
