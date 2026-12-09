import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { monsoonTerrainMesh } from '../src/courses/monsoon-terrain-mesh.ts';
import { monsoonTerrainHeight, sampleMonsoonRoute } from '../src/courses/monsoon-ruins.ts';

test('Monsoon basalt shelves sit in the original terrain batch beyond the right side of the aerial approach',()=>{
  const palette={mud:'#484137',jungle:'#315538'}, paint=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide});
  const chunks=[];
  try{
    for(const [from,to] of [[6720,6960],[6960,7200],[7200,7440],[7440,7680]]){
      const left=monsoonTerrainMesh(from,to,-1,paint,palette,false);
      const right=monsoonTerrainMesh(from,to,1,paint,palette,false);
      chunks.push(left,right);
      assert.equal(left.material,right.material);
      assert.equal(left.geometry.userData.skybridgeOutcrops,undefined);
      const group=right.geometry.userData.skybridgeOutcrops;
      if(from===6720||from===7440){assert.equal(group,undefined);continue;}
      assert.ok(group,'the rock shelves must use the already drawn right terrain');
      const xyz=right.geometry.attributes.position,color=right.geometry.attributes.color;
      assert.equal(color.count,xyz.count);
      assert.equal(group.stations.length,from===6960?3:2);
      for(const [station,lateral] of group.stations){
        const f=sampleMonsoonRoute('ground',station);
        const p=new THREE.Vector3(...f.point).addScaledVector(new THREE.Vector3(...f.right),lateral);
        const ray=new THREE.Raycaster(new THREE.Vector3(p.x,f.point[1]+9,p.z),new THREE.Vector3(0,-1,0),0,16);
        const hits=ray.intersectObject(right);
        const terrain=monsoonTerrainHeight(station,lateral);
        assert.ok(hits[0]?.point.y>terrain+1.2,'low shelf protrudes above the slope');
        assert.ok(hits[0]?.point.y<f.point[1]+5,'low shelf stays beneath the airborne view');
        assert.ok(hits.some(hit=>Math.abs(hit.point.y-terrain)<.3),'shelf is bedded in the existing slope');
      }
      assert.ok(group.lastIndex-group.firstIndex<=3*3*42,'cap the added terrain triangles per tile');
      for(let s=from;s<to;s+=6)for(const lane of [-13,-7.5,0,7.5,13]){
        const f=sampleMonsoonRoute('ground',s);
        const p=new THREE.Vector3(...f.point).addScaledVector(new THREE.Vector3(...f.right),lane);
        const ray=new THREE.Raycaster(new THREE.Vector3(p.x,p.y+10,p.z),new THREE.Vector3(0,-1,0),0,12);
        assert.equal(ray.intersectObject(right).length,0);
      }
    }
  }finally{chunks.forEach(mesh=>mesh.geometry.dispose());paint.dispose();}
});
