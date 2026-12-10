import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, Vector3 } from 'three';
import { createMonsoonRuinsChunk } from '../src/courses/monsoon-ruins-scene.ts';
import { monsoonTerrainHeight, sampleMonsoonRoute } from '../src/courses/monsoon-ruins.ts';

const inspect = (chunk, start, end) => {
  const batches = [];
  chunk.group.traverse(node => { if (node.name === 'monsoon-wind-swaying-fern') batches.push(node); });
  assert.equal(batches.length, 1, 'reuse the existing fern draw');
  const [ferns] = batches;
  assert.equal(ferns.count, 12);
  const { geometry } = ferns;
  assert.equal(geometry.type, 'BufferGeometry', 'broad blade silhouettes, not a cone');
  assert.equal(geometry.index.count / 3, 10, 'no additional triangles over the cone batch');
  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  assert.ok(box.min.y >= 0 && box.max.y > .5 && box.max.y < 1.7);
  assert.ok(box.max.x - box.min.x > 2 && box.max.z - box.min.z > 2);
  const position = new Vector3(), matrix = new Matrix4();
  chunk.update(0, true);
  for (let i=0;i<ferns.count;i++) {
    ferns.getMatrixAt(i, matrix);
    position.setFromMatrixPosition(matrix);
    let match;
    for (let at=start;at<=end;at+=.05) {
      const { point, forward, right } = sampleMonsoonRoute('ground',at);
      const dx=position.x-point[0], dz=position.z-point[2];
      if (Math.abs(dx*forward[0]+dz*forward[2])<.04) {
        match={station:at,lateral:dx*right[0]+dz*right[2]};
        break;
      }
    }
    assert.ok(match, 'fern must project to a route frame in its own chunk');
    const { station, lateral } = match;
    assert.ok(Math.abs(lateral)>19 && Math.abs(lateral)<28);
    assert.ok(Math.abs(position.y-monsoonTerrainHeight(station,lateral))<.09, 'plant roots must touch the local land surface');
  }
  return ferns;
};

test('the rainy ridge uses broad slopeside fern blades rooted to its actual verge within the original draw and triangle budgets',()=>{
  const ground=createMonsoonRuinsChunk({from:12240,to:12480,quality:'high'});
  const low=createMonsoonRuinsChunk({from:12240,to:12480,quality:'low'});
  try {
    const batch=inspect(ground,12240,12480);
    const first=new Matrix4(), later=new Matrix4();
    batch.getMatrixAt(2,first);
    ground.update(2,false);
    batch.getMatrixAt(2,later);
    assert.notDeepEqual(first.elements,later.elements, 'retain subtle ambient motion');
    ground.update(7,true);
    batch.getMatrixAt(2,later);
    assert.deepEqual(first.elements,later.elements, 'reduced motion preserves the grounded static silhouette');
    assert.equal(low.group.getObjectByName('monsoon-wind-swaying-fern'),undefined);
  } finally { ground.dispose();low.dispose(); }
});

test('consecutive ridge chunks share one vertex buffer until the last live batch exits',()=>{
  const one=createMonsoonRuinsChunk({from:12000,to:12240,quality:'high'});
  const two=createMonsoonRuinsChunk({from:12240,to:12480,quality:'medium'});
  const fern=c=>c.group.getObjectByName('monsoon-wind-swaying-fern');
  try {
    assert.strictEqual(fern(one).geometry,fern(two).geometry,'share one authored mesh across streamed chunks');
    let released=0;
    const shared=fern(two).geometry;
    shared.addEventListener('dispose',()=>released++);
    one.dispose();
    assert.equal(released,0,'the adjacent visible chunk is still a user');
    two.update(4,false,'low');
    assert.equal(fern(two).visible,true,'keep existing visibility when switching an already loaded scene to Low');
    two.update(4,false,'medium');
    assert.equal(fern(two).visible,true);
    two.dispose();
    two.dispose();
    assert.equal(released,1);
    const replacement=createMonsoonRuinsChunk({from:12240,to:12480,quality:'medium'});
    try { assert.notStrictEqual(fern(replacement).geometry,shared); } finally { replacement.dispose(); }
  } finally { one.dispose(); two.dispose(); }
});


test('first Monsoon jungle window replaces cone stand-ins with the same grounded 10-triangle ferns',()=>{
  const first=createMonsoonRuinsChunk({from:480,to:720,quality:'high'});
  const late=createMonsoonRuinsChunk({from:12240,to:12480,quality:'high'});
  const between=createMonsoonRuinsChunk({from:3120,to:3360,quality:'high'});
  const low=createMonsoonRuinsChunk({from:480,to:720,quality:'low'});
  try {
    const fern=inspect(first,480,720);
    assert.equal(fern.geometry,late.group.getObjectByName('monsoon-wind-swaying-fern').geometry);
    assert.equal(between.group.getObjectByName('monsoon-wind-swaying-fern').geometry.type,'ConeGeometry');
    assert.equal(low.group.getObjectByName('monsoon-wind-swaying-fern'),undefined);
    const a=new Matrix4(),b=new Matrix4();
    first.update(2,false);fern.getMatrixAt(3,a);
    first.update(3.375,false);fern.getMatrixAt(3,b);
    assert.notDeepEqual(a.elements,b.elements);
    first.update(2,true);fern.getMatrixAt(3,a);
    first.update(3.375,true);fern.getMatrixAt(3,b);
    assert.deepEqual(a.elements,b.elements);
  }finally{[first,late,between,low].forEach(o=>o.dispose());}
});
