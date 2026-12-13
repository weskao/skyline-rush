import assert from 'node:assert/strict';
import test from 'node:test';
import { Group, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { createTaipeiDaylightGeometry } from '../src/taipei-daylight-ground.ts';
import { trackFrame } from '../src/track-paths.ts';
import { createTaipeiRaceRoadside } from '../src/taipei-race-roadside.ts';

test('daylight Taipei street blocks have one opaque, disposable ground mesh off the road in finite Medium/High only',()=>{
  const root=new Group(), scene=createTaipeiRaceRoadside(root);
  const get=()=>root.getObjectByName('Taipei daylight block ground');
  try {
    scene.update('taipei',3650,'high',0,true,false);
    assert.equal(get(),undefined,'do not render unseen blocks from deep inside the preceding underpass');
    scene.update('taipei',4100,'low',0,true,false);
    assert.equal(get(),undefined);
    scene.update('taipei',4100,'high',0,true,true);
    assert.equal(get(),undefined);
    scene.update('taipei',4100,'high',0,true,false);
    const mesh=get();
    assert.ok(mesh?.isMesh&&mesh.visible,'ground street props in the daylight sector');
    assert.ok(mesh.material.depthWrite&&!mesh.material.transparent&&!mesh.material.map);
    assert.ok(mesh.geometry.index.count<=4000);
    assert.ok(mesh.geometry.getAttribute('color'));
    scene.update('taipei',4110,'medium',1,false,false);
    assert.equal(get(),mesh,'keep the same geometry when moving or changing detail');
    assert.ok(mesh.visible);
    scene.update('taipei',4100,'low',2,true,false);
    assert.ok(!get()?.visible);
    scene.update('taipei',4100,'high',3,true,false);
    assert.ok(get()?.visible);
    scene.update('taipei',4100,'high',4,true,true);
    assert.equal(get(),undefined);
    scene.update('taipei',4100,'high',5,true,false);
    scene.update('cosmic',4100,'high',6,true,false);
    assert.equal(get(),undefined);
  }finally{scene.dispose();}
});

test('the ground band has upward faces and stays clear of every Taipei driving lane',()=>{
  const geometry=createTaipeiDaylightGeometry(),material=new MeshBasicMaterial(),mesh=new Mesh(geometry,material);
  const normal=geometry.attributes.normal;
  const ray=new Raycaster(undefined,new Vector3(0,-1,0),0,1.6);
  try{
    for(let i=0;i<normal.count;i++)assert.ok(normal.getY(i)>.85,'both banks face the driving camera');
    for(let s=0;s<=10220;s+=10){
      const frame=trackFrame('taipei',s,true),right=new Vector3(...frame.right);
      for(const x of [-12,-6,0,6,12]){
        ray.ray.origin.set(frame.point.x,frame.point.y+.72,frame.point.z).addScaledVector(right,x);
        assert.equal(ray.intersectObject(mesh).length,0,`lane ${x} at ${s} m remains clear`);
      }
    }
  }finally{geometry.dispose();material.dispose();}
});
