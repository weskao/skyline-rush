import test from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, Raycaster, Scene, Vector3 } from 'three';
import { createClassicTrackScenery } from '../src/classic-track-scenery.ts';
import { createAuroraEscarpment } from '../src/aurora-escarpment.ts';
import { classicRoadRoute } from '../src/classic-road-routes.ts';
import { auroraFirCompanions } from '../src/aurora-forest-bands.ts';

const newFirs = [2293, 2356, 2536, 2608, 2635, 2815, 2887];
test('the new S-bend shoulder firs root into visible rock without adding a scene batch', () => {
  const scene = new Scene(), route = classicRoadRoute('aurora');
  const terrain = createAuroraEscarpment(scene), scenery = createClassicTrackScenery(scene);
  try {
    const all = auroraFirCompanions(1980, 3360, 'high');
    assert.deepEqual(all.filter(tree => newFirs.includes(tree.station)).map(tree => tree.station).sort((a,b)=>a-b), newFirs);
    assert.equal(auroraFirCompanions(1980, 3360, 'low').length, 0);
    scenery.update('aurora',route,2100,'high',true);
    const [needles,trunks,snow] = scenery.groups.aurora.children;
    assert.equal(scenery.groups.aurora.children.length,4);
    assert.equal(needles.count,snow.count);
    assert.equal(needles.count,trunks.count);
    for (const [index,spec] of all.entries()) {
      if (!newFirs.includes(spec.station)) continue;
      terrain.update(route,spec.station,'high');
      scene.updateMatrixWorld(true);
      const cliff=scene.getObjectByName('Aurora snow-layered escarpment');
      const [originX,originZ]=route.point(spec.station);
      const matrix=new Matrix4();
      trunks.getMatrixAt(24+index,matrix);
      const {x,y,z}=new Vector3().setFromMatrixPosition(matrix);
      let min=Infinity;
      const local=[new Vector3(.3,0,0),new Vector3(-.3,0,0),new Vector3(0,0,.3),new Vector3(0,0,-.3),new Vector3()];
      for(const delta of local) {
        const ray=new Raycaster(new Vector3(x-originX,55,z-originZ).add(delta),new Vector3(0,-1,0));
        const hit=ray.intersectObject(cliff,false)[0];
        assert.ok(hit, 'all sampled roots have opaque hillside below them');
        min=Math.min(min,hit.point.y);
      }
      const bottom=y-route.elevation(spec.station)-spec.trunkHeight/2;
      assert.ok(min-bottom>.12 && min-bottom<.16, 'embed the bottom about 14 cm into the low side of the shelf');
      assert.ok(Math.abs(spec.lane)-spec.radius>=27, 'branch silhouettes stay outside the driving and guardrail envelope');
    }
  } finally { terrain.dispose(); scenery.dispose(); }
});
