import assert from 'node:assert/strict';
import {test} from 'node:test';
import {updateWorldTourHeroVisibility} from '../src/world-tour-hero-visibility.js';
import {updateWorldTourHeroVisibility as legacy} from '../src/world-tour-landmarks.js';

test('runtime landmark culling preserves tier ownership and restores its two motion clocks',()=>{
  assert.equal(legacy,updateWorldTourHeroVisibility);
  const entry=(kind,at,{officeFlagTime,templeLanternTime}={})=>({
    userData:{entry:{kind,at},officeFlagTime,templeLanternTime},
  });
  const flag={value:-1},lantern={value:-1};
  const office=entry('office',340,{officeFlagTime:flag}),temple=entry('temple',950,{templeLanternTime:lantern});
  const planet=entry('planet',1200),edge=entry('bridge',2000);
  const group={children:[office,temple,planet,edge]};
  updateWorldTourHeroVisibility(group,100,11,false,false,true);
  assert.deepEqual(group.children.map(o=>o.visible),[true,true,false,false]);
  assert.equal(flag.value,11);assert.equal(lantern.value,11);
  updateWorldTourHeroVisibility(group,101,12,true,false,false);
  assert.deepEqual(group.children.map(o=>o.visible),[true,true,true,true]);
  assert.equal(flag.value,0);assert.equal(lantern.value,0);
  updateWorldTourHeroVisibility(group,101,13,false,true,false);
  assert.ok(group.children.every(o=>!o.visible));
  assert.equal(flag.value,0);assert.equal(lantern.value,0);
});
