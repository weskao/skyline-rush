import test from 'node:test';
import assert from 'node:assert/strict';
import {Raycaster,Scene,Vector3} from 'three';
import {classicRoadRoute} from '../src/classic-road-routes.ts';
import {createAuroraEscarpment} from '../src/aurora-escarpment.ts';
import {AURORA_GALLERY_NAME,createAuroraGalleryGeometry} from '../src/aurora-gallery.ts';

test('Aurora side avalanche gallery follows the grade without putting columns or an overhang in a driving lane',()=>{
  const scene=new Scene(), route=classicRoadRoute('aurora'), scenery=createAuroraEscarpment(scene);
  try{
    scenery.update(route,1500,'low');
    assert.equal(scene.getObjectByName(AURORA_GALLERY_NAME),undefined);
    scenery.update(route,4200,'high');
    const gallery=scene.getObjectByName(AURORA_GALLERY_NAME);
    assert.ok(gallery?.visible&&gallery.isMesh);
    assert.ok(!gallery.material.transparent && gallery.material.depthWrite);
    const g=gallery.geometry,m=gallery.material;
    assert.ok(g.index.count<4500 && g.attributes.color.count>400);
    gallery.updateMatrixWorld(true);
    const origin=route.point(4200),base=route.elevation(4200);
    const ray=new Raycaster(new Vector3(),new Vector3(0,1,0),0,21);
    for(let s=4056;s<=4440;s+=6){
      for(const lane of [-11.6,0,11.6]){
        const [x,z]=route.point(s,lane);
        ray.ray.origin.set(x-origin[0],route.elevation(s)-base+.02,z-origin[1]);
        assert.equal(ray.intersectObject(gallery).length,0,`lane ${lane} at ${s}`);
      }
    }
    const version=g.attributes.position.version;
    scenery.update(route,4240,'low');
    assert.equal(gallery.geometry,g);
    assert.equal(gallery.material,m);
    assert.equal(g.attributes.position.version,version);
    scenery.update(route,6100,'medium');
    assert.equal(gallery.visible,false);
    scenery.hide();
    assert.equal(gallery.visible,false);
  }finally{scenery.dispose();}
});


test('Aurora gallery snowbank joins both portals and tapers into terrain outside the lane',()=>{
  const route=classicRoadRoute('aurora'),geometry=createAuroraGalleryGeometry(route);
  const attributes=geometry.getAttribute('position');
  const find=(s,lane,drop)=>{
    const [x,z]=route.point(s,lane);const y=route.elevation(s)+drop;
    return Array.from({length:attributes.count},(_,i)=>i)
      .some(i=>Math.hypot(x-attributes.getX(i),y-attributes.getY(i),z-attributes.getZ(i))<.004);
  };
  try{
    for(const [portal,far] of [[4060,3994],[4440,4506]]){
      assert.ok(find(portal,36.25,15.7)&&find(portal,43.8,21.6)&&find(portal,51.9,24.3),'existing roof joins snow bank');
      assert.ok(find(far,32,-.45)&&find(far,52.8,1.2),'the open snow bank reaches the graded terrain');
      assert.ok(find(far,32,-1.15)&&find(far,65,-1.15),'both snow-bank faces bury into the terrain');
    }
    assert.ok(geometry.index.count<4500);
  }finally{geometry.dispose();}
});
