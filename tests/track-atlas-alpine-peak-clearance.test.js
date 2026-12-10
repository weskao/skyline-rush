import assert from 'node:assert/strict';
import test from 'node:test';
import {Scene,Vector3} from 'three';
import {trackFrame} from '../src/track-paths.ts';
import {createWorldTourScene} from '../src/world-tour-scene.js';
import {RACE_TRACKS} from '../src/game.js';

test('Alpine hero mountain never reaches the entire snow-chute road corridor',()=>{
  const scene=new Scene(), tour=createWorldTourScene(scene), origin=6060;
  try {
    tour.update('alpine',origin,'high',RACE_TRACKS.alpine.sections);
    scene.updateMatrixWorld(true);
    const hero=tour.landmarks().find(object=>object.userData.landmarkKind==='mountain');
    assert.ok(hero?.visible,'the original peak remains a landmark');
    const home=trackFrame('alpine',origin,true).point, rows=[];
    for(let s=5860;s<=6270;s+=4){
      const f=trackFrame('alpine',s,true);
      const length=Math.hypot(f.right[0],f.right[2]);
      rows.push([f.point.x-home.x,f.point.z-home.z,f.right[0]/length,f.right[2]/length]);
    }
    const p=new Vector3();
    let nearest=Infinity;
    hero.traverse(mesh=>{
      if(!mesh.isMesh)return;
      const position=mesh.geometry.getAttribute('position');
      for(let i=0;i<position.count;i++){
        p.fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld);
        // Every face must lie across the same sampled left-side plane.
        for(const [x,z,rx,rz] of rows)nearest=Math.min(nearest,-((p.x-x)*rx+(p.z-z)*rz));
      }
    });
    assert.ok(nearest>45,`peak skirt intrudes into the road-side vista: ${nearest.toFixed(1)}m`);
  }finally{tour.dispose();}
});
