import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3, Matrix4, Scene } from 'three';
import { createWorldTourScene, roadObstacles } from '../src/world-tour-scene.js';
import { cosmicOpenCurbRise } from '../src/cosmic-open-curb.ts';
import { trackFrame,trackPoint } from '../src/track-paths.ts';
import { RACE_TRACKS } from '../src/game.js';

test('the opened orbital deck uses raised, tapered curbs in the existing shared shoulder mesh',()=>{
  const scene=new Scene(),tour=createWorldTourScene(scene),mat=new Matrix4(),p=new Vector3(),size=new Vector3();
  const profile=RACE_TRACKS.cosmic.sections,station=6494,physical=roadObstacles('cosmic');
  const draw=(id,at,quality='high',endless=false)=>tour.update(id,at,quality,profile,0,false,endless);
  const worldShoulder=(id,d,s)=>{
    const origin=Math.floor(d/12)*12,start=origin-160;
    const i=(s-start-6)/12;
    assert.ok(Number.isInteger(i)&&i>=0);
    const mesh=scene.getObjectByName('World Tour sidewalk');
    mesh.getMatrixAt(i*2+1,mat);p.setFromMatrixPosition(mat);size.setFromMatrixScale(mat);
    const frame=trackFrame(id,s,true),base=trackPoint(id,origin,true);
    p.sub(new Vector3(frame.point.x-base.x,frame.point.y-base.y,frame.point.z-base.z));
    const along=p.dot(new Vector3(...frame.up)),side=p.dot(new Vector3(...frame.right));
    return {bottom:along-size.y/2,top:along+size.y/2,inner:side-size.x/2,width:size.x,geometry:mesh.geometry,count:mesh.count};
  };
  try{
    draw('cosmic',station);
    const high=worldShoulder('cosmic',station,station);
    draw('cosmic',station,'medium');
    const medium=worldShoulder('cosmic',station,station);
    draw('cosmic',station,'low');
    const low=worldShoulder('cosmic',station,station);
    assert.deepEqual(high,medium);
    assert.equal(high.geometry,low.geometry);
    assert.equal(high.count,low.count);
    assert.ok(high.top>.7&&Math.abs(low.top-(-.01))<.001);
    assert.ok(Math.abs(high.bottom-low.bottom)<.001&&high.inner>=12.25-.001);
    draw('cosmic',station,'high',true);
    assert.deepEqual(worldShoulder('cosmic',station,station),low);

    for(const site of [1610,4118]){
      draw('cosmic',site,'high');
      const near=worldShoulder('cosmic',site,site);
      assert.ok(near.top>.7, `orbital shoulder at ${site} m needs the raised, illuminated fascia`);
      draw('cosmic',site,'low');
      const unchanged=worldShoulder('cosmic',site,site);
      assert.ok(Math.abs(unchanged.top+.01)<.001);
      assert.equal(near.count,unchanged.count);
      assert.equal(near.geometry,unchanged.geometry);
      assert.ok(Math.abs(near.bottom-unchanged.bottom)<.001&&near.inner>=12.25-.001);
    }
    for(const site of [998,2858,3014,3458,3566,5042,5270,7454]){
      assert.equal(cosmicOpenCurbRise(site),0,`gap at ${site} m must stay clear`);
    }
    for(const [tip,body] of [[1090,1152],[2764,2700],[3634,3696],[4910,4848]]){
      assert.ok(cosmicOpenCurbRise(tip)>0&&cosmicOpenCurbRise(tip)<cosmicOpenCurbRise(body));
    }
    assert.equal(physical,roadObstacles('cosmic'));
    assert.equal(cosmicOpenCurbRise(5520),0);
    assert.equal(cosmicOpenCurbRise(7450),0);
    assert.equal(cosmicOpenCurbRise(8520),0);
    assert.ok(cosmicOpenCurbRise(5540)<cosmicOpenCurbRise(5580));
    assert.ok(cosmicOpenCurbRise(8510)<cosmicOpenCurbRise(8450));
  }finally{tour.dispose();}
});
