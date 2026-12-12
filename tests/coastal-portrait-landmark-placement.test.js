import assert from 'node:assert/strict';
import test from 'node:test';
import { ATLAS_MARGIN, atlasCorridorClearance, atlasPlans } from '../src/track-atlas-placement.ts';

test('Coastal opens with the visible long approach while retaining the closer safe fallback',()=>{
  const [opening,next]=atlasPlans('coastal');
  const distances=[...new Set(opening.map(a=>a.metres))];
  assert.deepEqual(distances,[145,225,315,485,85]);
  assert.ok(next[0].metres>485);
  for(const a of opening)assert.ok(atlasCorridorClearance('coastal',a.x,a.z)>=ATLAS_MARGIN);
});
