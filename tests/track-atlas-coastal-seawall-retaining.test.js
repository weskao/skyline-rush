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
