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
    assert.ok(g.drawRange.count<5250 && g.attributes.color.count>400);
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
    assert.equal(g.drawRange.count,4476);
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

test('Aurora separates cold weathered concrete, snow and restrained warm fittings without a new surface',()=>{
  const geometry=createAuroraGalleryGeometry(classicRoadRoute('aurora'));
  try{
    assert.equal(geometry.attributes.position.count,2672);
    assert.equal(geometry.index.count,4476);
    const colors=geometry.attributes.color;
    const rgb=i=>[colors.getX(i),colors.getY(i),colors.getZ(i)];
    // Open fascia and the following strip share their end vertices without a visible color join.
    assert.notDeepEqual(rgb(0),rgb(1));
    assert.deepEqual(rgb(1),rgb(36));
    assert.deepEqual(rgb(2),rgb(39));
    assert.ok(colors.getZ(0)>colors.getX(0), 'concrete stays cool under the aurora');
    assert.ok(colors.getZ(16)>colors.getZ(0)*2.5, 'snow cap separates from fascia');
    assert.ok(colors.getZ(4)>colors.getZ(7)*1.15, 'rear of the overhang falls into shadow');
    assert.ok(colors.getZ(144)>colors.getZ(150)*1.2, 'salt and packed snow brighten the column base');
    const [red,green,blue]=rgb(156);
    assert.ok(red>.82 && green<.66 && green>blue*2, 'warm lamp stays above the emissive red threshold without bleaching to white');
  }finally{geometry.dispose();}
});

test('Amber fixtures tint the concrete below the roof without coloring snow or adding geometry',()=>{
  const g=createAuroraGalleryGeometry(classicRoadRoute('aurora'));
  try{
    const colors=g.getAttribute('color'), warmth=i=>colors.getX(i)-colors.getZ(i);
    const rgb=i=>[colors.getX(i),colors.getY(i),colors.getZ(i)];
    assert.equal(g.getAttribute('position').count,2672);
    assert.equal(g.index.count,4476);
    // First bay has four 6 m spans. A shared line at its center stays seamless.
    assert.deepEqual(rgb(42),rgb(79));
    assert.deepEqual(rgb(49),rgb(84));
    assert.ok(warmth(42)>warmth(7)+.035,'rear soffit gets a pool of warm light under each lamp');
    assert.ok(warmth(49)>warmth(12)+.025,'tint extends to the top of the rear wall');
    assert.ok(warmth(49)>warmth(50)+.025,'warm tint falls off down the height of the wall');
    assert.ok(colors.getZ(52)>colors.getX(52),'snow above the fixture remains blue-white');
  }finally{g.dispose();}
});
