import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene, Vector3 } from 'three';
import { createFrostbiteRaceScene } from '../src/frostbite-race-scene.ts';
import { frostbiteFrame } from '../src/courses/frostbite-race.ts';

test('the basin approach includes visible off-road blue ice on both sides near the reference chase window',()=>{
  const rig=createFrostbiteRaceScene(new Scene()), base=frostbiteFrame(11830), anchor=new Vector3(base.point.x,base.point.y,base.point.z);
  const along=new Vector3(...base.forward), right=new Vector3(...base.right), p=new Vector3();
  const count=[0,0], peak=[-Infinity,-Infinity];
  const tiles=[];
  try{
    rig.group.traverse(o=>{
      const g=o.geometry,start=g?.userData.basinForegroundStart;
      if(start===undefined)return;
      const a=g.getAttribute('position');
      for(let i=start;i<a.count;i++){
        p.fromBufferAttribute(a,i).sub(anchor);
        const d=p.dot(along), side=p.dot(right);
        if(d<22||d>205||Math.abs(side)<20||Math.abs(side)>110)continue;
        const bank=side>0?1:0;
        count[bank]++;peak[bank]=Math.max(peak[bank],p.y);
        if(!tiles.includes(o))tiles.push(o);
      }
    });
    assert.ok(count.every(x=>x>=45),`missing basin foreground near the actual race camera: ${count}`);
    assert.ok(peak.every(y=>y>8&&y<14), `short ice accents should read against the snow without becoming walls: ${peak}`);
    for(const o of tiles)assert.equal(o.parent.children.length,1,'the geometry is merged into existing terrain tiles');
    rig.update(11830,'low');
    for(const o of tiles)assert.ok(o.geometry.drawRange.count<o.geometry.index.count,'low draws just the existing terrain prefix');
    rig.update(11830,'high');
    for(const o of tiles)assert.equal(o.geometry.drawRange.count,o.geometry.index.count,'high restores the existing tile batch');
  }finally{rig.dispose();}
});
