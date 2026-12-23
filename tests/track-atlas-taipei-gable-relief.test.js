import assert from 'node:assert/strict';
import test from 'node:test';
import {Color,Raycaster,Vector3} from 'three';
import {createSceneryKit} from '../src/world-tour-scenery.js';
import {createTaipeiGables} from '../src/taipei-gable-relief.ts';

const HOUSES={shop:{wall:'#b2a090',half:7.5,z:[-4,8],top:22},arcade:{wall:'#b69c80',half:8.5,z:[-3.5,9.5],top:26},
  'heritage-arcade':{wall:'#bba58c',half:9.4,z:[-7.85,3.25],top:21.4}};
const triangles=group=>group.children.reduce((n,{geometry:g})=>n+(g.index?.count??g.attributes.position.count)/3,0);

/** Share of a side wall that is not the plain wall colour, seen square on. */
function relief(house,{wall,half,z,top},side,quarterTurn){
  const plain=new Color(wall),seen=new Color();
  let other=0,total=0;
  house.updateMatrixWorld(true);
  for(let y=1;y<top;y+=.5)for(let along=z[0]+.4;along<z[1]-.3;along+=.4){
    const from=new Vector3(side*(half+4),y,along),dir=new Vector3(-side,0,0);
    // The heritage model is baked with its front already turned to the road.
    if(quarterTurn)for(const v of [from,dir])v.applyAxisAngle(new Vector3(0,1,0),Math.PI/2);
    const hit=new Raycaster(from,dir,0,9).intersectObject(house,true)[0];
    if(!hit)continue;
    total++;
    const colors=hit.object.geometry.attributes.color;
    if(!colors||Math.abs(seen.fromBufferAttribute(colors,hit.face.a).r-plain.r)>.02)other++;
  }
  assert.ok(total>400,'the rays meet the side wall');
  return other/total;
}

test('a Taipei house shows windows and floor bands on both side walls, in the draws it already has',()=>{
  const kit=createSceneryKit(),gables=createTaipeiGables();
  try{
    for(const [kind,spec] of Object.entries(HOUSES)){
      const [house,next]=[1,.85].map(size=>{
        const prop=kit.build('taipei',kind,size,true);
        gables.apply(prop,{kind});
        return prop;
      });
      const plain=kit.build('taipei',kind,1,true);
      assert.equal(house.children.length,plain.children.length,`${kind} adds no draw`);
      house.children.forEach((mesh,i)=>{
        assert.equal(mesh.geometry,next.children[i].geometry,`${kind} houses share one geometry`);
        assert.equal(mesh.material,plain.children[i].material);
      });
      assert.ok(triangles(house)<1150,`${kind} ${triangles(house)}`);
      for(const side of [-1,1]){
        const share=relief(house,spec,side,kind==='heritage-arcade');
        assert.ok(share>.2&&share<.6,`${kind} side ${side}: ${share.toFixed(2)} of the wall has relief`);
      }
    }
  }finally{gables.dispose();kit.dispose();}
});

test('the side-wall relief is released with its owner and leaves the shared house alone',()=>{
  const kit=createSceneryKit(),gables=createTaipeiGables();
  try{
    const original=kit.build('taipei','shop',1,true).children[0].geometry;
    const house=kit.build('taipei','shop',1,true);
    gables.apply(house,{kind:'shop'});
    let released=0,kept=0;
    for(const {geometry} of house.children)geometry.addEventListener('dispose',()=>released++);
    original.addEventListener('dispose',()=>kept++);
    gables.dispose();gables.dispose();
    assert.equal(released,2);
    assert.equal(kept,0);
    const stall=kit.build('taipei','market-stall',1,true),geometry=stall.children[0].geometry;
    gables.apply(stall,{kind:'market-stall'});
    assert.equal(stall.children[0].geometry,geometry);
  }finally{kit.dispose();}
});
