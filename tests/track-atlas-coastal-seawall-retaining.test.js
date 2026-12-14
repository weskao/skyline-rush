import test from 'node:test';
import assert from 'node:assert/strict';
import { Raycaster, Vector3 } from 'three';
import { createSceneryKit } from '../src/world-tour-scenery.js';
import { trackFrame } from '../src/track-paths.ts';

test('inland seawall cut has a grounded opaque retaining face without changing the old banks or low',()=>{
  const kit=createSceneryKit(), chunk=41;
  try{
    const f=(c,low=false,packed=true,details=true)=>kit.terrain('coastal',c,low,true,null,packed,details);
    const outside=f(45), a=f(chunk), b=f(chunk+1), low=f(chunk,true), endless=f(chunk,false,true,false);
    const raw=f(chunk,false,false,false).children[0];
    for(const root of [outside,a,b,low,endless])assert.equal(root.children.length,1);
    const g=a.children[0].geometry, p=g.getAttribute('position'), old=raw.geometry.getAttribute('position');
    assert.deepEqual(p.array.slice(0,old.array.length),old.array);
    assert.ok(!a.children[0].material.transparent);
    assert.equal(low.children[0].geometry.getAttribute('position').count,56);
    assert.equal(endless.children[0].geometry.getAttribute('position').count,88);
    const newRows=21*4, added=p.count-(88+33);
    assert.equal(added,newRows+10*4,'add only the retaining face to the existing paired earth');
    assert.equal(outside.children[0].geometry.getAttribute('position').count,88+33);
    const start=old.count, p2=b.children[0].geometry.getAttribute('position');
    const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0)), q=new Vector3();
    const frame=trackFrame('coastal',4970,true), along=(p,x)=>(p.x-frame.point.x)*x[0]+(p.z-frame.point.z)*x[2];
    let high=0;
    for(let i=4;i<newRows-4;i++){
      q.fromBufferAttribute(p,start+i);
      assert.ok(along(q,frame.right)<-15,'retain marshaling clearance');
      ray.ray.origin.copy(q).y+=10;
      const [hit]=ray.intersectObject(raw);
      assert.ok(hit);
      if(i%4===0)assert.ok(q.y<hit.point.y+.01&&q.y>hit.point.y-.45);
      if(i%4===2 && q.y-hit.point.y>2.3)high++;
    }
    assert.ok(high>=8,'tall inshore wall face must read as a raised structure');
    const col=g.getAttribute('color'), col2=b.children[0].geometry.getAttribute('color');
    for(let j=0;j<4;j++){
      assert.deepEqual(p.array.slice((start+newRows-4+j)*3,(start+newRows-3+j)*3),p2.array.slice((start+j)*3,(start+j+1)*3));
      assert.deepEqual(col.array.slice((start+newRows-4+j)*3,(start+newRows-3+j)*3),col2.array.slice((start+j)*3,(start+j+1)*3));
    }
  } finally {kit.dispose();}
});

test('the middle seawall race window has a continuous inland cut without moving the terrain foot',()=>{
  const kit=createSceneryKit(),groups=[];
  const make=(chunk,low=false,finite=true)=>{
    const group=kit.terrain('coastal',chunk,low,true,null,true,finite);
    groups.push(group);
    assert.equal(group.children.length,1,'retain the paired terrain draw');
    return group.children[0];
  };
  try{
    const a=make(46),b=make(47),left=make(45),right=make(48),low=make(46,true),
      legacy=make(46,false,false),legacyB=make(47,false,false);
    const position=m=>m.geometry.attributes.position.array;
    const faceRows=21*4,start=44, added=faceRows+40;
    assert.equal(a.geometry.attributes.position.count,88+33+added,'inland wall must fill in the actual sea-wall turn');
    assert.equal(b.geometry.attributes.position.count,88+33+added);
    assert.equal(left.geometry.attributes.position.count,88+33);
    assert.equal(right.geometry.attributes.position.count,88+33);
    assert.equal(low.geometry.attributes.position.count,56);
    assert.equal(legacy.geometry.attributes.position.count,88);
    assert.equal(legacyB.geometry.attributes.position.count,88);
    assert.equal(a.material,b.material);
    for(const [candidate,stock] of [[a,legacy],[b,legacyB]]){
      assert.deepEqual(position(candidate).subarray(0,44*3),position(stock).subarray(0,44*3));
      assert.deepEqual(position(candidate).subarray((44+added)*3,(88+added)*3),position(stock).subarray(44*3));
      assert.equal(candidate.geometry.attributes.coastalRelief,undefined,'leave the rock-specific shading at the headland');
    }
    assert.deepEqual(position(a).slice((start+faceRows-4)*3,(start+faceRows)*3),
      position(b).slice(start*3,(start+4)*3),'seam keeps the same retaining face silhouette');
    const p=a.geometry.attributes.position, v=new Vector3(), ray=new Raycaster(new Vector3(),new Vector3(0,-1,0));
    for(const j of [8,10,24,26,40,42,60,62,72,74]){
      v.fromBufferAttribute(p,start+j);
      const f=trackFrame('coastal',5520+Math.floor(j/4)*6,true);
      const lateral=(v.x-f.point.x)*f.right[0]+(v.z-f.point.z)*f.right[2];
      assert.ok(lateral<-16,'new concrete is outside the racing shoulder');
      ray.ray.origin.copy(v).y+=9;
      const under=ray.intersectObject(legacy)[0].point.y;
      if(j%4===0) assert.ok(under-v.y>0&&under-v.y<.45,'the free edge is embedded in the existing bank');
      if(j%4===2) assert.ok(v.y-under>(j===10?.55:2.9),'the end tapers while the core reads as a raised retaining face');
    }
  }finally{groups.forEach(g=>g.children.forEach(m=>m.geometry.dispose()));kit.dispose();}
});
