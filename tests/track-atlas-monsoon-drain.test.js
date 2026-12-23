import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createMonsoonRuinsChunk } from '../src/courses/monsoon-ruins-scene.ts';
import { monsoonTerrainHeight, sampleMonsoonRoute } from '../src/courses/monsoon-ruins.ts';
import { appendMonsoonVergeDrain } from '../src/courses/monsoon-verge-drain.ts';

const banks=c=>c.group.children.filter(o=>o.name==='monsoon-jungle-river-valley-terrain');

// drainFirstIndex is the Low draw cutoff for ALL optional accents. Resolve
// the actual gutter prefix and verify its live triangle and vertex ownership.
function liveGutter(geometry,from,to,side){
  const xyz=[], rgb=[], faces=[];
  appendMonsoonVergeDrain(from,to,side,xyz,rgb,faces);
  if(!faces.length)return [];
  const at=geometry.userData.drainFirstIndex;
  assert.ok(Number.isInteger(at)&&at>0,'the bank must contain the actual gutter');
  const actual=geometry.index.array.slice(at,at+faces.length);
  const vertex=actual[0]-faces[0];
  assert.deepEqual([...actual],faces.map(i=>i+vertex));
  assert.deepEqual(geometry.attributes.position.array.slice(vertex*3,vertex*3+xyz.length),Float32Array.from(xyz));
  assert.deepEqual(geometry.attributes.color.array.slice(vertex*3,vertex*3+rgb.length),Float32Array.from(rgb));
  return actual;
}

test('Monsoon shallow rain drain reuses the uphill terrain draw with matching stream seams',()=>{
  const s=720,frame=sampleMonsoonRoute('ground',s),guide=new Vector3(...frame.right);
  const fits=(geo,lateral,lift)=>{
    const x=frame.point[0]+guide.x*lateral, z=frame.point[2]+guide.z*lateral;
    const y=monsoonTerrainHeight(s,lateral)+lift;
    const p=geo.getAttribute('position');
    return Array.from({length:p.count},(_,i)=>i).some(i=>Math.hypot(x-p.getX(i),y-p.getY(i),z-p.getZ(i))<.004);
  };
  const opts=[{from:480,to:720,quality:'high'},{from:720,to:960,quality:'medium'}];
  const run=opts.map(o=>createMonsoonRuinsChunk(o)), low=createMonsoonRuinsChunk({...opts[0],quality:'low'});
  try{
    for(const c of run){
      assert.equal(banks(c).length,2);
      const terrain=banks(c)[0].geometry;
      assert.ok(fits(terrain,-15.45,.38)&&fits(terrain,-15.94,.11)&&fits(terrain,-16.54,.4));
      assert.equal(fits(terrain,-12.9,.38),false,'all stone remains outside the 27 m roadway');
      assert.equal(terrain.getAttribute('position').count,terrain.getAttribute('color').count);
    }
    assert.equal(fits(banks(low)[0].geometry,-15.94,.11),false,'low quality retains the original shoulder');
  }finally{[...run,low].forEach(c=>c.dispose());}
});

test('switching to Low on a live chunk suppresses the detail indices without reallocating',()=>{
  // 720 m: the right bank has its own close detail (the 828 m carving). 7680 m: it has none (4800 m now carries the far bank skirt).
  for (const [from,plain] of [[720,false],[7680,true]]) {
  const c=createMonsoonRuinsChunk({from,to:from+240,quality:'high'});
  const [bank, opposite]=banks(c);
  const geo=bank.geometry, untouched=opposite.geometry.drawRange.count;
  try {
    assert.equal(opposite.geometry.userData.drainFirstIndex===undefined,plain);
    assert.ok(geo.userData.drainFirstIndex > 0 && geo.userData.drainFirstIndex < geo.index.count);
    c.update(7,false,'low');
    assert.strictEqual(bank.geometry,geo);
    assert.equal(geo.drawRange.count,geo.userData.drainFirstIndex);
    assert.equal(opposite.geometry.drawRange.count,plain ? untouched : opposite.geometry.userData.drainFirstIndex);
    c.update(8,false,'high');
    assert.ok(geo.drawRange.count >= geo.index.count);
    assert.equal(opposite.geometry.drawRange.count,untouched);
  } finally { c.dispose(); }
  }
});

