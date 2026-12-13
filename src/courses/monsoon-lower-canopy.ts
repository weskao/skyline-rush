import { Matrix4, Sphere, type InstancedMesh } from 'three';

type CrownPosition = {
  metres:number; lateral:number; height:number; clearance:number; slot:number; fig:boolean;
};

/** Droop alternate crowns in the foreground, leaving the high trees, designed fig and known clearings in place. */
export function monsoonLowerCrown({metres,lateral,height,clearance,slot,fig}:CrownPosition) {
  const roadside=Math.abs(lateral);
  if(fig||clearance>.045||height<19||roadside<26||roadside>92||
    (metres>=2613&&metres<9246)||(slot%4!==1&&slot%4!==2))return;
  // Leave enough room for a broad canopy without extending it over the driving surface.
  return { drop:Math.min(height*.35,height-14), spread:Math.min(1.23,(roadside-16)/10) };
}

export function shiftMonsoonCrown(matrix:Matrix4,drop:number):Matrix4 {
  const shifted=matrix.clone();
  shifted.elements[13]!-=drop;
  return shifted;
}

type CrownTransform = Readonly<{index:number;matrix:Matrix4}>;

/** Retain only the edited slots; no matrix work when the quality state is unchanged. */
export function makeMonsoonCanopyToggle(mesh:InstancedMesh,changes:readonly CrownTransform[]) {
  const before=changes.map(({index})=>({index,matrix:new Matrix4()}));
  for(const {index,matrix} of before)mesh.getMatrixAt(index,matrix);
  if(changes.length){
    // Keep one conservative sphere for both positions and both LOD geometries.
    mesh.computeBoundingSphere();
    const shifted=new Sphere();
    for(const {matrix} of changes)mesh.boundingSphere!.union(shifted.copy(mesh.geometry.boundingSphere!).applyMatrix4(matrix));
  }
  let detailed=false;
  return (next:boolean) => {
    if(detailed===next||changes.length===0)return;
    detailed=next;
    for(const {index,matrix} of next?changes:before)mesh.setMatrixAt(index,matrix);
    mesh.instanceMatrix.needsUpdate=true;
    mesh.boundingBox=null;
  };
}
