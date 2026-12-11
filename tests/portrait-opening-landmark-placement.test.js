import assert from 'node:assert/strict';
import test from 'node:test';
import { ATLAS_MARGIN, atlasCorridorClearance, atlasPlans } from '../src/track-atlas-placement.ts';

test('four narrow approach scenes keep their first landmark on the longer safe sightline',()=>{
  for(const id of ['cosmic','dune-tempest','monsoon-ruins','volcanic-crown']){
    const [opening,next]=atlasPlans(id);
    assert.deepEqual([...new Set(opening.map(a=>a.metres))],[145,225,315,485,85],id);
    assert.ok(next[0].metres>485,id+' only first station');
    for(const a of opening)assert.ok(atlasCorridorClearance(id,a.x,a.z)>=ATLAS_MARGIN,id+' both fallback and primary stay outside corridors');
  }
  for(const id of ['canyon','aurora','alpine','taipei','skyfall-archipelago','stormline-megacity','frostbite-canyon']){
    assert.equal(atlasPlans(id)[0][0].metres,85,id+' retains prior successful opening');
  }
});
