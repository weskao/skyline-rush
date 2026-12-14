import assert from 'node:assert/strict';
import test from 'node:test';
import { BoxGeometry,InstancedMesh,Matrix4,MeshBasicMaterial,Scene } from 'three';
import { createFrostbiteRaceScene } from '../src/frostbite-race-scene.ts';
import { FROSTBITE_TRACK,frostbiteFrame } from '../src/courses/frostbite-race.ts';
import {createFrostbiteReflectorWindow} from '../src/courses/frostbite-reflector-window.ts';

test('Frostbite keeps all nearby markers with one reused batch, including the actual finish runout',()=>{
  const race=createFrostbiteRaceScene(new Scene()), markers=race.group.getObjectByName('edge-reflectors');
  const matrix=new Matrix4();
  const sample=i=>{markers.getMatrixAt(i,matrix);return matrix.toArray();};
  const key=values=>values.join('/');
  const source=Array.from({length:markers.count},(_,i)=>sample(i)), sources=new Set(source.map(key));
  const instance=markers.instanceMatrix;
  try {
    assert.equal(markers.count,1178,'authoring still sees all exact poses before the first race update');
    race.update(0,'high');
    assert.ok(markers.count>100 && markers.count<450,'distant markers do not submit unnecessary triangles');
    const version=instance.version;
    for(let i=0;i<5;i++)race.update(0,'high',i);
    assert.equal(instance.version,version,'steady frames do not rewrite the instance buffer');
    for(const d of [1500,3700,5680,7500,11000,FROSTBITE_TRACK.length]){
      race.update(d,'high');
      const visible=Array.from({length:markers.count},(_,i)=>key(sample(i))), set=new Set(visible), p=frostbiteFrame(d).point;
      assert.ok(visible.length<900 && instance===markers.instanceMatrix);
      assert.equal(set.size,visible.length);
      assert.ok(visible.every(x=>sources.has(x)),'packing only copies the original matrices');
      for(const row of source)if(Math.hypot(p.x-row[12],p.z-row[14])<1830)
        assert.ok(set.has(key(row)),`near marker missing when player is at ${d}`);
      if(d===FROSTBITE_TRACK.length)
        assert.ok(source.slice(-18).every(row=>set.has(key(row))),'all finish markers remain live');
    }
  }finally{race.dispose();}
});

test('Frostbite uploads only changed live marker matrices and retains pending ranges until render',()=>{
  const geom=new BoxGeometry(), material=new MeshBasicMaterial();
  const positions=[0,400,2000,2400,4000,6200,7000,8000];
  const mesh=new InstancedMesh(geom,material,positions.length), m=new Matrix4();
  positions.forEach((x,i)=>mesh.setMatrixAt(i,m.makeTranslation(x,0,0)));
  const update=createFrostbiteReflectorWindow(mesh), buf=mesh.instanceMatrix;
  try{
    update(0,0);
    assert.equal(mesh.count,3);
    assert.deepEqual(buf.updateRanges,[],'original contiguous prefix needs no write');
    buf.onUploadCallback(); // initial bufferData is full allocation
    update(1200,0);
    assert.equal(mesh.count,4);
    assert.deepEqual(buf.updateRanges,[],'growing to an already uploaded instance needs no write');
    update(2520,0);
    assert.equal(mesh.count,3);
    assert.deepEqual(buf.updateRanges,[{start:0,count:48}],'upload only the three replacement matrices');
    update(4050,0);
    assert.equal(mesh.count,2);
    assert.deepEqual(buf.updateRanges,[{start:0,count:48}],'do not drop a pending write when another update happens before rendering');
    const version=buf.version;
    update(4051,0);
    assert.equal(buf.version,version,'same sector does not enqueue or upload again');
    buf.onUploadCallback();
    assert.deepEqual(buf.updateRanges,[],'full initial upload flushes any now-satisfied pending data');
    const current=Array.from({length:mesh.count},(_,i)=>{mesh.getMatrixAt(i,m);return m.elements[12];});
    assert.deepEqual(current,[2400,4000]);
  }finally{mesh.dispose();geom.dispose();material.dispose();}
});
