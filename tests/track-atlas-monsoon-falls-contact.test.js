import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createMonsoonRuinsChunk } from '../src/courses/monsoon-ruins-scene.ts';
import { sampleMonsoonRoute } from '../src/courses/monsoon-ruins.ts';

test('water sheets touch their basalt ledges and the opaque rear cliff shares terrain', () => {
  const opts={from:6720,to:6790,quality:'high'};
  const chunk=createMonsoonRuinsChunk(opts);
  try {
    const g=chunk.group;
    g.updateMatrixWorld(true);
    const root=g.getObjectByName('monsoon-river-gorge-triple-waterfall');
    const ledges=root.children.filter(m=>m.name==='waterfall basalt ledge');
    const water=[];
    g.traverse(m=>{ if(m.name==='animated-waterfall-cascade') water.push(m); });
    assert.equal(ledges.length,3);
    assert.equal(water.length,3);
    assert.equal(new Set(water.map(m=>m.material)).size,1);
    for(let i=0;i<3;i++){
      const ledge=new THREE.Box3().setFromObject(ledges[i]), falling=new THREE.Box3().setFromObject(water[i]);
      assert.ok(falling.max.y>=ledge.min.y+.08&&falling.max.y<ledge.min.y+.7,'water starts within the lower lip');
      assert.ok(falling.min.z>=ledge.max.z&&falling.min.z-ledge.max.z<=.22,'water departs straight from the rock face');
    }
    const banks=g.children.filter(m=>m.name==='monsoon-jungle-river-valley-terrain');
    assert.equal(banks.length,2);
    const pos=banks[1].geometry.getAttribute('position'), colors=banks[1].geometry.getAttribute('color');
    const base=(Math.ceil((opts.to-opts.from)/15)+1)*10;
    assert.equal(banks[0].geometry.getAttribute('position').count,base);
    assert.ok(pos.count>base, 'the rear cliff is part of the existing terrain mesh');
    assert.equal(colors.count,pos.count);
    assert.equal(banks[1].material.transparent,false);
    const near=sampleMonsoonRoute('ground',6740);
    for(let i=base;i<pos.count;i++){
      const side=(pos.getX(i)-near.point[0])*near.right[0]+(pos.getZ(i)-near.point[2])*near.right[2];
      assert.ok(side>=53,'no rock geometry enters the driving or flight corridor');
    }
  }finally{chunk.dispose();}
});
