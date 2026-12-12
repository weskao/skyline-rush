import assert from 'node:assert/strict';
import test from 'node:test';
import {Matrix4,Raycaster,Vector3} from 'three';
import {createMonsoonRuinsChunk} from '../src/courses/monsoon-ruins-scene.ts';
import {monsoonTerrainHeight,sampleMonsoonRoute} from '../src/courses/monsoon-ruins.ts';

const seed=n=>{
  const v=Math.sin(n*127.1+78.233)*43758.5453;
  return v-Math.floor(v);
};

test('taller grounded ferns fill both banks in the same draw and preserve the previous Low geometry',()=>{
  const m=new Matrix4(), centre=new Vector3(), scale=new Vector3();
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,60);
  for(const from of [480,11040]){
    const to=from+240,chunk=createMonsoonRuinsChunk({from,to,quality:'high'});
    try{
      const plants=[];
      chunk.group.traverse(o=>{if(o.name==='monsoon-wind-swaying-fern')plants.push(o)});
      assert.equal(plants.length,1);
      const fern=plants[0];
      assert.equal(fern.count,20);
      assert.equal(fern.geometry.index.count/3,10);
      chunk.update(0,true,'high');chunk.group.updateMatrixWorld(true);
      const banks=chunk.group.children.filter(o=>o.name==='monsoon-jungle-river-valley-terrain');
      const matches=[];
      for(let i=0;i<fern.count;i++){
        fern.getMatrixAt(i,m);centre.setFromMatrixPosition(m);scale.setFromMatrixScale(m);
        if(i<12&&i%3===1)continue;
        if(i<12){
          const station=from+240*seed(i*8+from), f=sampleMonsoonRoute('ground',station);
          const x=(centre.x-f.point[0])*f.right[0]+(centre.z-f.point[2])*f.right[2],side=i%2?1:-1;
          assert.ok(Math.abs(x)>=17.25-.002&&Math.abs(x)<19.43&&Math.sign(x)===side);
          assert.ok(scale.x>1.16&&scale.y>2.05&&Math.abs(x)-1.95*scale.x>14.6);
          assert.ok(Math.abs(centre.y-(monsoonTerrainHeight(station,x)-.12))<.015);
          matches.push([i,side,m.toArray()]);
        }else{
          assert.ok(scale.y>=2.45&&scale.x<1.37);
        }
        ray.ray.origin.copy(centre).y+=30;
        const ground=ray.intersectObjects(banks,false)[0]?.point.y;
        assert.ok(Number.isFinite(ground)&&centre.y<=ground+.015,'the fern is rooted in the rendered bank');
      }
      assert.equal(matches.filter(q=>q[1]===1).length,4);
      assert.equal(matches.filter(q=>q[1]===-1).length,4);
      const matrixBuffer=fern.instanceMatrix,restVersion=matrixBuffer.version;
      chunk.update(21,true,'high');
      assert.strictEqual(fern.instanceMatrix,matrixBuffer);
      assert.equal(fern.instanceMatrix.version,restVersion,'frozen swaying foliage must not upload matrices again');
      fern.getMatrixAt(matches[0][0],m);
      assert.deepEqual(m.toArray(),matches[0][2]);
      chunk.update(21,true,'low');
      assert.equal(fern.count,12);
      assert.strictEqual(fern.instanceMatrix,matrixBuffer,'quality does not allocate another buffer');
      for(const [i,side] of matches){
        fern.getMatrixAt(i,m);centre.setFromMatrixPosition(m);scale.setFromMatrixScale(m);
        const station=from+240*seed(i*8+from),f=sampleMonsoonRoute('ground',station);
        const x=(centre.x-f.point[0])*f.right[0]+(centre.z-f.point[2])*f.right[2];
        assert.ok(Math.abs(x-side*(from>=9246?20+6*seed(station+i*19):23))<.002&&Math.abs(scale.x-1)<1e-5);
      }
    }finally{chunk.dispose();}
  }
});
