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
  // The first bufferData uploads everything, including any pending changes.
  buffer.onUpload(()=>buffer.clearUpdateRanges());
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
    let count=0,first=Infinity,last=0;
    for(let i=0;i<seen.length;i++){
      const at=i*16,dx=source[at+12]!-centerX,dz=source[at+14]!-centerZ;
      if(dx*dx+dz*dz>REACH_SQ)continue;
      if(seen[count]!==i){
        seen[count]=i;
        const offset=count*16;
        for(let j=0;j<16;j++)buffer.array[offset+j]=source[at+j]!;
        first=Math.min(first,offset);
        last=offset+16;
      }
      count++;
    }
    mesh.count=count;
    if(last>first){
      // Render may be skipped while the scene is hidden. Retain pending
      // writes and submit one contiguous subrange on the next draw.
      const pending=buffer.updateRanges[0];
      if(pending){
        last=Math.max(last,pending.start+pending.count);
        pending.start=Math.min(first,pending.start);
        pending.count=last-pending.start;
      }else buffer.addUpdateRange(first,last-first);
      buffer.needsUpdate=true;
    }
  };
}
