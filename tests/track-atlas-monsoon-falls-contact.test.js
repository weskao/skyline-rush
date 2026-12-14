import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createMonsoonRuinsChunk } from '../src/courses/monsoon-ruins-scene.ts';
import { monsoonGorgeClearing } from '../src/courses/monsoon-gorge.ts';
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
    for (const sheet of water) {
      sheet.geometry.computeBoundingBox();
      const {min,max}=sheet.geometry.boundingBox;
      const width=max.x-min.x;
      assert.ok(width>=19&&width<=19.5,'widen the visible sheet while keeping the three cascades separate');
    }
    assert.equal(new Set(water.map(m=>m.material)).size,1);
    const material=water[0].material;
    assert.match(material.fragmentShader,/float strand = .*sin\(u \* 37/);
    assert.match(material.fragmentShader,/float mist = 1\. - smoothstep/);
    assert.ok(material.depthTest && !material.depthWrite);
    for(let i=0;i<3;i++){
      const ledge=new THREE.Box3().setFromObject(ledges[i],true), falling=new THREE.Box3().setFromObject(water[i],true);
      ledges[i].geometry.computeBoundingBox();
      const lipLocal=ledges[i].position.z+ledges[i].geometry.boundingBox.max.z;
      const frontPoint=root.worldToLocal(water[i].getWorldPosition(new THREE.Vector3()));
      assert.ok(falling.max.y>=ledge.min.y+.08&&falling.max.y<ledge.min.y+.7,'water starts within the lower lip');
      assert.ok(frontPoint.z>=lipLocal&&frontPoint.z-lipLocal<=.22,'water departs straight from the rock face');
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


test('the gorge faces the arriving race camera and keeps the fall approach clear without clearing both sides',()=>{
  const chunk=createMonsoonRuinsChunk({from:6720,to:6790,quality:'high'});
  try{
    const root=chunk.group.getObjectByName('monsoon-river-gorge-triple-waterfall');
    chunk.group.updateMatrixWorld(true);
    const near=sampleMonsoonRoute('ground',6740), roadInward=new THREE.Vector3(...near.right).negate();
    const offset=-root.position.clone().sub(new THREE.Vector3(...near.point)).dot(roadInward);
    assert.ok(offset>=80&&offset<=95,'water and cliff should sit outside the right shoulder but not at distant landscape range');
    const facing=new THREE.Vector3(0,0,1).applyQuaternion(root.quaternion);
    assert.ok(facing.dot(roadInward)>.70,'fall should face the road approach');
    assert.ok(monsoonGorgeClearing(6600,54)>.75);
    assert.equal(monsoonGorgeClearing(6600,-54),0);
    assert.equal(monsoonGorgeClearing(7900,54),0);
    assert.equal(monsoonGorgeClearing(6600,132),0);
  }finally{chunk.dispose();}
});

test('the waterfall crest breaks into low chipped fronts instead of square lintels',()=>{
  const chunk=createMonsoonRuinsChunk({from:6720,to:6790,quality:'high'});
  try {
    const root=chunk.group.getObjectByName('monsoon-river-gorge-triple-waterfall');
    const ledges=root.children.filter(mesh=>mesh.name==='waterfall basalt ledge');
    assert.equal(ledges.length,3);
    for(const {geometry} of ledges){
      assert.equal(geometry.index.count,324,'reuse the original opaque crest triangles');
      const p=geometry.attributes.position;
      const crest=[];
      for(let i=0;i<p.count;i++){
        const y=p.getY(i),z=p.getZ(i);
        if(z>5 && y>-1.5)crest.push(y);
      }
      assert.ok(crest.length>3,'still has an exposed rock edge');
      assert.ok(Math.max(...crest)<1.4,'visible front is a short rocky lip rather than a full-height box');
      assert.ok(Math.max(...crest)-Math.min(...crest)>.45,'front profile has vertically irregular chipped corners');
      geometry.computeBoundingBox();
      assert.equal(geometry.boundingBox.min.y,-3.5,'preserve the exact water start height');
      assert.equal(geometry.boundingBox.max.z,7.5,'preserve the water start plane');
    }
  } finally {chunk.dispose();}
});

test('plunge mist fades out on all four plane edges and its rising texture freezes in reduced motion',()=>{
  const chunk=createMonsoonRuinsChunk({from:6720,to:6790,quality:'high'});
  try{
    const mist=chunk.group.getObjectByName('monsoon-mist-sheets');
    const material=mist.children[0].material;
    assert.equal(mist.children.length,3);
    assert.ok(mist.children.every(sheet=>sheet.material===material));
    assert.equal(material.depthWrite,false);
    assert.equal(material.forceSinglePass,true);
    assert.match(material.fragmentShader??'',/vec2 perimeter = min\(vFlow, 1\. - vFlow\)/,
      'no visible rectangular boundaries in the transparent plume');
    assert.match(material.fragmentShader,/vFlow\.y\s*\*\s*[\d.]+\s*-\s*flowTime\s*\*\s*[\d.]+/,
      'local texture moves up while the plunge pool stays fixed');
    chunk.update(2,false);
    assert.equal(material.uniforms.flowTime.value,2);
    chunk.update(5,false);
    assert.equal(material.uniforms.flowTime.value,5);
    chunk.update(5,true);
    assert.equal(material.uniforms.flowTime.value,0);
    chunk.update(10,true);
    assert.equal(material.uniforms.flowTime.value,0);
  }finally{chunk.dispose();}
});

test('the same three plunge pools and mist sheets share their respective meshes without losing separate animation or disposal',()=>{
  const chunk=createMonsoonRuinsChunk({from:6720,to:6790,quality:'high'});
  try{
    const mist=chunk.group.getObjectByName('monsoon-mist-sheets').children;
    const pools=chunk.group.getObjectByName('monsoon-river-gorge-triple-waterfall').children
      .filter(node=>node.name==='misty-waterfall-plunge-basin');
    for(const group of [mist,pools]){
      assert.equal(group.length,3,'preserves all three meshes and draws');
      assert.equal(new Set(group.map(node=>node.geometry)).size,1,'one template for the three identical shapes');
      assert.equal(new Set(group.map(node=>node.position.x)).size,3,'each node keeps an independent location');
    }
    assert.ok(pools.every(pool=>pool.castShadow&&pool.receiveShadow));
    assert.ok(mist.every(sheet=>!sheet.material.depthWrite));
    let released=0;
    for(const mesh of [mist[0],pools[0]])mesh.geometry.addEventListener('dispose',()=>released++);
    chunk.update(0,true); // initial normal frame already phases the second and third plumes.
    const positions=mist.map(sheet=>sheet.position.x);
    chunk.update(2,false);
    assert.ok(mist.some((sheet,i)=>sheet.position.x!==positions[i]));
    chunk.update(2,true);
    assert.deepEqual(mist.map(sheet=>sheet.position.x),positions);
    chunk.dispose();chunk.dispose();
    assert.equal(released,2,'both shared shapes are released exactly once');
  }finally{chunk.dispose();}
});
