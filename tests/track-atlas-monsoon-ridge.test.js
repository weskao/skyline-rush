import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createMonsoonRuinsChunk } from '../src/courses/monsoon-ruins-scene.ts';
import { monsoonTerrainHeight,sampleMonsoonRoute } from '../src/courses/monsoon-ruins.ts';

const banks=c=>c.group.children.filter(o=>o.name==='monsoon-jungle-river-valley-terrain');
const base=(from,to)=>(Math.ceil((to-from)/15)+1)*10;

test('Monsoon ridge masonry is seated beside the living shoulder in existing terrain draws',()=>{
  const opts={from:9460,to:9700,quality:'low'};
  const chunk=createMonsoonRuinsChunk(opts);
  try {
    assert.equal(banks(chunk).length,2);
    const [kerb,other]=banks(chunk),attr=kerb.geometry.getAttribute('position');
    const count=base(opts.from,opts.to);
    assert.equal(other.geometry.getAttribute('position').count,count);
    assert.ok(attr.count>count+100,'visible stone ranks sit on only the authored side of the ridge');
    assert.ok(kerb.geometry.index.count/3<720,'the terrain shares a bounded amount of added geometry');
    const clear=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0),0,4.5);
    const f=sampleMonsoonRoute('ground',9500);
    let exposed=0;
    for(let s=9460.5;s<9700;s+=1.75){
      const frame=sampleMonsoonRoute('ground',s);
      for(const side of [-13.3,-9,0,9,13.3]){
        clear.ray.origin.set(frame.point[0]+frame.right[0]*side,frame.point[1]+5,
          frame.point[2]+frame.right[2]*side);
        assert.deepEqual(clear.intersectObjects(banks(chunk),false),[]);
      }
      const lateral=-16.3;
      const ground=monsoonTerrainHeight(s,lateral);
      clear.ray.origin.set(frame.point[0]+frame.right[0]*lateral,ground+4,
        frame.point[2]+frame.right[2]*lateral);
      if(clear.intersectObject(kerb,false).some(hit=>hit.point.y>ground+.3))exposed++;
    }
    assert.ok(exposed>80,'the caps must be above the actual damp shoulder');
    assert.equal(kerb.material.transparent,false);
    assert.ok(f.point.every(Number.isFinite));
  }finally{chunk.dispose();}
});

test('splitting a Monsoon ridge chunk leaves the same masonry height and color at the cut',()=>{
  const first=createMonsoonRuinsChunk({from:9460,to:9520,quality:'medium'});
  const second=createMonsoonRuinsChunk({from:9520,to:9580,quality:'medium'});
  const check=(chunk,lo,hi)=>{
    const geo=banks(chunk)[0].geometry, p=geo.getAttribute('position'), c=geo.getAttribute('color');
    const frame=sampleMonsoonRoute('ground',9520), r=new THREE.Vector3(...frame.right),
      u=new THREE.Vector3(frame.forward[0],0,frame.forward[2]).normalize(), center=new THREE.Vector3(...frame.point);
    const found=new Set(),q=new THREE.Vector3();
    for(let i=base(lo,hi);i<p.count;i++){
      q.fromBufferAttribute(p,i).sub(center);
      if(Math.abs(q.dot(u))<.003)
        found.add([q.dot(r),q.y,c.getX(i),c.getY(i),c.getZ(i)].map(v=>v.toFixed(3)).join(','));
    }
    return [...found].sort();
  };
  try{
    const a=check(first,9460,9520),b=check(second,9520,9580);
    assert.ok(a.length>3,'cut crosses the same multi-sided cap');
    assert.deepEqual(a,b);
  }finally{first.dispose();second.dispose();}
});

