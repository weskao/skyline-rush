import assert from 'node:assert/strict';
import test from 'node:test';
import { createMonsoonRuinsChunk } from '../src/courses/monsoon-ruins-scene.ts';

test('only the 7 courtyard gate blocks receive the recessed-stone cue', () => {
  const chunk=createMonsoonRuinsChunk({from:5250,to:5500,quality:'high'});
  try{
    const nodes=[];
    chunk.group.traverse(o=>{if (o.geometry?.userData.courtyardStairs?.length) nodes.push(o);});
    assert.equal(nodes.length,1);
    const g=nodes[0].geometry,[r]=g.userData.courtyardStairs;
    const signal=g.getAttribute('monsoonCourtyardWeathering');
    assert.ok(signal.normalized);
    const start=r.firstVertex+20*r.treadCount,end=r.firstVertex+r.vertices;
    assert.equal(end-start,140);
    assert.deepEqual(Array.from(signal.array.keys()).filter(i=>signal.array[i]===250),
      Array.from({length:end-start},(_,i)=>start+i));
    assert.equal(Array.from(signal.array.slice(r.firstVertex,start)).filter(v=>v===148).length,38);
  }finally{chunk.dispose();}
});
