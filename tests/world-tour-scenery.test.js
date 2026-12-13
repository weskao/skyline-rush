import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { SCENERY_KINDS,ROAD_CHARACTER,sceneryPlan,createSceneryKit } from '../src/world-tour-scenery.js';

const ids=['taipei','tokyo','alpine','coastal','cosmic'];
test('each world-tour destination has a distinct material, road and asset catalog',()=>{
  assert.equal(new Set(ids.map(id=>ROAD_CHARACTER[id].markings)).size,5);
  for(const id of ids)assert.ok(SCENERY_KINDS[id].length>=6);
  assert.equal(new Set(ids.map(id=>SCENERY_KINDS[id].join(','))).size,5);
});
test('stable distance-anchored scenery does not restart or jump every 12 metre road sector',()=>{
  for(const id of ids)for(let chunk=0;chunk<12;chunk++){
    const first=sceneryPlan(id,chunk),second=sceneryPlan(id,chunk);
    assert.deepEqual(first,second);
    assert.ok(first.length>=6);
    for(const item of first){
      assert.ok(item.distance>=chunk*120&&item.distance<(chunk+1)*120);
      assert.ok(SCENERY_KINDS[id].includes(item.kind));
    }
  }
});
test('six different specific props per world have actual multipart authored forms',()=>{
  const kit=createSceneryKit();
  for(const id of ids)for(const kind of SCENERY_KINDS[id]){
    const group=kit.build(id,kind,1.1);
    assert.equal(group.name,kind);
    const minimumBakedVertices = {'boulevard-palm':200,'market-stall':500,'heritage-arcade':1500}[kind];
    if(minimumBakedVertices){ // multiple authored parts baked into a single shared draw
      assert.equal(group.children.length,1);
      const mesh=group.children[0], {position,color}=mesh.geometry.attributes;
      assert.ok(mesh.material.vertexColors && position.count>minimumBakedVertices);
      assert.equal(color.count,position.count);
      if(kind==='market-stall'){
        const swatches=new Set(Array.from({length:color.count},(_,i)=>[color.getX(i),color.getY(i),color.getZ(i)].join(',')));
        assert.ok(swatches.size>=8,'retain the authored beam, awning, and lantern colors');
      }
      if(kind==='heritage-arcade'){
        const swatches=new Set(Array.from({length:color.count},(_,i)=>[color.getX(i),color.getY(i),color.getZ(i)].join(',')));
        assert.ok(swatches.size>=7,'retain separate stone, cornice, recess, and warm fixture colors');
      }
    }else assert.ok(group.children.length>=3,id+':'+kind+' must not be a lone block');
    kit.place(group,id,1234,56,0);
    assert.ok(group.position.toArray().every(Number.isFinite));
    for(const mesh of group.children)assert.ok(mesh.isMesh&&mesh.material&&mesh.geometry);
  }
  kit.dispose();
});

test('Alpine rock cuts and small track signals use bounded geometry without losing authored parts', () => {
  const kit = createSceneryKit();
  const triangles = mesh => (mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count) / 3;
  const reference = new THREE.SphereGeometry(1, 10, 8);
  reference.computeBoundingBox();
  try {
    for (const [kind, parts, budget] of [['rock-cut', 4, 192], ['signal', 5, 204], ['rail-track', 13, 224]]) {
      const group = kit.build('alpine', kind);
      assert.equal(group.children.length, parts, kind);
      assert.ok(group.children.reduce((n, mesh) => n + triangles(mesh), 0) <= budget, kind + ' exceeds its triangle budget');
      for (const mesh of group.children.filter(mesh => mesh.geometry.type === 'SphereGeometry')) {
        mesh.geometry.computeBoundingBox();
        assert.ok(mesh.geometry.boundingBox.equals(reference.boundingBox), 'retain the original collision bounds');
      }
    }
  } finally { reference.dispose(); kit.dispose(); }
});

test('Alpine Medium banks keep the terrain silhouette but spend fewer triangles on granite cladding', () => {
  const kit = createSceneryKit();
  const tiers = ['high', 'medium'].map(tier => Array.from({ length: 10 }, (_, chunk) =>
    kit.terrain('alpine', chunk, false, true, null, false, false, tier)));
  const total = groups => groups.reduce((n, group) => n + group.children.reduce((sum, mesh) => sum + mesh.geometry.index.count / 3, 0), 0);
  try {
    assert.ok(total(tiers[1]) <= total(tiers[0]) * .72, 'Medium should spend less on cladding than High');
    for (const [chunk, high] of tiers[0].entries()) for (const [side, mesh] of high.children.entries()) {
      const a = mesh.geometry, b = tiers[1][chunk].children[side].geometry;
      const count = a.userData.baseTerrainVertices;
      assert.equal(b.userData.baseTerrainVertices, count);
      assert.deepEqual(b.attributes.position.array.slice(0, count * 3), a.attributes.position.array.slice(0, count * 3));
    }
  } finally {
    for (const groups of tiers) for (const group of groups) for (const mesh of group.children) mesh.geometry.dispose();
    kit.dispose();
  }
});
