import assert from 'node:assert/strict';
import test from 'node:test';
import { BoxGeometry, Mesh, Raycaster, Scene, Vector3 } from 'three';
import { classicRoadRoute } from '../src/classic-road-routes.ts';
import { createClassicBackdrop } from '../src/classic-backdrop.ts';
import { putInstance } from '../src/geometry.ts';

const route=classicRoadRoute('canyon'), DOWN=new Vector3(0,-1,0);

/** The floor as the vertex shader draws it: relief stays at its world height while the car descends. */
function drawnFloor(b,distance,{quality='high',endless=false,id='canyon',preset='track'}={}){
  const [x,z]=route.point(distance), y=route.elevation(distance);
  b.updateSky(id,preset,endless,quality,72,distance,{x,y,z});
  const {x:shift,y:weight}=b.sea.material.uniforms.canyonEntryValley.value;
  const geometry=b.sea.geometry.clone(), p=geometry.attributes.position;
  for(let i=0;i<p.count;i++){
    const h=p.getZ(i), side=Math.sign(h);
    if(weight>0&&h)p.setZ(i,side*Math.max(0,side*(h+shift*Math.min(1,Math.abs(h)/6)))*weight);
  }
  const floor=new Mesh(geometry,b.sea.material);
  floor.position.copy(b.sea.position);floor.rotation.copy(b.sea.rotation);floor.updateMatrixWorld(true);
  return {
    at(s,lane){
      const [u,v]=route.point(s,lane);
      const [hit]=new Raycaster(new Vector3(u-x,200,v-z),DOWN).intersectObject(floor,false);
      assert.ok(hit,`no floor at ${s}/${lane}`);
      return hit.point.y;
    },
    road:s=>route.elevation(s)-y,
    dispose:()=>geometry.dispose(),
  };
}
const backdrop=()=>createClassicBackdrop(new Scene(),new BoxGeometry(),putInstance);

test('the road ahead stays above the sand for 600 m all the way down from the landing',()=>{
  const b=backdrop(), buried=[];
  for(const quality of ['medium','high'])for(let car=3800;car<=6900;car+=100){
    const floor=drawnFloor(b,car,{quality});
    for(let ahead=20;ahead<=600;ahead+=20)for(const lane of [-13,0,13]){
      const gap=floor.road(car+ahead)-floor.at(car+ahead,lane);
      if(gap<2)buried.push(`${quality} ${car}+${ahead}/${lane}: ${gap.toFixed(1)}`);
    }
    floor.dispose();
  }
  assert.deepEqual(buried.slice(0,8),[],`${buried.length} road samples under the sand`);
});

test('the sand beside the descending road lies under the wall feet, not above the kerb',()=>{
  const b=backdrop();
  for(const car of [4000,4200,4500,4800]){
    const floor=drawnFloor(b,car);
    for(let ahead=40;ahead<=400;ahead+=40)for(const lane of [-44,-30,30,52]){
      const drop=floor.road(car+ahead)-floor.at(car+ahead,lane);
      assert.ok(drop>2&&drop<14,`${car}+${ahead}/${lane} sand ${drop.toFixed(1)} m under the road`);
    }
    floor.dispose();
  }
});

test('the cut is one bounded floor mesh; Low, endless, other tracks and the rest of the route keep theirs',()=>{
  const scene=new Scene(), b=createClassicBackdrop(scene,new BoxGeometry(),putInstance);
  const flat=b.sea.geometry, children=scene.children.length;
  drawnFloor(b,4500);
  const cut=b.sea.geometry;
  assert.notEqual(cut,flat);
  assert.ok(cut.index.count/3<2600,`${cut.index.count/3} triangles`);
  assert.equal(scene.children.length,children);
  for(const [distance,options] of [[4500,{quality:'low'}],[4500,{endless:true}],[4500,{id:'neon'}],
    [2680,{}],[3668,{}],[7200,{}],[9000,{}]]){
    drawnFloor(b,distance,options);
    assert.equal(b.sea.geometry,flat,`${distance} ${JSON.stringify(options)}`);
  }
  drawnFloor(b,4500);
  assert.equal(b.sea.geometry,cut,'the cut is built once');
  let disposed=0;cut.addEventListener('dispose',()=>disposed++);
  drawnFloor(b,9000);b.disposeInactiveMountainGeometry();
  assert.equal(disposed,1);
});
