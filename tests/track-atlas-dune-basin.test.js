import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createDuneTerrain } from '../src/courses/dune-tempest-terrain.ts';
import { PLAYABLE_COURSE_GRAPH as graph } from '../src/courses/dune-tempest-runtime-adapter.ts';
import { sampleRoute, routeLength } from '../src/course-route-frame.ts';

test('Dune leeward mesas rise outside the finish road using existing continuous terrain tiles',()=>{
  const t=createDuneTerrain();
  try{
    t.group.updateMatrixWorld(true);
    const id='finish-sprint',upper=routeLength(graph,id);
    const ray=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0),0,220);
    const surfaces=t.group.children.map(mesh=>({mesh,box:new THREE.Box3().setFromObject(mesh)}));
    const target=new THREE.Vector3();
    const y=(s,offset)=>{
      const f=sampleRoute(graph,id,s);
      target.fromArray(f.point);
      target.addScaledVector(new THREE.Vector3(...f.right),offset);
      ray.ray.origin.set(target.x,120,target.z);
      const eligible=surfaces.filter(({box})=>target.x>=box.min.x&&target.x<=box.max.x&&target.z>=box.min.z&&target.z<=box.max.z);
      const hit=ray.intersectObjects(eligible.map(o=>o.mesh),false)[0];
      return {height:hit?.point.y,road:f.point[1],mesh:hit?.object};
    };
    let mesa=0,below=0,material;
    for(let s=60;s<upper-30;s+=27){
      for(const lane of [-8,0,8]){
        const center=y(s,lane);
        assert.ok(center.height<=center.road-.15,'mesa terrain must not intersect the wheel corridor');
      }
      for(const side of [-1,1])for(const breadth of [76,89,102,113]){
        const peak=y(s,side*breadth);
        if(peak.height>=peak.road+25){
          mesa++;
          assert.ok(peak.mesh.material.vertexColors);
          material??=peak.mesh.material;
          assert.equal(peak.mesh.material,material,'the new rock rises from the existing ground draw');
        }else if(peak.height<=peak.road+15)below++;
      }
    }
    assert.ok(mesa>30 && below>30,'late terrain needs both mesa silhouettes and open wind breaks');
    // The reference adds cliffs beside the start, but the sand behind the
    // start line must stay neutral and share the original uncolored buffer.
    const unchanged=surfaces.filter(({mesh})=>Math.abs(mesh.position.x)===96&&mesh.position.z===96);
    assert.equal(unchanged.length,2);
    const colors=unchanged[0].mesh.geometry.getAttribute('color');
    assert.ok(colors.array.every(x=>x===1),'the tiles behind the start stay neutral');
    assert.equal(unchanged[1].mesh.geometry.getAttribute('color'),colors,'all uncolored tiles share one palette buffer');
  }finally{t.dispose();}
});

test('cliff shelf tile borders share world heights and palette samples',()=>{
  const t=createDuneTerrain();
  const tiles=new Map(t.group.children.map(mesh=>[`${mesh.position.x},${mesh.position.z}`,mesh]));
  const vertex=(tile,col,row)=>{
    const geometry=tile.geometry,at=row*25+col,color=geometry.getAttribute('color');
    return [geometry.getAttribute('position').getY(at),
      color?.getX(at)??1,color?.getY(at)??1,color?.getZ(at)??1];
  };
  let pairs=0;
  try{
    for(const tile of tiles.values()){
      if(tile.geometry.getAttribute('color').array.every(v=>v===1))continue;
      const {x,z}=tile.position;
      const east=tiles.get(`${x+192},${z}`), south=tiles.get(`${x},${z+192}`);
      for(let i=0;i<25;i++){
        if(east){assert.deepEqual(vertex(tile,24,i),vertex(east,0,i));pairs++;}
        if(south){assert.deepEqual(vertex(tile,i,24),vertex(south,i,0));pairs++;}
      }
    }
    assert.ok(pairs>=150);
  }finally{t.dispose();}
});
