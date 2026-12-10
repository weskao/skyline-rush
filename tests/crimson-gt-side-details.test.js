import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { DoubleSide, Mesh, MeshStandardMaterial, Raycaster, Vector3 } from 'three';
import { parseGlb } from '../scripts/assets/check-glb.mjs';
import { createCrimsonGtSideDetails } from '../src/crimson-gt-side-details.ts';

for(const suffix of ['', '-low'])test(`Crimson GT ${suffix||'standard'} projects its shoulder, door and sill in one draw onto the original GLB shell`, async()=>{
  const {scene}=await parseGlb(readFileSync(new URL(`../public/models/cars/crimson-gt/crimson-gt${suffix}.glb`,import.meta.url)));
  const body=scene.getObjectByName('body'), original=body.geometry;
  const group=createCrimsonGtSideDetails(body);
  assert.equal(body.geometry,original);
  assert.equal(body.parent,scene);
  assert.equal(group.children.length,1);
  const detail=group.children[0];
  assert.equal(detail.material.vertexColors,true);
  assert.equal(createCrimsonGtSideDetails(body).children[0].geometry,detail.geometry);
  const g=detail.geometry, point=g.getAttribute('position'), color=g.getAttribute('color');
  assert.ok(g.index.count/3 <= 450 && g.index.count/3 >= 72);
  const palette=new Set(), hitSides=new Set(), pos=new Vector3();
  let minY=Infinity,maxY=-Infinity,cove=0;
  const probe=new Mesh(original,new MeshStandardMaterial({side:DoubleSide}));
  probe.matrixWorld.copy(body.matrix);
  const ray=new Raycaster(),origin=new Vector3(),direction=new Vector3();
  for(let i=0;i<point.count;i++){
    pos.fromBufferAttribute(point,i);
    const side=Math.sign(pos.x);hitSides.add(side);
    ray.set(origin.set(3*side,pos.y,pos.z),direction.set(-side,0,0));
    const hit=ray.intersectObject(probe)[0];
    assert.ok(hit);
    assert.ok(Math.abs(hit.point.x-pos.x)<.002,'detail follows a dequantized surface');
    minY=Math.min(minY,pos.y);maxY=Math.max(maxY,pos.y);
    if(pos.y<.44&&Math.abs(pos.x)<1.04)cove++;
    palette.add([color.getX(i),color.getY(i),color.getZ(i)].join(','));
  }
  assert.deepEqual([...hitSides].sort(),[-1,1]);
  assert.ok(minY<.35&&maxY>.72,'GT has a low cove and a higher shoulder seam');
  assert.ok(cove>=8,'the lower relief bends into the actual GT cove');
  assert.ok(palette.size>=5,'three optical finishes are not flat black stripes');
  probe.material.dispose();
});