test('the final ridge gutter stays outside the lane, crosses chunk cuts, and seats its scupper into the bank',()=>{
  const a=createMonsoonRuinsChunk({from:12000,to:12240,quality:'high'});
  const b=createMonsoonRuinsChunk({from:12240,to:12480,quality:'medium'});
  const sampleRow=(geometry,drain,s)=>{
    const {position,color}=geometry.attributes;
    const {point,forward,right}=sampleMonsoonRoute('ground',s);
    const origin=new Vector3(...point), lateral=new Vector3(...right), tangent=new Vector3(forward[0],0,forward[2]).normalize();
    const p=new Vector3(), used=new Set(drain);
    return [...used].flatMap(i=>{
      p.fromBufferAttribute(position,i).sub(origin);
      if(Math.abs(p.dot(tangent))>.004)return [];
      const x=p.dot(lateral);
      return [[x,p.y+origin.y-monsoonTerrainHeight(s,x),color.getX(i),color.getY(i),color.getZ(i)]];
    }).sort(([x],[y])=>x-y);
  };
  try {
    for(const [c,from,to] of [[a,12000,12240],[b,12240,12480]]){
      assert.equal(banks(c).length,2,'reuse the two original terrain draws');
      const left=banks(c)[0].geometry;
      assert.equal(liveGutter(left,from,to,-1).length,0,'no left gutter overlaps the retaining wall');
      // The terminal folded leaves are the only legal optional suffix on
      // this left wall. This rejects an unowned (e.g. wrongly placed) gutter.
      const leaves=left.userData.terminalFoldedLeaf??[];
      let end=left.userData.drainFirstIndex??left.index.count;
      for(const {firstFace,faces,firstVertex,vertices} of leaves){
        assert.equal(firstFace*3,end);
        end+=faces*3;
        assert.ok(left.index.array.slice(firstFace*3,end).every(i=>i>=firstVertex&&i<firstVertex+vertices));
      }
      assert.equal(end,left.index.count,'left optional tail is exclusively its declared leaves');
    }
    const bank=banks(a)[1], geo=bank.geometry, next=banks(b)[1].geometry;
    const firstGutter=liveGutter(geo,12000,12240,1), nextGutter=liveGutter(next,12240,12480,1);
    const cut=sampleRow(geo,firstGutter,12240);
    assert.deepEqual(cut,sampleRow(next,nextGutter,12240),'absolute station yields byte-identical streamed palette and positions');
    assert.equal(cut.length,6);
    assert.ok(cut.every(([x])=>x>=14.20&&x<=16.80),'27 m racing corridor has clear space before the gutter');
    assert.ok(cut[1][1]>cut[2][1]+.20&&cut[4][1]>cut[3][1]+.20,'wet floor between raised stone lips');
    const outlet=sampleRow(next,nextGutter,12438),end=sampleRow(next,nextGutter,12444);
    assert.equal(outlet.length,6);
    assert.ok(outlet[0][0]>cut[0][0]+1.35,'the gutter visibly diverts away from the finish approach');
    assert.equal(end.length,6);
    assert.ok(end.every(([,y])=>y<-.07),'seat the end below the verge rather than abruptly cutting off the stone');
    a.update(7,false,'low');
    assert.equal(geo.drawRange.count,geo.userData.drainFirstIndex);
    assert.equal(bank.geometry,geo);
  }finally{a.dispose();b.dispose();}
});

test('the two entry sub-section gutters sit outside the road on the right bank and drop on Low',()=>{
  for(const [from,to,s] of [[0,480,320],[1680,1920,1880],[1920,2160,1980]]){
    const high=createMonsoonRuinsChunk({from,to,quality:'high'}), low=createMonsoonRuinsChunk({from,to,quality:'low'});
    try{
      const geo=banks(high)[1].geometry; // the second bank is the right (+1) side
      assert.ok(geo.userData.drainFirstIndex>0,`a right-bank drain exists in ${from}-${to}`);
      const {point,right,forward}=sampleMonsoonRoute('ground',s), origin=new Vector3(...point);
      const lateral=new Vector3(...right), tangent=new Vector3(forward[0],0,forward[2]).normalize();
      const p=new Vector3(), used=new Set(liveGutter(geo,from,to,1));
      const across=[...used].flatMap(i=>{
        p.fromBufferAttribute(geo.attributes.position,i).sub(origin);
        return Math.abs(p.dot(tangent))<6 ? [p.dot(lateral)] : [];
      });
      assert.ok(across.length>0,'gutter rows run past the sample station');
      assert.ok(across.every(x=>x>15),'the right-bank gutter stays beyond the 13.5 m road half-width and shoulder');
      assert.ok(banks(low).every(o=>o.geometry.userData.drainFirstIndex===undefined),'low keeps the original bank');
    }finally{high.dispose();low.dispose();}
  }
});
