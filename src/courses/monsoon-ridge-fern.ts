import { BufferGeometry, Color, Float32BufferAttribute, InstancedMesh, Object3D, type Material, type Vector3 } from 'three';
import { monsoonTerrainHeight } from './monsoon-ruins.ts';

/** Five broad blades in the same ten triangles as a five-sided cone. */
export function makeMonsoonRidgeFern() {
  const positions: number[] = [], faces: number[] = [];
  for (let i = 0; i < 5; i++) {
    const angle = i * Math.PI * 2 / 5, x = Math.cos(angle), z = Math.sin(angle);
    const length = [1.72, 1.35, 1.9, 1.48, 1.57][i]!;
    const middle = .54 + i * .065, width = .30 + (i % 2) * .12;
    const n = positions.length / 3;
    positions.push(x*.035,0,z*.035, x*length*.48+z*width,middle,z*length*.48-x*width,
      x*length,middle+.24,z*length, x*length*.48-z*width,middle+.04,z*length*.48+x*width);
    faces.push(n,n+2,n+1,n,n+3,n+2);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
}

let sharedRidgeFern: {geometry: BufferGeometry; users: number} | undefined;

export function acquireMonsoonRidgeFern() {
  const shared = sharedRidgeFern ??= { geometry: makeMonsoonRidgeFern(), users: 0 };
  shared.users++;
  let released = false;
  return { geometry: shared.geometry, release() {
    if (released) return;
    released = true;
    if (--shared.users !== 0) return;
    sharedRidgeFern = undefined;
    shared.geometry.dispose();
  }};
}

/** Broader leaves on the sheltered approach, reusing the original twelve slots. */
export function createMonsoonVergeFerns(from:number,to:number,material:Material,
  seed:(s:number)=>number,location:(s:number,side:number)=>Vector3) {
  const shared=acquireMonsoonRidgeFern();
  const mesh=new InstancedMesh(shared.geometry,material,12);
  mesh.userData.sharedMonsoonFern=true;
  mesh.name='monsoon-wind-swaying-fern';
  const midpoint=(from+to)/2,ridge=midpoint>=9246,embed=midpoint<2613||ridge ? .025 : .145;
  const tint=new Color(),sway=new Object3D();
  const slots=Array.from({length:12},(_,i)=>{
    const station=from+(to-from)*seed(i*8+from);
    const side=(i%2?1:-1)*(ridge?20+6*seed(station+i*19):23);
    const plant=(lateral:number)=>{
      const p=location(station,lateral);
      p.y=monsoonTerrainHeight(station,lateral)-embed;
      return p;
    };
    const ordinary=plant(side);
    const clump=side<0 && station>=6080 && station<6500 ? {
      position:plant(-20.4-1.6*seed(station+3)),
      spread:1.52+.35*seed(station+7),height:1.67+.32*seed(station+15),
      yaw:seed(station*.5+i)*Math.PI*2,
    } : undefined;
    mesh.setColorAt(i,tint.setRGB(.85+.30*seed(station+12),.94+.22*seed(station+22),.70+.31*seed(station+32)));
    return {ordinary,clump};
  });
  const hasClump=slots.some(slot=>slot.clump);
  let lastTime=Number.NaN,lastReduced=false,lastLow=false;
  return {mesh,release:shared.release,update(time:number,reduced:boolean,low:boolean){
    const clock=reduced?0:time;
    if(clock===lastTime&&reduced===lastReduced&&(!hasClump||lastLow===low))return;
    lastTime=clock;lastReduced=reduced;lastLow=low;
    slots.forEach(({ordinary,clump},i)=>{
      const form=low?undefined:clump;
      sway.position.copy(form?.position??ordinary);
      sway.rotation.set(0,form?.yaw??0,reduced?0:.12*Math.sin(time*.7+i));
      const spread=form?.spread??1;
      sway.scale.set(spread,form?.height??1,spread);
      sway.updateMatrix();
      mesh.setMatrixAt(i,sway.matrix);
    });
    mesh.instanceMatrix.needsUpdate=true;
  }};
}
