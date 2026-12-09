import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { classicRoadRoute } from '../src/classic-road-routes.ts';
import { createClassicTrackScenery } from '../src/classic-track-scenery.ts';
import { CLASSIC_CURB } from '../src/classic-road-render.ts';

test('Canyon hairpin runoff cuts have a recessed bed and run downhill away from the road in one cached batch',()=>{
  const scene=new THREE.Scene(),kit=createClassicTrackScenery(scene),route=classicRoadRoute('canyon');
  try{
    kit.update('canyon',route,6000,'high');
    const outlet=scene.getObjectByName('Canyon hairpin runoff outlets');
    assert.ok(outlet?.isInstancedMesh&&outlet.visible);
    assert.equal(outlet.count,20);
    assert.equal(outlet.geometry.groups.length,0);
    assert.ok(outlet.material.vertexColors&&!outlet.material.transparent);
    const p=outlet.geometry.getAttribute('position'), c=outlet.geometry.getAttribute('color');
    assert.equal(c.count,p.count);
    assert.ok(outlet.geometry.index.count/3<74);
    const vertices=Array.from({length:p.count},(_,i)=>[p.getX(i),p.getY(i),Math.abs(p.getZ(i))]);
    const atMouth=vertices.filter(v=>v[0]===0);
    assert.ok(Math.max(...atMouth.map(v=>v[1]))-Math.min(...atMouth.map(v=>v[1]))>.35);
    assert.ok(vertices.some(([x,y,z])=>x>5&&y<-1.8&&z<.65),'the open mouth is downhill');
    const v=outlet.instanceMatrix.version;
    kit.update('canyon',route,6020,'medium');
    assert.equal(outlet.instanceMatrix.version,v);
    const matrix=new THREE.Matrix4(),point=new THREE.Vector3();
    for(let i=0;i<outlet.count;i++){
      const s=5226+i*120,[x,z]=route.point(s), [rx,rz]=route.point(s,1);
      outlet.getMatrixAt(i,matrix);
      for(let j=0;j<p.count;j++){
        point.fromBufferAttribute(p,j).applyMatrix4(matrix);
        assert.ok(Math.abs((point.x-x)*(rx-x)+(point.z-z)*(rz-z))>CLASSIC_CURB.lateral+.26);
      }
    }
    kit.update('canyon',route,6020,'low');
    assert.equal(outlet.visible,false,'Low skips the extra decorative draw');
    kit.update('canyon',route,6020,'high');
    assert.ok(outlet.visible);
    assert.equal(outlet.instanceMatrix.version,v,'tier swaps do not upload the same placements');
    kit.update('canyon',route,3740,'high');
    assert.equal(outlet.visible,false,'nothing in the flight gap');
    kit.update('aurora',classicRoadRoute('aurora'),6000,'high');
    assert.equal(outlet.visible,false,'not drawn on other courses');
  }finally{kit.dispose();}
  assert.equal(scene.getObjectByName('Canyon hairpin runoff outlets'),undefined);
});
