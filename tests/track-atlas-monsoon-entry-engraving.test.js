import assert from 'node:assert/strict';
import test from 'node:test';
import { carveMonsoonLintel } from '../src/courses/monsoon-entry-engraving.ts';
import { dressMonsoonEntry } from '../src/courses/monsoon-entry-dressing.ts';
import { sampleMonsoonRoute } from '../src/courses/monsoon-ruins.ts';

test('three engraved recesses go into the stone, not into the road', () => {
  const face = [[0,0,-3],[0,0,3],[0,1,3],[0,1,-3]];
  const parts = carveMonsoonLintel(face);
  assert.equal(parts.filter(part=>part.cut==='inset').length,3);
  assert.ok(parts.length<24);
  for (const part of parts) for (const [x,y,z] of part.points) {
    assert.ok(x>=0&&x<=.15,'engraving cannot protrude past the old facade');
    assert.ok(y>=0&&y<=1 && z>=-3&&z<=3,'unchanged footprint on the original face');
  }
  assert.ok(parts.filter(part=>part.cut==='inset').every(part=>part.points.every(p=>p[0]>.1)));
});

test('the rainy entrance exports a bounded batch for the engraved lintel and keeps the full lane clear', () => {
  const take=(from,to)=>{
    const points=[],colors=[],faces=[];
    dressMonsoonEntry(from,to,-1,points,colors,faces);
    assert.equal(points.length,colors.length);
    return {points,colors,faces};
  };
  const marked = take(350,400), ordinary = take(170,205);
  assert.ok(marked.faces.length>ordinary.faces.length,'the 368 m capstone is carved');
  assert.ok(marked.faces.length-ordinary.faces.length<=126,'a low-triangle inset, not a new scene batch');
  assert.deepEqual(marked,take(368,401),'crossing a stream boundary does not move the engraving');
  const {point,right}=sampleMonsoonRoute('ground',368);
  for(let i=0;i<marked.points.length;i+=3) {
    const out = (marked.points[i]-point[0])*right[0]+(marked.points[i+2]-point[2])*right[2];
    assert.ok(out<-16,'masonry stays outside the 27 m road');
  }
});
