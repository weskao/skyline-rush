import test from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, Scene, Vector3 } from 'three';
import { createCorridorHeight, createFrostbiteRaceScene } from '../src/frostbite-race-scene.ts';
import { frostbiteFrame } from '../src/courses/frostbite-race.ts';

test('fourteen hairpin shoulder anchors seat the runtime reflector bases in the original opaque terrain tiles',()=>{
  const race=createFrostbiteRaceScene(new Scene()), ground=createCorridorHeight();
  try {
    const reflectors=race.group.getObjectByName('edge-reflectors');
    const matrix=new Matrix4();
    const centres=Array.from({length:reflectors.count},(_,i)=>{
      reflectors.getMatrixAt(i,matrix);
      return new Vector3().setFromMatrixPosition(matrix);
    });
    const found=[];
    race.group.traverse(tile=>{
      const mesh=tile.children[0], g=mesh?.geometry;
      const details=g?.userData.shoulderAnchors;
      if(!details)return;
      const p=g.attributes.position, start=g.userData.shoulderAnchorStart;
      assert.equal(mesh.name,'canyon-terrain');
      assert.equal(tile.children.length,1);
      assert.equal(mesh.material.transparent,false);
      assert.ok(Number.isInteger(start)&&start>0);
      for(const {position,station,offset} of details){
        const centre=new Vector3(...position);
        assert.ok(centres.some(spot=>spot.distanceTo(centre)<.005),'support matches an existing reflector');
        const f=frostbiteFrame(station);
        const d=centre.clone().sub(new Vector3(f.point.x,f.point.y,f.point.z));
        assert.ok(Math.abs(d.dot(new Vector3(...f.right)))>12.7,'support remains outside the road');
        assert.ok(station>4075&&station<9837);
        const base=ground(centre.x,centre.z,centre.y);
        let low=Infinity,high=-Infinity;
        for(let i=start+offset;i<start+offset+16;i++){
          low=Math.min(low,p.getY(i));high=Math.max(high,p.getY(i));
        }
        assert.ok(low<base&&high>=centre.y-.451,'support is buried but reaches the reflector');
        const top=[12,13,14].map(i=>new Vector3().fromBufferAttribute(p,start+offset+i));
        assert.ok(top[1].sub(top[0]).cross(top[2].sub(top[0])).y>0,'visible plate has upward winding');
        found.push(position.join('/'));
      }
    });
    assert.equal(found.length,14);
    assert.equal(new Set(found).size,14);
  } finally { race.dispose(); }
});
