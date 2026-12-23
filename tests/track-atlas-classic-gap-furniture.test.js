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

test('finite Aurora’s reference shoulder uses short snow delineators rather than overhead lamp arms',()=>{
  const geo=new BoxGeometry(),material=new MeshBasicMaterial();
  const pillars=new InstancedMesh(geo,material,40),poles=new InstancedMesh(geo,material,48),lamps=new InstancedMesh(geo,material,24);
  const recorded=[], point=(s,x,y)=>[x,y,-s], put=(mesh,i,x,y,z,w,h,d)=>recorded.push({mesh,i,x,y,z,w,h,d});
  const sample=(id,reference)=>{recorded.length=0;updateClassicRoadFurniture(pillars,poles,lamps,id,[],720,point,undefined,put,true,reference);return recorded.filter(p=>p.mesh!==pillars);};
  try{
    const generic=sample('aurora',false);
    assert.equal(generic.length,72);
    assert.ok(generic.some(placement=>placement.y>=12),'the legacy view keeps its lights');
    const reference=sample('aurora',true);
    assert.equal(reference.length,72,'use the existing pole and lamp slots');
    assert.ok(reference.every(placement=>Math.abs(placement.x)>=12.5 && placement.y + placement.h/2 <=1.5 && placement.w<.3));
    for(let i=0;i<reference.length;i+=3){
      assert.equal(reference[i].x,reference[i+2].x);
      assert.equal(reference[i].z,reference[i+2].z);
    }
    assert.deepEqual(sample('canyon',true),generic);
  } finally {pillars.dispose();poles.dispose();lamps.dispose();geo.dispose();material.dispose();}
});

test('the piers under the finite Canyon road are dusty concrete, not the city’s blue steel',()=>{
  const geo=new BoxGeometry(), city=new MeshBasicMaterial({color:'#657481'}), other=new MeshBasicMaterial();
  const pillars=new InstancedMesh(geo,city,40), poles=new InstancedMesh(geo,other,48), lamps=new InstancedMesh(geo,other,24);
  const render=(id,showLights)=>{
    updateClassicRoadFurniture(pillars,poles,lamps,id,[],4500,(s,x,y)=>[x,y,-s],undefined,()=>{},showLights);
    return city.color.getHexString();
  };
  try{
    render('canyon',false);
    assert.ok(city.color.r>city.color.b*1.3,'warm beside the sandstone');
    assert.equal(render('canyon',true),'657481','the endless city look keeps its piers');
    render('canyon',false);
    assert.equal(render('neon',true),'657481','the next track gets its own piers back');
  }finally{pillars.dispose();poles.dispose();lamps.dispose();geo.dispose();city.dispose();other.dispose();}
});
