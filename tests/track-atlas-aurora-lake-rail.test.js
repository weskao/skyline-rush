import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Scene,Vector3} from 'three';
import {classicRoadRoute} from '../src/classic-road-routes.ts';
import {createClassicTrackScenery} from '../src/classic-track-scenery.ts';
import {createAuroraLakeRailGeometry,createAuroraBendRailGeometry,AURORA_BEND_RAIL_RUNS,AURORA_LAKE_RAIL_NAME} from '../src/aurora-lake-rail.ts';

test('Aurora lake rail follows the right curb without placing mesh in the road or beyond the lake',()=>{
  const route=classicRoadRoute('aurora'), {geometry,segments}=createAuroraLakeRailGeometry(route);
  const point=new Vector3(), offset=new Vector3();
  try {
    assert.ok(segments.length>=40&&segments.length<=86);
    assert.ok(geometry.index.count/3<3100);
    assert.equal(geometry.attributes.position.count,geometry.attributes.color.count);
    assert.ok(segments[0].from>=0&&segments.at(-1).to<=1990);
    for(const [part,{from,to,start,end}] of segments.entries()){
      if(part)assert.equal(from,segments[part-1].to);
      assert.ok(to>from&&to-from<=30);
      const frames=Array.from({length:Math.ceil(to-from)+1},(_,i)=>{
        const s=Math.min(to,from+i), [x,z]=route.point(s), [rx,rz]=route.point(s,1);
        return {base:new Vector3(x,route.elevation(s),z),right:new Vector3(rx-x,0,rz-z)};
      });
      for(let i=start;i<end;i++){
        point.fromBufferAttribute(geometry.attributes.position,i);
        const nearest=frames.reduce((a,b)=>a.base.distanceToSquared(point)<b.base.distanceToSquared(point)?a:b);
        offset.copy(point).sub(nearest.base);
        const lateral=offset.dot(nearest.right);
        assert.ok(lateral>12.72&&lateral<14.35,`lake-side only: ${lateral}`);
        assert.ok(offset.y>-.29&&offset.y<1.85);
      }
    }
  }finally{geometry.dispose();}
});

test('lake rail is a single opaque local batch only in finite Medium and High Aurora',()=>{
  const scene=new Scene(),scenery=createClassicTrackScenery(scene),route=classicRoadRoute('aurora');
  const get=()=>scene.getObjectByName(AURORA_LAKE_RAIL_NAME);
  try{
    scenery.update('aurora',route,790,'low',true);
    assert.equal(get(),undefined);
    scenery.update('aurora',route,790,'medium',true);
    const mesh=get();
    assert.ok(mesh?.visible && mesh.material.vertexColors && mesh.material.depthWrite && !mesh.material.transparent);
    assert.deepEqual(mesh.position.toArray(),[-route.point(790)[0],-route.elevation(790),-route.point(790)[1]]);
    scenery.update('aurora',route,1000,'high',true);
    assert.equal(get(),mesh);
    scenery.update('aurora',route,3020,'high',true);
    assert.ok(mesh.geometry.drawRange.start>0,'lake indices are inactive in the outer bends');
    scenery.update('aurora',route,3710,'high',true);
    assert.equal(mesh.visible,false);
    scenery.update('aurora',route,790,'high',false);
    assert.equal(get(),undefined);
  }finally{scenery.dispose();}
});

test('Aurora keeps the same opaque rail batch when the outer S-bend rails replace the distant lakeshore run',()=>{
  const scene=new Scene(),scenery=createClassicTrackScenery(scene),route=classicRoadRoute('aurora');
  const stamp=(distance,quality='high',finite=true)=>scenery.update('aurora',route,distance,quality,finite);
  const get=()=>scene.getObjectByName(AURORA_LAKE_RAIL_NAME);
  try{
    stamp(1120);
    const rail=get(), lake=rail.geometry.drawRange;
    assert.ok(rail.visible);
    const originalCount=Number.isFinite(lake.count)?lake.count:rail.geometry.index.count;
    stamp(2040);
    assert.equal(get(),rail);
    assert.equal(rail.geometry.drawRange.start,0);
    assert.ok(rail.geometry.drawRange.count>originalCount,'approach shows both runs with one opaque draw');
    stamp(2700);
    assert.ok(rail.visible,'outer S-bend guardrails are still visible beyond the lake');
    assert.equal(rail.geometry.drawRange.start,originalCount,'draw only the bend geometry beyond the first window');
    assert.equal(get(),rail);
    stamp(3710);
    assert.equal(rail.visible,false);
    stamp(2530,'low');
    assert.equal(get(),undefined);
    stamp(2530,'high',false);
    assert.equal(get(),undefined);
  }finally{scenery.dispose();}
});

test('every rim seat around the S-bends stays on the outside of the actual curve',()=>{
  const route=classicRoadRoute('aurora'), {geometry,segments}=createAuroraBendRailGeometry(route);
  const positions=geometry.attributes.position, point=new Vector3();
  try{
    assert.equal(geometry.index.count/3,720);
    for(const {from,to,start,end} of segments){
      const run=AURORA_BEND_RAIL_RUNS.find(([a,b])=>a<=from&&to<=b);
      assert.ok(run,'each rail segment stays inside its own run');
      const side=run[2];
      assert.equal(side,-Math.sign(Math.sin(route.heading(to+48)-route.heading(from))));
      const cross=Array.from({length:to-from+1},(_,i)=>{
        const d=from+i,[x,z]=route.point(d),[rx,rz]=route.point(d,1);
        return {base:new Vector3(x,route.elevation(d),z),right:new Vector3(rx-x,0,rz-z)};
      });
      for(let i=start;i<end;i++){
        point.fromBufferAttribute(positions,i);
        const row=cross.reduce((a,b)=>a.base.distanceToSquared(point)<b.base.distanceToSquared(point)?a:b);
        const dx=point.clone().sub(row.base);
        assert.ok(side*dx.dot(row.right)>12.72&&side*dx.dot(row.right)<14.35);
        assert.ok(dx.y>-.30&&dx.y<1.83);
      }
    }
  }finally{geometry.dispose();}
});

test('the shared rail buffer culls the shore behind the forward camera without removing it from rear views',()=>{
  const scene=new Scene(), scenery=createClassicTrackScenery(scene), route=classicRoadRoute('aurora');
  const distance=2100, camera=new PerspectiveCamera(42,16/9,.1,2600);
  const [x,z]=route.point(distance), heading=route.heading(distance);
  const look=(sign)=>{
    camera.position.set(-6*Math.sin(heading),4,6*Math.cos(heading));
    camera.lookAt(sign*100*Math.sin(heading),2,-sign*100*Math.cos(heading));
    camera.updateMatrixWorld(true);
  };
  try{
    scenery.update('aurora',route,1120,'high',true);
    const rail=scene.getObjectByName(AURORA_LAKE_RAIL_NAME), lakeSize=rail.geometry.drawRange.count;
    scenery.update('aurora',route,distance,'high',true);
    scene.updateMatrixWorld(true);
    look(1);
    rail.onBeforeRender(null,scene,camera,rail.geometry,rail.material,null);
    assert.equal(rail.geometry.drawRange.start,lakeSize,'only the 720 bend triangles are submitted to a forward view');
    look(-1);
    rail.onBeforeRender(null,scene,camera,rail.geometry,rail.material,null);
    assert.equal(rail.geometry.drawRange.start,0,'a rear camera can still see the original steel run');
  }finally{scenery.dispose();}
});
