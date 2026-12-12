import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createSceneryKit, propParts, terrainHeight } from '../src/world-tour-scenery.js';

const anchors=[['stone-wall',0],['maintenance-hut',0],['rock-cut',3],['signal',0],['signal',4]];
const top=mesh=>mesh.position.y+mesh.scale.y/2;
const bottom=mesh=>mesh.position.y-mesh.scale.y/2;

test('Alpine hillside structures extend their existing wall base below the downhill edge',()=>{
  const kit=createSceneryKit();
  const terrain = kit.terrain('alpine',8,false);
  terrain.updateMatrixWorld(true);
  const ray=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0),0,100);
  const foot=new THREE.Vector3();
  try {
    for(const [kind,baseIndex] of anchors)for(const side of [-1,1])for(const scale of [.85,1.22]){
      const assembly=kit.build('alpine',kind,scale);
      const base=assembly.children[baseIndex];
      const originalTop=top(base), numMeshes=assembly.children.length;
      const originalBounds=propParts(kind).map(box=>box.min.toArray().join(','));
      const distance=1014, offset=37, originalRise=terrainHeight('alpine',distance,side,offset);
      kit.place(assembly,'alpine',distance,side*offset,originalRise);
      assert.equal(assembly.children.length,numMeshes,'no new geometry submission for the foundation');
      assert.ok(Math.abs(top(base)-originalTop)<1e-9,'wall cap, signs, roof or rocks must stay in place');
      assembly.updateMatrixWorld(true);
      for(const x of [-.5,.5])for(const z of [-.5,.5]){
        const near=Math.abs(side*offset+(base.position.x+x*base.scale.x)*scale);
        const station=distance-(base.position.z+z*base.scale.z)*scale;
        assert.ok(originalRise+bottom(base)*scale < terrainHeight('alpine',station,side,near)-.4,
          `${kind} is suspended above its ground on side ${side}`);
        foot.set(x,-.5,z).applyMatrix4(base.matrixWorld);
        ray.ray.origin.set(foot.x,foot.y+65,foot.z);
        const hit=ray.intersectObjects(terrain.children,false)[0];
        assert.ok(hit && hit.point.y > foot.y, 'foundation must intersect actual rendered terrain');
      }
      assert.deepEqual(propParts(kind).map(box=>box.min.toArray().join(',')),originalBounds,'visual supports must not enter collision');
      const firstBottom=bottom(base);
      kit.place(assembly,'alpine',distance,side*offset,originalRise);
      assert.ok(Math.abs(bottom(base)-firstBottom)<1e-10,'placing twice cannot progressively stretch the same asset');
    }
  } finally {
    for(const mesh of terrain.children)mesh.geometry.dispose();
    kit.dispose();
  }
});


test('Alpine rail signal houses and both lenses never deform when the footing is buried',()=>{
  const kit=createSceneryKit();
  try {
    for(const [station,side,scale] of [[6414,1,1.12],[3942,-1,.86],[1014,1,1.22]]){
      for(const finite of [true,false]){
        const group=kit.build('alpine','signal',scale);
        const [mast,caseMesh,red,green,pad]=group.children;
        const shapes=[caseMesh,red,green];
        const before=shapes.map(part=>[part.position.toArray(),part.scale.toArray()]);
        const originalBottom=bottom(pad);
        const lateral=side*37,rise=terrainHeight('alpine',station,side,37);
        kit.place(group,'alpine',station,lateral,rise,finite);
        assert.deepEqual(shapes.map(part=>[part.position.toArray(),part.scale.toArray()]),before,
          'red and green signal lenses keep the original small spherical dimensions');
        assert.equal(group.children.length,5);
        assert.ok(bottom(pad)<originalBottom && bottom(mast)<0,'only the named mast and foot reach the slope');
      }
    }
  } finally { kit.dispose(); }
});
