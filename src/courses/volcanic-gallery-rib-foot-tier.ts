import {BufferAttribute,Vector3,type BufferGeometry} from 'three';

type Rib = {first:number;rest:Float32Array};
const a=new Vector3(),b=new Vector3(),c=new Vector3(),n=new Vector3(),leg=new Vector3();

// Non-indexed triangles normalize the same Float32 face normal as BufferGeometry.computeVertexNormals.
function flatNormals(p:Float32Array): Float32Array {
  const out=new Float32Array(p.length);
  for(let i=0;i<p.length;i+=9){
    a.fromArray(p,i);b.fromArray(p,i+3);c.fromArray(p,i+6);
    n.subVectors(c,b).cross(leg.subVectors(a,b)).toArray(out,i);
    n.fromArray(out,i).normalize();
    for(let j=0;j<9;j+=3)n.toArray(out,i+j);
  }
  return out;
}

const words=(a:Float32Array)=>new Uint32Array(a.buffer,a.byteOffset,a.length);
function difference(source:Uint32Array,first:number,other:Float32Array) {
  return words(other).map((v,i)=>source[first+i]^v);
}

/** Bitwise reversible deltas for the affected feet, with no duplicate mesh or floating-point round-trip. */
export function attachVolcanicRibFootTier(geometry:BufferGeometry, ribs:readonly Rib[]) {
  if(!ribs.length)return;
  const positions=geometry.getAttribute('position'),normals=geometry.getAttribute('normal');
  if(!(positions instanceof BufferAttribute)||!(normals instanceof BufferAttribute)||
    !(positions.array instanceof Float32Array)||!(normals.array instanceof Float32Array))return;
  const pos=words(positions.array),num=words(normals.array);
  const runs=ribs.map(({first,rest})=>({
    first,positionMask:difference(pos,first,rest), normalMask:difference(num,first,flatNormals(rest)),
  }));
  let detailed=true;
  geometry.userData.setVolcanicRibFootTier = (allow:boolean) => {
    if(detailed===allow)return;
    detailed=allow;
    positions.clearUpdateRanges();normals.clearUpdateRanges();
    for(const run of runs){
      const count=run.positionMask.length;
      for(let i=0;i<count;i++){
        pos[run.first+i]^=run.positionMask[i];
        num[run.first+i]^=run.normalMask[i];
      }
      positions.addUpdateRange(run.first,count);normals.addUpdateRange(run.first,count);
    }
    positions.needsUpdate=true;normals.needsUpdate=true;
    geometry.boundingBox=null;geometry.boundingSphere=null;
  };
}
