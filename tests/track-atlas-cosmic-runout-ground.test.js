import { strict as assert } from 'node:assert';
import test from 'node:test';
import { BoxGeometry, Raycaster, Scene, Vector3 } from 'three';
import { createWorldTourScene } from '../src/world-tour-scene.js';
import { createClassicBackdrop } from '../src/classic-backdrop.ts';
import { trackRunoutFrame } from '../src/track-paths.ts';

test('the finite Cosmic approach lowers the horizon ground below the continuing deck without moving the road',()=>{
  const scene=new Scene(), box=new BoxGeometry();
  const {sea,updateSky,disposeInactiveMountainGeometry}=createClassicBackdrop(scene,box,()=>{});
  try {
    assert.equal(sea.position.y,-6);
    const unchanged=sea.geometry, shader=sea.material;
    for(const quality of ['low','medium','high']){
      updateSky('cosmic','track',false,quality,0,9740);
      assert.equal(sea.position.y,-6,'hold the normal horizon through the mainline');
      updateSky('cosmic','track',false,quality,0,9880);
      assert.ok(sea.position.y < -6 && sea.position.y > -36,'lower it continuously during the final approach');
      for(const shot of [10000,10295,10420]){
        updateSky('cosmic','track',false,quality,0,shot);
        const finish=trackRunoutFrame('cosmic',10000);
        for(let d=50;d<=1500;d+=25){
          const f=trackRunoutFrame('cosmic',10000+d);
          assert.ok(f.point.y-finish.point.y>=sea.position.y+5,`deck ${d} m after timing must be above the opaque horizon ground`);
        }
      }
      updateSky('cosmic','track',true,quality,0,10320);
      assert.equal(sea.position.y,-6,'Endless is unchanged');
      updateSky('taipei','track',false,quality,0,10000);
      assert.equal(sea.position.y,-6,'other routes restore the same mesh origin');
    }
    assert.equal(sea.geometry,unchanged);
    assert.equal(sea.material,shader);
  } finally {
    disposeInactiveMountainGeometry();
    scene.traverse(o=>{
      if(o.geometry && o.geometry!==box)o.geometry.dispose();
      for(const m of Array.isArray(o.material)?o.material:[o.material])m?.dispose();
    });
    box.dispose();
  }
});

test('the real streaming road is the top surface on three lanes of the Cosmic runout',()=>{
  const scene=new Scene(), box=new BoxGeometry();
  const backdrop=createClassicBackdrop(scene,box,()=>{});
  const tour=createWorldTourScene(scene);
  try {
    const origin=trackRunoutFrame('cosmic',10000).point;
    tour.update('cosmic',10000,'high');
    backdrop.updateSky('cosmic','track',false,'high',0,10000,origin);
    scene.updateMatrixWorld(true);
    const road=scene.getObjectByName('World Tour authored scenery').children[0];
    const down=new Vector3(0,-1,0), ray=new Raycaster();
    for(const metres of [10050,10250,10295,10400,10730,11400]){
      const frame=trackRunoutFrame('cosmic',metres);
      for(const lane of [-8,0,8]){
        const centre=new Vector3(frame.point.x-origin.x,frame.point.y-origin.y,frame.point.z-origin.z);
        centre.addScaledVector(new Vector3(...frame.right),lane);
        ray.set(centre.clone().addScaledVector(down,-30),down);
        const first=ray.intersectObjects([road,backdrop.sea],false)[0];
        assert.equal(first?.object===road,true,`real visible deck should be first at ${metres} m, lane ${lane}`);
        assert.ok(Math.abs(first.point.y-centre.y)<.08);
      }
    }
  } finally {
    tour.dispose();
    backdrop.disposeInactiveMountainGeometry();
    scene.traverse(o=>{
      if(o.geometry && o.geometry!==box)o.geometry.dispose();
      for(const m of Array.isArray(o.material)?o.material:[o.material])m?.dispose();
    });
    box.dispose();
  }
});