test('ridge blocks leave every sampled lane clear through the last 3.3 km',()=>{
  const ray=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0),0,8);
  let checked=0;
  for(let from=9246;from<12562;from+=240){
    const to=Math.min(from+240,12562),chunk=createMonsoonRuinsChunk({from,to,quality:'medium'});
    const terrain=banks(chunk);
    try {
      assert.equal(terrain.length,2);
      for(let s=from+.5;s<to;s+=4){
        const f=sampleMonsoonRoute('ground',s);
        for(const lane of [-13.3,-7,0,7,13.3]){
          ray.ray.origin.set(f.point[0]+f.right[0]*lane,f.point[1]+8.3,
            f.point[2]+f.right[2]*lane);
          assert.equal(ray.intersectObjects(terrain,false).length,0,
            `ridge mesh intrudes at ${s} m, lane ${lane}`);
          checked++;
        }
      }
    }finally{chunk.dispose();}
  }
  assert.equal(checked,4145);
});


test('final Monsoon ridge masonry finish is tagged only on the existing stone blocks and keeps metric phase at a stream split',()=>{
  const from=12250,cut=12276,to=12300;
  const chunk=createMonsoonRuinsChunk({from,to,quality:'medium'});
  const a=createMonsoonRuinsChunk({from,to:cut,quality:'high'});
  const b=createMonsoonRuinsChunk({from:cut,to,quality:'high'});
  const early=createMonsoonRuinsChunk({from:9460,to:9500,quality:'high'});
  const written=c=>banks(c)[0].geometry.getAttribute('monsoonRidgeMortar');
  try{
    const full=written(chunk),left=written(a),right=written(b);
    assert.ok(full?.normalized && full.array instanceof Uint16Array);
    assert.equal(full.count,banks(chunk)[0].geometry.attributes.position.count);
    for(let i=0;i<base(from,to);i++)assert.equal(full.getX(i),0,'generic soil gets no mortar');
    assert.ok(full.getX(base(from,to))>=.5);
    assert.ok(banks(chunk)[1].geometry.attributes.monsoonRidgeMortar.array.every(v=>v===0),'opposite bank gets no mortar');
    for(let i=0;i<4;i++){
      assert.equal(left.getX(left.count-4+i),right.getX(base(cut,to)+i));
      assert.equal(left.getY(left.count-4+i),right.getY(base(cut,to)+i));
    }
    assert.equal(written(early),undefined);
    const shader={uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',
      fragmentShader:'#include <common>\n#include <color_fragment>'};
    banks(chunk)[0].material.onBeforeCompile(shader);
    assert.match(shader.fragmentShader,/monsoonRidgeMortarLine/);
    chunk.update(0,true,'high');
    assert.equal(shader.uniforms.monsoonGroundMix.value,1);
    chunk.update(0,true,'low');
    assert.equal(shader.uniforms.monsoonGroundMix.value,0);
  }finally{[chunk,a,b,early].forEach(c=>c.dispose());}
});


test('Monsoon exit verge grows a shader-only moss/litter footprint behind the final left wall',()=>{
  const chunk=createMonsoonRuinsChunk({from:12300,to:12400,quality:'high'});
  const other=createMonsoonRuinsChunk({from:11900,to:12000,quality:'high'});
  try{
    const [near,far]=banks(chunk),g=near.geometry;
    const metadata=g.getAttribute('monsoonRidgeMortar');
    for(let index=0;index<base(12300,12400);index++){
      assert.equal(metadata.getX(index),0,'soil retains the non-mortar tag');
      assert.equal(metadata.getY(index),index%10===0?1:0,'only the first soil row coordinate seeds the wall-side band');
    }
    assert.ok(far.geometry.attributes.monsoonRidgeMortar.array.every(v=>v===0));
    const old=banks(other)[0].geometry.attributes.monsoonRidgeMortar;
    for(let i=0;i<base(11900,12000);i++)assert.equal(old.getY(i),0);
    const shader={uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',
      fragmentShader:'#include <common>\n#include <color_fragment>'};
    near.material.onBeforeCompile(shader);
    assert.match(shader.fragmentShader,/monsoonExitLeafLitter/);
    assert.match(shader.fragmentShader,/monsoonExitVergeBand/);
    chunk.update(0,true,'high');
    assert.equal(shader.uniforms.monsoonGroundMix.value,1);
    chunk.update(0,true,'low');
    assert.equal(shader.uniforms.monsoonGroundMix.value,0);
  } finally {chunk.dispose();other.dispose();}
});
