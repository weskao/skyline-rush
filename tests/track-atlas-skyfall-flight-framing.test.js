import assert from 'node:assert/strict';
import test from 'node:test';
import { Group, Matrix4, PerspectiveCamera, Vector3 } from 'three';
import { createSkyfallWorld } from '../src/courses/skyfall-world.ts';

const anchors=[
  // Actual Medium portrait FOV and chase poses from the third flown gap.
  {s:336,eye:[679.663,244.760,-6836.847],back:[-.406436,.097890,.908420],rightEdge:.88},
  {s:545,eye:[782.701,251.671,-7019.128],back:[-.550074,.164269,.818801],rightEdge:.83},
];
test('the third flight bank frames the right flank in a real portrait chase pose without blocking its centre',()=>{
  const worlds=['medium','high','low'].map(q=>createSkyfallWorld(new Group(),q));
  try {
    for(const {s,eye,back,rightEdge} of anchors){
      for(const w of worlds)w.setFocus([{edgeId:'c-air',localS:s}]);
      const get=(w,kind)=>w.group.getObjectByName('Skyfall streamed chunk c-air:1')
        .children.find(m=>m.name===kind&&m.userData.flightIslandCount);
      const turf='Skyfall playable island terraces', cliff='Skyfall playable hanging island meshes';
      const mid=get(worlds[0],turf),high=get(worlds[1],turf);
      const rocky=get(worlds[0],cliff);
      assert.equal(mid.count,1);
      assert.equal(high.count,2);
      assert.equal(get(worlds[2],turf),undefined);
      const mat=new Matrix4(),highMat=new Matrix4(),companionMat=new Matrix4();
      mid.getMatrixAt(0,mat);high.getMatrixAt(0,highMat);high.getMatrixAt(1,companionMat);
      assert.deepEqual(mat.elements,highMat.elements,'both tiers show the same near bank');
      const centre=new Vector3().setFromMatrixPosition(mat);
      const other=new Vector3().setFromMatrixPosition(companionMat);
      rocky.getMatrixAt(0,mat);
      const camera=new PerspectiveCamera(64,390/844,.1,3000);
      camera.position.set(...eye);
      camera.lookAt(camera.position.clone().sub(new Vector3(...back)));
      camera.updateMatrixWorld();
      const range=m=>{
        const p=m.geometry.attributes.position,coords=[];
        m.getMatrixAt(0,mat);
        for(let j=0;j<p.count;j++){
          const v=new Vector3().fromBufferAttribute(p,j).applyMatrix4(mat).project(camera);
          if(v.z>=-1&&v.z<=1&&Math.abs(v.y)<=1)coords.push(v.x);
        }
        return [Math.min(...coords),Math.max(...coords)];
      };
      const [rim,extent]=range(rocky),[grass]=range(mid);
      assert.ok(rim>.34 && rim<rightEdge,'the rocky face enters from the right, not across the player');
      assert.ok(grass>.34 && grass<rightEdge+.04,'the grass crown is visible above the adjacent cliff');
      assert.ok(extent>1,'the bank continues past the frame edge');
      assert.ok(Math.hypot(centre.x-other.x,centre.z-other.z)>115,'the near and distant banks remain separate');
    }
  }finally{worlds.forEach(w=>w.dispose());}
});
