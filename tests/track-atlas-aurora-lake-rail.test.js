import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,Vector3} from 'three';
import {classicRoadRoute} from '../src/classic-road-routes.ts';
import {createClassicTrackScenery} from '../src/classic-track-scenery.ts';
import {createAuroraLakeRailGeometry,AURORA_LAKE_RAIL_NAME} from '../src/aurora-lake-rail.ts';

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
    assert.equal(mesh.visible,false);
    scenery.update('aurora',route,790,'high',false);
    assert.equal(get(),undefined);
  }finally{scenery.dispose();}
});
