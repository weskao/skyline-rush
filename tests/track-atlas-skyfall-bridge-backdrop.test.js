import assert from 'node:assert/strict';
import test from 'node:test';
import { Group, Matrix4, Raycaster, Vector3 } from 'three';
import { addSkyfallCascades } from '../src/courses/skyfall-cascades.ts';
import { sampleSkyfallRoad } from '../src/courses/skyfall-archipelago.ts';

test('the two Skyfall bridge spans have one broad background waterfall sharing the existing material',()=>{
  const high=new Group(),low=new Group();
  const water=addSkyfallCascades(high), oldWater=addSkyfallCascades(low,false);
  try{
    const backdrop=high.children.find(mesh=>mesh.userData.skyfallCascade==='bridge-backdrop');
    assert.ok(backdrop,'there must be one visually anchored background waterfall across the bridge sector');
    assert.equal(backdrop.material,water);
    assert.equal(low.children.some(mesh=>mesh.userData.skyfallCascade==='bridge-backdrop'),false);
    assert.equal(low.children.filter(mesh=>mesh.material===oldWater).length,3,'existing Low routine stays unchanged');
    const bank=high.getObjectByName('Skyfall waterfall rock lips');
    assert.equal(high.children.filter(mesh=>mesh.material===water).length,5);
    assert.equal(bank.count,5,'backdrop lip remains in the shared opaque bank batch');
    const f=sampleSkyfallRoad('midway-one',1300);
    const outward=new Vector3(f.right[0],0,f.right[2]).normalize();
    const point=backdrop.position.clone().sub(new Vector3(f.point.x,f.point.y,f.point.z));
    assert.ok(point.dot(outward)<-225&&point.y>130);
    backdrop.geometry.computeBoundingBox();
    assert.ok(backdrop.geometry.boundingBox.min.y<-260);
    assert.equal(backdrop.geometry.attributes.uv.count,42);
    assert.equal(backdrop.geometry.index.count,108);
    const lip=new Matrix4();bank.getMatrixAt(bank.count-1,lip);
    assert.ok(new Vector3().setFromMatrixPosition(lip).distanceTo(backdrop.position)<95);
    high.updateMatrixWorld(true);
    const face=new Vector3(0,0,1).transformDirection(backdrop.matrixWorld);
    const eye=backdrop.position.clone().addScaledVector(face,-85);
    eye.y-=2; // Just below the first descending water row, in front of its face.
    const view=new Raycaster(eye,face,0,82.6);
    assert.equal(view.intersectObject(bank).some(x=>x.instanceId===bank.count-1),false,
      'rock may support the mouth from above but must not cover the visible curtain from the approach');
  }finally{
    for(const obj of [...high.children,...low.children])obj.geometry.dispose();
    high.getObjectByName('Skyfall waterfall rock lips').material.dispose();
    low.getObjectByName('Skyfall waterfall rock lips').material.dispose();
    water.dispose();oldWater.dispose();
  }
});
