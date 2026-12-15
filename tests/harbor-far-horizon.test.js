import assert from 'node:assert/strict';
import test from 'node:test';
import { BoxGeometry, Matrix4, Quaternion, Scene, Vector3 } from 'three';
import { createClassicBackdrop } from '../src/classic-backdrop.ts';
import { putInstance } from '../src/geometry.ts';

const backdrop=()=>createClassicBackdrop(new Scene(),new BoxGeometry(),putInstance);
const close=(a,b,tolerance=1e-5)=>assert.ok(Math.abs(a-b)<=tolerance,`${a} != ${b}`);

test('Harbor finite detailed backdrop exactly reuses the measured high-profile matrix variant', () => {
  const bg=backdrop(), m=bg.mountains;
  const legacy=m.instanceMatrix.array.slice(), geometry=m.geometry, material=m.material, a=new Matrix4();
  const position=new Vector3(), yaw=new Quaternion(), scale=new Vector3();
  const expected=legacy.slice();
  for(let i=0;i<m.count;i++){
    m.getMatrixAt(i,a);a.decompose(position,yaw,scale);
    const base=position.y-scale.y*.5;
    close(base,-20);
    scale.x*=1.33;scale.y*=.52;position.y=base+scale.y*.5;
    a.compose(position,yaw,scale).toArray(expected,i*16);
  }
  const before=m.instanceMatrix.version;
  bg.updateSky('harbor-circuit','track',false,'high',32,46);
  assert.equal(m.instanceMatrix.version,before+1);
  assert.equal(m.count,30);
  assert.equal(m.geometry,geometry);
  assert.equal(m.material,material);
  assert.deepEqual(m.instanceMatrix.array,expected);
  for(let i=0;i<m.count;i++){
    const j=i*16;
    assert.equal(expected[j+12],legacy[j+12]);
    assert.equal(expected[j+14],legacy[j+14]);
    close(expected[j+13]-.5*expected[j+5],-20);
    close(expected[j+10],legacy[j+10]);
  }
  const held=m.instanceMatrix.version;
  bg.updateSky('harbor-circuit','track',false,'medium',50,1995);
  bg.updateSky('harbor-circuit','track',false,'medium',70,2019);
  bg.updateSky('harbor-circuit','track',false,'high',5,1033);
  assert.equal(m.instanceMatrix.version,held,'detailed grade and frames must not upload new matrices');
  assert.deepEqual(m.instanceMatrix.array,expected);
});

test('Harbor backdrop restores legacy on Low/default changes/endless and keeps neighboring variants exact', () => {
  const bg=backdrop(), control=backdrop(), m=bg.mountains;
  const legacy=m.instanceMatrix.array.slice(), g=m.geometry;
  const update=(...args)=>bg.updateSky(...args,32,2019);
  const compare=(id,preset,endless,quality)=>{
    const k=control.mountains;
    const before=control.updateSky(id,preset,endless,quality,32,2019);
    const actual=update(id,preset,endless,quality);
    assert.equal(actual,before,'existing sky terminal flag must be unchanged');
    assert.equal(bg.sky.visible,control.sky.visible);
    assert.equal(bg.sun.visible,control.sun.visible);
    assert.equal(m.geometry.type,k.geometry.type);
    assert.deepEqual(m.instanceMatrix.array,k.instanceMatrix.array);
  };
  const v0=m.instanceMatrix.version;
  update('harbor-circuit','track',false,'low');
  assert.equal(m.instanceMatrix.version,v0);
  assert.deepEqual(m.instanceMatrix.array,legacy);
  update('harbor-circuit','track',false,'medium');const detailed=m.instanceMatrix.array.slice();
  update('harbor-circuit','track',false,'low');
  assert.equal(m.geometry,g);assert.deepEqual(m.instanceMatrix.array,legacy);
  const low=m.instanceMatrix.version;
  update('harbor-circuit','track',false,'low'); assert.equal(m.instanceMatrix.version,low);
  update('harbor-circuit','track',false,'high');assert.deepEqual(m.instanceMatrix.array,detailed);
  for(const [id,preset,endless,quality] of [
    ['harbor-circuit','track',true,'high'], ['harbor-circuit','dusk',false,'high'],
    ['harbor-circuit','track',false,'ultra'], ['coast','track',false,'high'],
    ['coastal','track',false,'high'], ['canyon','track',false,'high'],
    ['alpine','track',false,'medium'], ['aurora','track',false,'high'],
  ]){
    update('harbor-circuit','track',false,'high');
    compare(id,preset,endless,quality);
  }
  update('harbor-circuit','track',false,'high');
  assert.equal(m.geometry,g);assert.deepEqual(m.instanceMatrix.array,detailed);
});
