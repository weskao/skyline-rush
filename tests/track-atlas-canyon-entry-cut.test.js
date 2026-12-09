import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { classicRoadRoute } from '../src/classic-road-routes.ts';
import { createClassicTrackScenery } from '../src/classic-track-scenery.ts';

test('Canyon entry strata seat below the ledge and stay fixed between graphics tiers',()=>{
  const scene=new THREE.Scene(),kit=createClassicTrackScenery(scene),route=classicRoadRoute('canyon');
  const high=new THREE.Matrix4(), low=new THREE.Matrix4(), at=new THREE.Vector3(), scale=new THREE.Vector3();
  const point=new THREE.Vector3(),quat=new THREE.Quaternion();
  const [body,trim,face]=kit.groups.canyon.children;
  try{
    let nearInland=0,farOutboard=0;
    for(let s=120;s<3400;s+=60){
      kit.update('canyon',route,s,'high');
      body.getMatrixAt(2,high);
      kit.update('canyon',route,s,'low');
      body.getMatrixAt(2,low);
      assert.deepEqual(low.elements,high.elements,'positions are keyed to the bay, not to the active slot');
      high.decompose(at,quat,scale);
      const [x,z]=route.point(s),[rightX,rightZ]=route.point(s,1);
      const side=(at.x-x)*(rightX-x)+(at.z-z)*(rightZ-z);
      const base=at.y-scale.y/2-route.elevation(s);
      assert.ok(base<-5&&base>-10,'talus is attached below the roadside surface');
      if(side<0&&Math.abs(side)<50)nearInland++;
      if(side>50&&scale.y<14)farOutboard++;
      for(const layer of [body,trim,face]){
        assert.ok(layer.isInstancedMesh&&!layer.material.transparent);
        layer.getMatrixAt(2,high);
        const p=layer.geometry.getAttribute('position');
        for(let i=0;i<p.count;i++){
          point.fromBufferAttribute(p,i).applyMatrix4(high);
          assert.ok(Math.abs((point.x-x)*(rightX-x)+(point.z-z)*(rightZ-z))>18,'all chips are outside the shoulder');
        }
      }
    }
    assert.ok(nearInland>=32&&farOutboard>=8,'inland cuts and short outboard ledges alternate');
  }finally{kit.dispose();}
});
