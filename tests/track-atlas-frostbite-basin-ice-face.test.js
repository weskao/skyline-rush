import test from 'node:test';
import assert from 'node:assert/strict';
import { Color } from 'three';
import { buildFrostbiteBasinIce } from '../src/courses/frostbite-basin-ice.ts';

const sum=(c,i)=>c.getX(i)+c.getY(i)+c.getZ(i);
test('the existing near-basin ice exposes darker blue faces beneath unchanged pale caps',()=>{
  const shapes=[...buildFrostbiteBasinIce(480,(_x,_z,y)=>y,true).values()];
  const snow=new Color('#e2f4fb'), ink=['#94d5ee','#65a8c8','#79bed9','#a4dff4','#48a0c6'].map(x=>new Color(x));
  const capPalette=ink.map(c=>c.clone().lerp(snow,.49));
  let dark=0, crystalline=0;
  try{
    for(const g of shapes){
      const colors=g.getAttribute('color');
      assert.equal(colors.count%15,0);
      for(let start=0;start<colors.count;start+=15)for(let i=0;i<5;i++){
        const mid=start+5+i,cap=start+10+i;
        if(sum(colors,mid)<.78){assert.ok(colors.getZ(mid)>colors.getY(mid)&&colors.getY(mid)>colors.getX(mid));dark++;}
        assert.ok(capPalette.some(c=>Math.max(Math.abs(c.r-colors.getX(cap)),Math.abs(c.g-colors.getY(cap)),Math.abs(c.b-colors.getZ(cap)))<1e-6),'a pale snow cap keeps its original color');
        crystalline++;
      }
    }
    assert.ok(dark>=10&&dark<crystalline,'dark faces alternate with lighter faces in the existing boulders');
  }finally{shapes.forEach(g=>g.dispose());}
});
