import assert from 'node:assert/strict';
import test from 'node:test';
import { Mesh, Scene } from 'three';
import { WebGLAttributes } from 'three/src/renderers/webgl/WebGLAttributes.js';
import { createStormlineRaceScene } from '../src/stormline-megacity-race-scene.ts';

test('Stormline submits the original visible centre markings in one draw and updates indices only across culling changes',()=>{
  const race=createStormlineRaceScene(new Scene());
  try {
    const batch=race.group.getObjectByName('Stormline live lane guides batch');
    assert.ok(batch instanceof Mesh,'a single runtime draw must replace the per-chunk lane draws');
    const rows=race.group.children.flatMap(chunk=>chunk.children.filter(o=>o.name.startsWith('stormline:lane-guides:')).map(mesh=>({chunk,mesh})));
    assert.ok(rows.length>40,'the authored per-chunk guides remain inspectable');
    assert.ok(rows.every(({mesh})=>!mesh.visible),'the editable source pieces must not double-draw');
    const expected=()=>rows.filter(({chunk})=>chunk.visible).flatMap(({mesh:m})=>[...m.geometry.index.array]
      .flatMap(i=>[m.geometry.attributes.position.getX(i),m.geometry.attributes.position.getY(i),m.geometry.attributes.position.getZ(i)]));
    const obtained=()=>[...batch.geometry.index.array.slice(0,batch.geometry.drawRange.count)]
      .flatMap(i=>[batch.geometry.attributes.position.getX(i),batch.geometry.attributes.position.getY(i),batch.geometry.attributes.position.getZ(i)]);
    race.update(410,1,false,'high');
    assert.ok(batch.geometry.drawRange.count>0);
    assert.deepEqual(obtained(),expected());
    const rev=batch.geometry.index.version;
    race.update(410,2,false,'high');
    assert.equal(batch.geometry.index.version,rev,'motion clock changes must not upload the same index list');
    race.update(10480,8,true,'low');
    assert.ok(batch.geometry.index.version>rev,'a changed camera/road window should update only the new indices');
    assert.deepEqual(obtained(),expected());
    let cleared=0;batch.geometry.addEventListener('dispose',()=>cleared++);
    race.dispose();race.dispose();
    assert.equal(cleared,1);
  } finally { race.dispose(); }
});

test('Stormline uploads only the changed suffix of its real lane-guide window',()=>{
  const race=createStormlineRaceScene(new Scene());
  try {
    const {geometry}=race.group.getObjectByName('Stormline live lane guides batch');
    const {index}=geometry;
    race.update(38,1,false,'high');
    const initial=index.array.slice();
    const firstCount = 1182 + 4 * 6; // Four approach guide stations share the original batch.
    assert.equal(geometry.drawRange.count,firstCount);
    index.clearUpdateRanges(); // renderer has consumed the initial values
    const before=index.version;
    race.update(40,2,false,'high');
    assert.equal(geometry.drawRange.count,firstCount + 78);
    assert.deepEqual(index.updateRanges,[{start:firstCount,count:78}]);
    assert.deepEqual(index.array.slice(0,firstCount),initial.slice(0,firstCount));
    assert.equal(index.version,before+1);

    index.clearUpdateRanges();
    race.update(1132,12,true,'medium');
    assert.equal(geometry.drawRange.count,2274);
    const tail=index.array.slice(), rev=index.version;
    index.clearUpdateRanges();
    race.update(1134,12,true,'low');
    assert.equal(geometry.drawRange.count,1986);
    assert.equal(index.version,rev,'tail-only removal is a drawRange change, not a GPU upload');
    assert.deepEqual(index.updateRanges,[]);
    assert.deepEqual(index.array,tail,'tail removal rewrites no CPU index');
    race.update(1134,13,false,'high');
    assert.equal(index.version,rev,'quality and animation alone must not change guide bytes');
  } finally {race.dispose();}
});

test('Stormline preserves pending dirty ranges through multiple updates before an actual renderer upload',()=>{
  const race=createStormlineRaceScene(new Scene());
  try {
    const {geometry}=race.group.getObjectByName('Stormline live lane guides batch');
    const {index}=geometry;
    let gpu;
    const uploads=[];
    const gl={
      ELEMENT_ARRAY_BUFFER:0x8893,UNSIGNED_SHORT:0x1403,UNSIGNED_INT:0x1405,
      createBuffer:()=>({}), bindBuffer(){},
      bufferData(type,source){gpu=source.slice();uploads.push({full:true});},
      bufferSubData(type,byteOffset,source,offset,count){
        assert.ok(Number.isInteger(offset)&&Number.isInteger(count));
        gpu.set(source.subarray(offset,offset+count),byteOffset/source.BYTES_PER_ELEMENT);
        uploads.push({start:offset,count});
      },
    };
    const attributes=WebGLAttributes(gl), sync=()=>attributes.update(index,gl.ELEMENT_ARRAY_BUFFER);
    race.update(164,1,false,'high'); sync();
    assert.deepEqual(index.updateRanges,[],'first full GL upload must consume the initial dirty ranges too');
    race.update(166,2,false,'high');
    const pending=index.updateRanges.map(r=>({...r}));
    assert.ok(pending.length===1&&pending[0].start>0);
    race.update(212,3,true,'medium');
    assert.ok(index.updateRanges.some(r=>r.start===pending[0].start&&r.count===pending[0].count),
      'a second update must not lose the earlier pending segment');
    assert.notDeepEqual(gpu.slice(0,geometry.drawRange.count),index.array.slice(0,geometry.drawRange.count));
    sync();
    assert.deepEqual(gpu.slice(0,geometry.drawRange.count),index.array.slice(0,geometry.drawRange.count));
    assert.ok(uploads.length>1&&uploads.slice(1).every(r=>r.start>0),'Three should submit partial subdata only');
    assert.deepEqual(index.updateRanges,[]);
  } finally {race.dispose();}
});
