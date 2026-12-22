import test from 'node:test';
import assert from 'node:assert/strict';
import {createAuroraShelfGeometry} from '../src/aurora-escarpment.ts';

test('an Aurora shelf has no open end above its buried toe',()=>{
  const g=createAuroraShelfGeometry();
  try{
    const ix=g.index.array, p=g.attributes.position, uses=new Map();
    for(let i=0;i<ix.length;i+=3)for(const [a,b] of [[0,1],[1,2],[2,0]]){
      const edge=[ix[i+a],ix[i+b]].sort((m,n)=>m-n).join();
      uses.set(edge,(uses.get(edge)??0)+1);
    }
    const open=[...uses].filter(([,n])=>n===1).flatMap(([edge])=>edge.split(',').map(v=>p.getY(+v)));
    assert.ok(open.length>0);
    assert.ok(Math.max(...open)<=-.2,`open edge at ${Math.max(...open).toFixed(2)} of the shelf height`);
    // Each end face looks away from the shelf, so neither is culled from the road.
    const row=v=>Math.floor(v/10);
    for(const end of [0,5]){
      let faces=0;
      for(let i=0;i<ix.length;i+=3){
        const t=[ix[i],ix[i+1],ix[i+2]];
        if(!t.every(v=>row(v)===end))continue;
        const [a,b,c]=t, x=v=>p.getX(v), y=v=>p.getY(v);
        const nz=(x(b)-x(a))*(y(c)-y(a))-(y(b)-y(a))*(x(c)-x(a));
        assert.ok(end?nz>0:nz<0,`end ${end} face ${t}`);
        faces++;
      }
      assert.equal(faces,8);
    }
  }finally{g.dispose();}
});
