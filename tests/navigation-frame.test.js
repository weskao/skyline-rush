import test from 'node:test';
import assert from 'node:assert/strict';
import { navigationFrame } from '../src/navigation-frame.ts';
const near = (a,b) => assert.ok(Math.abs(a-b)<1e-8, `${a} != ${b}`);
test('player remains anchored and forward is up regardless of world heading', () => {
  for (const [dx,dy] of [[1,0],[0,1],[-1,0],[0,-1],[3,4]]) {
    const frame = navigationFrame({x:200,y:300}, {x:dx,y:dy});
    assert.deepEqual(frame.project({x:200,y:300}), {x:56,y:76});
    const ahead = frame.project({x:200+dx*10,y:300+dy*10});
    near(ahead.x,56); assert.ok(ahead.y<76);
    const right = frame.project({x:200-dy*10,y:300+dx*10});
    assert.ok(right.x>56); near(right.y,76);
  }
});
test('same metre distance is equal on both axes; zero heading is finite', () => {
  const frame = navigationFrame({x:0,y:0},{x:0,y:0});
  const p=frame.project({x:100,y:0}), q=frame.project({x:0,y:100});
  near(Math.hypot(p.x-56,p.y-76),12.5);
  near(Math.hypot(q.x-56,q.y-76),12.5);
  assert.doesNotMatch(frame.transform,/NaN|Infinity/);
});
