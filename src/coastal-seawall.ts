import { InstancedMesh, type Group, type Mesh } from 'three';

type Box = (group:Group, color:string, x:number, y:number, z:number,
  width:number, height:number, depth:number) => Mesh;
const CONCRETE='#9d9885', CAP='#c4c0ad', RAIL='#7f8d89';
const LENGTH=25;

/** Reusable seawall: keep the established bounds and support, expose actual joints and seaward weep holes. */
export function buildCoastalSeaWall(group:Group, box:Box):void {
  // The first box is still the buried foundation used by the slope fitter.
  box(group,CONCRETE,-.1,1.84,0,3.8,3.68,LENGTH).name='Sea wall sheltered core';
  box(group,CONCRETE,1.9,.16,0,.2,.32,LENGTH);
  box(group,CONCRETE,1.9,2.25,0,.2,2.86,LENGTH);
  const holes=[-8,-2,4,10];
  let from=-LENGTH/2;
  for(const hole of [...holes,LENGTH/2+.18]){
    const to=hole-.18, span=to-from;
    if(span>0)box(group,CONCRETE,1.9,.57,(from+to)/2,.2,.50,span).name='Sea wall sea-side fascia';
    from=hole+.18;
  }
  for(let i=0;i<5;i++){
    const z=(i-2)*5.02;
    box(group,CONCRETE,0,3.84,z,4,.32,4.92).name='Sea wall cap section';
    box(group,RAIL,0,4.9,z,1.3,.5,4.92).name='Sea wall parapet section';
  }
  for(let z=-9;z<=9;z+=6)box(group,CAP,0,4.5,z,4.2,1.6,3).name='Sea wall cap buttress';
}


/** Leave only the terrain-fitted core unbatched. The static chunk pool can then
 * join these same cube/material instances to other nearby scenery. */
export function buildPooledCoastalSeaWall(group:Group, box:Box):void {
  buildCoastalSeaWall(group,box);
  const groups=new Map<string,Mesh[]>();
  for(const child of group.children.slice(1) as Mesh[]){
    const key=child.name || 'Sea wall sea-side fascia';
    const list=groups.get(key)??[];
    list.push(child);groups.set(key,list);
  }
  for(const [name,parts] of groups){
    const batch=new InstancedMesh(parts[0].geometry,parts[0].material,parts.length);
    batch.name=name;
    batch.userData.batchCount=parts.length;
    for(const [i,part] of parts.entries()){
      part.updateMatrix();
      batch.setMatrixAt(i,part.matrix);
      part.removeFromParent();
    }
    batch.instanceMatrix.needsUpdate=true;
    batch.computeBoundingSphere();
    group.add(batch);
  }
}
