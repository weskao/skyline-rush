import assert from 'node:assert/strict';
import test from 'node:test';
import * as plan from '../src/world-tour-detail-plan.js';

test('authored static props are selected in the detail plan, not by the chunk renderer',()=>{
  assert.equal(typeof plan.useAuthoredStaticProp,'function');
  const choose=plan.useAuthoredStaticProp, empty=()=>[], solid=()=>[{}];
  const signal={kind:'traffic-light'}, rock={kind:'rock-cut'}, hut={kind:'maintenance-hut'};
  assert.equal(choose('taipei',signal,'high',true,empty),true);
  assert.equal(choose('taipei',signal,'medium',true,empty),true);
  assert.equal(choose('taipei',signal,'high',false,empty),false);
  assert.equal(choose('taipei',signal,'low',true,empty),false);
  assert.equal(choose('alpine',rock,'high',true,empty),true);
  assert.equal(choose('alpine',hut,'medium',true,empty),true);
  assert.equal(choose('alpine',rock,'high',true,solid),false);
  assert.equal(choose('coastal',signal,'high',true,empty),false);
});
