import assert from 'node:assert/strict';
import test from 'node:test';
import { classicRoadPosition } from '../src/classic-road-position.ts';

test('classic decoration points keep the rolling road origin and reuse the particle output',()=>{
  const route={point:(station,lateral=0)=>[station/2+lateral,-station],elevation:station=>station*.1};
  const out=[0,0,0];
  assert.equal(classicRoadPosition(route,140,3,9,100,out),out);
  assert.deepEqual(out,[23,13,-40]);
  assert.deepEqual(classicRoadPosition({point:route.point},80,-2,7,100),[-12,7,20]);
});
