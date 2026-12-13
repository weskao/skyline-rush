import assert from 'node:assert/strict';
import test from 'node:test';
import { Mesh, MeshStandardMaterial, Raycaster, Vector3 } from 'three';
import * as paving from '../src/taipei-daylight-ground.ts';
import { trackFrame } from '../src/track-paths.ts';

test('the last riverside blocks have a left land parcel below existing furnishings, not a second river',()=>{
  assert.equal(typeof paving.createTaipeiReturnLandGeometry,'function');
  const geometry=paving.createTaipeiReturnLandGeometry(), material=new MeshStandardMaterial();
  const surface=new Mesh(geometry,material);
  try {
    assert.ok(geometry.index.count/3<=340,'bounded opaque strip');
    const down=new Vector3(0,-1,0), ray=new Raycaster();
    for(const metres of [9200,9585,9770,9975,10170]){
      const f=trackFrame('taipei',metres,true);
      const {x,y,z}=f.point;
      for(const lane of [-43,-28,-23,-19,0,23]){
        ray.set(new Vector3(x,y+30,z).addScaledVector(new Vector3(...f.right),lane),down);
        const first=ray.intersectObject(surface)[0];
        if(lane<0)assert.ok(first && first.point.y<y+.05 && first.point.y>y-1.25,`seated land at ${metres} m, lane ${lane}`);
        else assert.equal(first,undefined,'road and right promenade remain original');
      }
    }
  } finally { geometry.dispose(); material.dispose(); }
});
