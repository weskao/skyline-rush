import assert from 'node:assert/strict';
import test from 'node:test';
import { BoxGeometry, InstancedMesh, Matrix4, MeshBasicMaterial, Vector3 } from 'three';
import { updateClassicRoadFurniture } from '../src/classic-gap-furniture.ts';
import { CANYON_GAP } from '../src/track-profile-road.ts';

test('generic supports and lights do not hang across the Canyon bridge opening',()=>{
  const geo=new BoxGeometry(),material=new MeshBasicMaterial();
  const pillars=new InstancedMesh(geo,material,40),poles=new InstancedMesh(geo,material,48),lamps=new InstancedMesh(geo,material,24);
  const m=new Matrix4(),p=new Vector3(),origin=3690, sections=[CANYON_GAP];
  const put=(mesh,i,x,y,z,w,h,d)=>{mesh.setMatrixAt(i,m.makeScale(w,h,d).setPosition(x,y,z));};
  const point=(s,x,y)=>[x,y,-s];
  const draw=id=>updateClassicRoadFurniture(pillars,poles,lamps,id,sections,origin,point,undefined,put);
  const yAt=(mesh,i)=>{mesh.getMatrixAt(i,m);return p.setFromMatrixPosition(m).y;};
  try{
    draw('canyon');
    for(let i=0;i<40;i++){
      const s=Math.floor(origin/36)*36+(i-2)*36;
      assert.equal(yAt(pillars,i)<-500,s+1>CANYON_GAP.from-96 && s-1<CANYON_GAP.to+96);
    }
    for(let i=0;i<24;i++){
      const s=Math.floor(origin/60)*60+(i-1)*60;
      const absent=s+.25>CANYON_GAP.from&&s-.25<CANYON_GAP.to;
      assert.equal(yAt(poles,i*2)<-500,absent);
      assert.equal(yAt(poles,i*2+1)<-500,absent);
      assert.equal(yAt(lamps,i)<-500,absent);
    }
    draw('neon');
    for(let i=0;i<40;i++){
      const s=Math.floor(origin/36)*36+(i-2)*36;
      assert.equal(yAt(pillars,i)<-500,s+1>CANYON_GAP.from && s-1<CANYON_GAP.to);
    }
  } finally {pillars.dispose();poles.dispose();lamps.dispose();geo.dispose();material.dispose();}
});

test('a Coast lamp stays with its post when its absolute station moves to a different pool slot',()=>{
  const geo=new BoxGeometry(),material=new MeshBasicMaterial();
  const pillars=new InstancedMesh(geo,material,40),poles=new InstancedMesh(geo,material,48),lamps=new InstancedMesh(geo,material,24);
  const m=new Matrix4(),p=new Vector3();
  const put=(mesh,i,x,y,z,w,h,d)=>{mesh.setMatrixAt(i,m.makeScale(w,h,d).setPosition(x,y,z));};
  const point=(s,x,y)=>[x,y,-s];
  const sample=(origin,slot)=>{
    updateClassicRoadFurniture(pillars,poles,lamps,'coast',[],origin,point,undefined,put);
    return [lamps, poles].map((mesh,j)=>{
      mesh.getMatrixAt(j?slot*2:slot,m);
      return p.setFromMatrixPosition(m).toArray();
    });
  };
  try{
    // The 600 m lamp should stay on the left whether it owns slot 2 or slot 1.
    const a=sample(540,2),b=sample(600,1);
    assert.deepEqual(a,b);
    assert.ok(b.every(([x,y,z])=>x<0 && y>0 && z===-600));
  }finally{pillars.dispose();poles.dispose();lamps.dispose();geo.dispose();material.dispose();}
});

test('finite Canyon’s reference daylight skips the city lamp batch and its per-frame uploads',()=>{
  const geo=new BoxGeometry(), material=new MeshBasicMaterial();
  const pillars=new InstancedMesh(geo,material,40), poles=new InstancedMesh(geo,material,48), lamps=new InstancedMesh(geo,material,24);
  const calls=[], versions=()=>[poles,lamps].map(x=>x.instanceMatrix.version);
  const point=(station,x,y)=>[x,y,-station], put=(mesh,..._data)=>calls.push(mesh);
  const render=showLights=>updateClassicRoadFurniture(pillars,poles,lamps,'canyon',[CANYON_GAP],980,point,undefined,put,showLights);
  try{
    const baseline=versions();
    render(false);
    assert.equal(calls.length,40);
    assert.ok(calls.every(x=>x===pillars));
    assert.deepEqual(versions(),baseline);
    calls.length=0;
    render(true);
    assert.equal(calls.filter(x=>x===poles).length,48);
    assert.equal(calls.filter(x=>x===lamps).length,24);
    assert.deepEqual(versions(),baseline.map(n=>n+1));
  }finally{pillars.dispose();poles.dispose();lamps.dispose();geo.dispose();material.dispose();}
});
