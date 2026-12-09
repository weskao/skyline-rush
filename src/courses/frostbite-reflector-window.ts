import { DynamicDrawUsage, type InstancedMesh } from 'three';

const SECTOR=120;
// More than the 1500 m terrain visibility radius, including a margin for
// the follow camera and for a car crossing one of this cache cell's corners.
const REACH_SQ=1950**2;

/** Keep the actual absolute placements but pack just the nearby instances.
 * Use world distance rather than route distance: a hairpin can bring a
 * different part of the course into the same view. */
export function createFrostbiteReflectorWindow(mesh:InstancedMesh) {
  const buffer=mesh.instanceMatrix;
  buffer.setUsage(DynamicDrawUsage);
  const source=new Float32Array(buffer.array);
  const seen=new Int32Array(mesh.count);
  for(let i=0;i<seen.length;i++)seen[i]=i;
  mesh.frustumCulled=false; // the radius window already culls the single layer
  let lastX=NaN,lastZ=NaN;
  return (x:number,z:number):void=>{
    const xCell=Math.floor(x/SECTOR),zCell=Math.floor(z/SECTOR);
    if(xCell===lastX&&zCell===lastZ)return;
    lastX=xCell;lastZ=zCell;
    const centerX=(xCell+.5)*SECTOR,centerZ=(zCell+.5)*SECTOR;
    let count=0,dirty=false;
    for(let i=0;i<seen.length;i++){
      const at=i*16,dx=source[at+12]!-centerX,dz=source[at+14]!-centerZ;
      if(dx*dx+dz*dz>REACH_SQ)continue;
      if(seen[count]!==i){
        seen[count]=i;
        const offset=count*16;
        for(let j=0;j<16;j++)buffer.array[offset+j]=source[at+j]!;
        dirty=true;
      }
      count++;
    }
    mesh.count=count;
    if(dirty)buffer.needsUpdate=true;
  };
}
