import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Group } from 'three';
import { createSceneryKit, SCENERY_CHUNK_METRES, isSolidProp, sceneryPlan } from '../src/world-tour-scenery.js';
import { detailPlan, roadObstacles } from '../src/world-tour-scene.js';
import { batchStaticChunk } from '../src/world-tour-batching.ts';

test('Taipei boulevard substitutes planted sidewalk slots without increasing props or collisions', () => {
  const palms=[];
  for(let chunk=0;chunk<16;chunk++){
    const base=sceneryPlan('taipei',chunk);
    assert.ok(base.length<=8);
    const low=detailPlan('taipei',chunk,'low',true);
    for(const palm of base.filter(p=>p.kind==='boulevard-palm')){
      assert.ok(palm.distance>=116 && palm.distance<1700);
      assert.equal(palm.side,1,'the vista to left-hand landmarks stays open');
      assert.equal(isSolidProp(palm),false);
      assert.ok(low.some(p=>p.kind===palm.kind&&p.distance===palm.distance));
      palms.push(palm);
    }
  }
  assert.ok(palms.length>=10);
  assert.ok(palms.every((p,i)=>i===0||p.distance-palms[i-1].distance>=SCENERY_CHUNK_METRES*.65));
  assert.equal(roadObstacles('taipei').length,41);
});

test('the entire painted palm shares a single mesh that pools across sidewalk instances', () => {
  const kit=createSceneryKit();
  try {
    const palms=Array.from({length:3},()=>kit.build('taipei','boulevard-palm'));
    const [tree]=palms[0].children;
    assert.equal(palms[0].children.length,1);
    assert.ok(tree.material.vertexColors && !tree.material.transparent);
    assert.ok(palms.every(p=>p.children[0].geometry===tree.geometry));
    const bounds=new Box3().setFromObject(tree);
    assert.ok(bounds.max.y-bounds.min.y>13.5);
    const holder=new Group();
    holder.add(...palms);
    batchStaticChunk(holder);
    const instance=holder.children.find(o=>o.isInstancedMesh&&o.geometry===tree.geometry);
    assert.ok(instance && instance.count===3);
  } finally { kit.dispose(); }
});
