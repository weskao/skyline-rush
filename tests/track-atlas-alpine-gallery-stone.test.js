import test from 'node:test';
import assert from 'node:assert/strict';
import {appendAlpineRackGallery} from '../src/alpine-rack-gallery.ts';

const draw=(low,finite)=>{
  const p=[],i=[],c=[];appendAlpineRackGallery(p,i,c,3480,3708,-1,low,finite);
  return {p,i,c};
};
test('the finite gallery separates shadow, limestone and snow without changing its mesh',()=>{
  const stock=draw(false,false), dressed=draw(false,true);
  assert.deepEqual(dressed.p,stock.p);
  assert.deepEqual(dressed.i,stock.i);
  assert.deepEqual(draw(true,true),draw(true,false),'Low keeps original paint and existing triangles');
  let warmPosts=0,warmSlab=0,warmBacking=0;
  for(let k=0;k<stock.c.length;k+=3){
    const old=stock.c.slice(k,k+3),color=dressed.c.slice(k,k+3);
    if(old[0]===1.65 && old[1]===1.62){
      if(color[0]>2.8){assert.ok(color[0]>color[1]&&color[1]>color[2]);warmPosts++;}
      else if(color[0]>2){assert.ok(color[0]>color[1]&&color[1]>color[2]);warmSlab++;}
    }else if(old[0]===1.20 && old[1]===1.22){
      if(color[0]>1.5){assert.ok(color[0]>color[1]&&color[1]>color[2]);warmBacking++;}
    }else assert.deepEqual(color,old,'retain the snow, plates, frame and light tints');
  }
  assert.ok(warmPosts>100&&warmSlab>100&&warmBacking>100,'the pure green-grey structure still needs visual contrast');
});
