import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Raycaster, Vector3 } from 'three';
import { detailPlan, roadObstacles } from '../src/world-tour-scene.js';
import { createSceneryKit, propParts, PROP_REACH } from '../src/world-tour-scenery.js';
import { batchStaticChunk } from '../src/world-tour-batching.ts';

test('Cosmic docking sockets displace existing slots and stay outside the course edges', () => {
  for (const [tier,slots] of [['low',4],['medium',6],['high',8]]) {
    let total = 0;
    for (let c = 0; c < 83; c++) {
      const items = detailPlan('cosmic',c,tier);
      assert.equal(items.length,slots);
      const sockets = items.filter(x=>x.kind==='service-socket');
      assert.ok(sockets.length<=1);
      for (const item of sockets) {
        total++;
        assert.equal(item.side,1);
        assert.ok(item.distance>=8520 && item.distance<=9900);
        assert.ok(item.offset+Math.min(...propParts(item.kind).map(box=>box.min.x*item.size))>PROP_REACH+13);
      }
    }
    assert.ok(total>=4,tier);
  }
  assert.deepEqual(roadObstacles('cosmic'),[]);
});

test('an opaque socket shows a real inset from the course side and batches in two reused materials', () => {
  const kit = createSceneryKit();
  try {
    const model = kit.build('cosmic','service-socket');
    assert.ok(model.children.every(m=>!m.material.transparent && m.material.depthWrite));
    assert.equal(new Set(model.children.map(m=>m.geometry)).size,1);
    const panel = kit.build('cosmic','solar-panel');
    assert.ok(model.children.every(m=>panel.children.some(p=>m.material===p.material)));
    model.updateMatrixWorld(true);
    const depthAt = (y,z) => new Raycaster(new Vector3(-20,y,z),new Vector3(1,0,0)).intersectObject(model)[0].distance;
    assert.ok(depthAt(3,0)-depthAt(3,4.8)>=3);
    const group = new Group();
    group.add(model);
    assert.equal(batchStaticChunk(group).drawBatches,2);
  } finally { kit.dispose(); }
});

test('replacement keeps the same slot count and the isolated docking draw budget', () => {
  const kit = createSceneryKit();
  const measure = (tier, baseline) => {
    let draws = 0, triangles = 0;
    for (let c=71; c<=82; c++) {
      const g = new Group();
      for (const i of detailPlan('cosmic',c,tier)) {
        g.add(kit.build('cosmic',baseline && i.kind==='service-socket'?'solar-panel':i.kind,i.size));
      }
      batchStaticChunk(g);
      g.traverse(m=>{
        if (!m.isMesh) return;
        draws++;
        triangles += (m.geometry.index?.count ?? m.geometry.attributes.position.count)/3*(m.isInstancedMesh?m.count:1);
        if (m.isInstancedMesh) m.dispose();
      });
    }
    return { draws, triangles };
  };
  try {
    for (const tier of ['low','medium','high']) {
      const previous = measure(tier, true), now = measure(tier, false);
      assert.ok(now.draws <= previous.draws+(tier==='high'?1:0),tier);
      assert.ok(now.triangles <= previous.triangles+140,tier);
    }
  } finally { kit.dispose(); }
});
