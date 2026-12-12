import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, Raycaster, Mesh, Scene, Vector3 } from 'three';
import { classicRoadRoute } from '../src/classic-road-routes.ts';
import { createClassicTrackScenery } from '../src/classic-track-scenery.ts';

test('finite detailed Canyon alcove cliffs vary slab attitude without moving Low, Endless or outboard rocks',()=>{
  const road=classicRoadRoute('canyon'), scene=new Scene(), kit=createClassicTrackScenery(scene);
  const rings=kit.groups.canyon.children.slice(0,3);
  const [ring]=rings,probe=new Matrix4();
  const update=(station,q,finite)=>{kit.update('canyon',road,station,q,finite);ring.getMatrixAt(2,probe);return probe.clone();};
  try {
    const adjusted=[];
    for(const s of [600,660,720,780,960,1080,1800,1920,2280,2580]){
      if(Math.floor(s/60)%5===0)continue;
      const high=update(s,'high',true), legacy=update(s,'high',false), low=update(s,'low',true);
      assert.deepEqual(legacy.elements,low.elements,'Low and Endless keep the original stationary rock');
      assert.notDeepEqual(high.elements,legacy.elements,'near cliff yaw should break the straight slab silhouette');
      assert.notEqual(high.elements[6],0,'detailed slab should pitch along the cut');
      assert.deepEqual(update(s,'medium',true).elements,high.elements,'same detail layout across Mid and High');
      adjusted.push({s,transforms:rings.map(mesh=>{mesh.getMatrixAt(2,probe);return probe.clone();})});
    }
    for(const s of [240,480,900,1440,2100,2700,3840,8400]){
      const high=update(s,'high',true);
      assert.deepEqual(update(s,'high',false).elements,high.elements,'outside the selected inside cuts the rock stays fixed');
    }
    const rocks=rings.map(ring=>new Mesh(ring.geometry,ring.material));
    const ray=new Raycaster(),down=new Vector3(0,-1,0);
    for(const {s,transforms} of adjusted){
      rocks.forEach((rock,i)=>rock.matrixWorld.copy(transforms[i]));
      for(let m=s-45;m<=s+45;m+=2)for(let lane=-13;lane<=13;lane+=2){
        const [x,z]=road.point(m,lane);
        ray.set(new Vector3(x,road.elevation(m)+60,z),down);ray.far=65;
        assert.equal(ray.intersectObjects(rocks,false).length,0,'cliff rock must not enter the driving surface');
      }
    }
  } finally {kit.dispose();}
});
