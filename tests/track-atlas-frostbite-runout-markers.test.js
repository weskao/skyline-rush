import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, Scene, Vector3 } from 'three';
import { createFrostbiteRaceScene, ROAD_HALF } from '../src/frostbite-race-scene.ts';
import { FROSTBITE_TRACK } from '../src/courses/frostbite-race.ts';
import { trackRunoutFrame } from '../src/track-paths.ts';

test('Frostbite finish runoff uses the same cyan reflector batch along the ruled road edge',()=>{
  const race=createFrostbiteRaceScene(new Scene()), length=FROSTBITE_TRACK.length;
  try{
    const batches=[];
    race.group.traverse(obj=>{if(obj.name==='edge-reflectors')batches.push(obj);});
    assert.equal(batches.length,1);
    const [mesh]=batches;
    assert.ok(mesh.isInstancedMesh&&!mesh.material.transparent);
    const end=trackRunoutFrame('frostbite-canyon',length);
    const origin=new Vector3(end.point.x,end.point.y,end.point.z);
    const forward=new Vector3(...end.forward), m=new Matrix4(), pos=new Vector3();
    const runout=[];
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,m);
      pos.setFromMatrixPosition(m);
      if(pos.clone().sub(origin).dot(forward)>5)runout.push(pos.clone());
    }
    const expected=[];
    for(let offset=24;offset<=216;offset+=24){
      const f=trackRunoutFrame('frostbite-canyon',length+offset);
      for(const side of [-1,1]) expected.push(new Vector3(f.point.x,f.point.y,f.point.z)
        .addScaledVector(new Vector3(...f.right),side*(ROAD_HALF+1.2))
        .addScaledVector(new Vector3(...f.up),.45));
    }
    // Don't count other nearby bends in front of the finish's infinite plane.
    const aligned=runout.filter(p=>Math.abs(p.clone().sub(origin).dot(new Vector3(...end.right)))<ROAD_HALF+2);
    assert.equal(aligned.length,18,'nine pairs continue through the reviewed 220 m buffer');
    assert.ok(expected.every(p=>aligned.some(v=>v.distanceTo(p)<.004)));
  }finally{race.dispose();}
});
